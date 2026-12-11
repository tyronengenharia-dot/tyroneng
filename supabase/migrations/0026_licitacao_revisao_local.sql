begin;

create view public.licitacao_fontes_revisao with (security_invoker=true) as
select case when fonte='PNCP' then identificador
            else coalesce(dados->>'controlePncp', fonte||':'||identificador) end chave,
       fonte, identificador, observada_em
from (select distinct on (fonte,identificador) fonte,identificador,observada_em,dados
      from public.licitacao_versoes_fonte order by fonte,identificador,observada_em desc) atuais;
revoke all on public.licitacao_fontes_revisao from public,anon,authenticated;
grant select on public.licitacao_fontes_revisao to authenticated,service_role;

create table public.licitacao_revisoes_local (
 id uuid primary key default gen_random_uuid(),
 chave text not null, fonte text not null, identificador text not null, observada_em timestamptz not null,
 codigo_ibge integer not null references public.licitacao_municipios(codigo_ibge),
 motivo text not null check (length(trim(motivo)) between 1 and 2000),
 criada_em timestamptz not null default now(), autor_id uuid not null, autor text not null,
 estado text not null default 'incerta' check (estado in ('incerta','confirmada','descartada')),
 decidida_em timestamptz, revisor_id uuid, revisor text, decisao text, evidencia jsonb,
 foreign key (fonte,identificador,observada_em) references public.licitacao_versoes_fonte(fonte,identificador,observada_em)
);
create index licitacao_revisoes_chave on public.licitacao_revisoes_local(chave,criada_em desc);
create unique index licitacao_revisao_pendente on public.licitacao_revisoes_local(fonte,identificador,observada_em,codigo_ibge)
where estado='incerta';
alter table public.licitacao_revisoes_local enable row level security;
revoke all on public.licitacao_revisoes_local from public,anon,authenticated;
grant select on public.licitacao_revisoes_local to authenticated;
create policy leitura_gestao on public.licitacao_revisoes_local for select to authenticated
using (exists(select 1 from public.profiles where id=(select auth.uid()) and role in ('admin','gestor')));

-- A identidade é obtida da sessão. O cliente só pode sugerir ou decidir por estas funções.
create function public.sugerir_local_licitacao(p_fonte text,p_identificador text,p_versao timestamptz,p_municipio integer,p_motivo text)
returns uuid language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); nome text; chave_atual text; resultado uuid;
begin
 select coalesce(u.email,u.id::text) into nome from public.profiles p join auth.users u on u.id=p.id
 where p.id=usuario and p.role in ('admin','gestor');
 if nome is null then raise exception 'Acesso restrito à gestão.'; end if;
 select chave into chave_atual from public.licitacao_fontes_revisao
 where fonte=p_fonte and identificador=p_identificador and observada_em=p_versao;
 if chave_atual is null then raise exception 'Versão desatualizada. Reabra o registro.'; end if;
 if exists(select 1 from public.licitacao_execucao_municipios where fonte=p_fonte and identificador=p_identificador and observada_em=p_versao and codigo_ibge=p_municipio)
 then raise exception 'Município já comprovado nesta versão.'; end if;
 insert into public.licitacao_revisoes_local(chave,fonte,identificador,observada_em,codigo_ibge,motivo,autor_id,autor)
 values(chave_atual,p_fonte,p_identificador,p_versao,p_municipio,trim(p_motivo),usuario,nome) returning id into resultado;
 return resultado;
exception when unique_violation then raise exception 'Já existe uma indicação pendente para esse município e versão.';
end;
$$;

create function public.decidir_local_licitacao(p_id uuid,p_estado text,p_decisao text,p_documento text default null,
 p_url text default null,p_trecho text default null,p_pagina integer default null,p_item text default null)
returns void language plpgsql security definer set search_path='' as $$
declare usuario uuid:=auth.uid(); nome text; r public.licitacao_revisoes_local; prova jsonb;
begin
 select coalesce(u.email,u.id::text) into nome from public.profiles p join auth.users u on u.id=p.id
 where p.id=usuario and p.role in ('admin','gestor');
 if nome is null then raise exception 'Acesso restrito à gestão.'; end if;
 if p_estado is null or p_estado not in ('confirmada','descartada') or coalesce(length(trim(p_decisao)),0) not between 1 and 2000
 then raise exception 'Informe a decisão e a justificativa.'; end if;
 select * into r from public.licitacao_revisoes_local where id=p_id for update;
 if r.id is null or r.estado<>'incerta' then raise exception 'Indicação indisponível ou já decidida.'; end if;
 if p_estado='confirmada' then
   if not exists(select 1 from public.licitacao_fontes_revisao where fonte=r.fonte and identificador=r.identificador and observada_em=r.observada_em)
   then raise exception 'A fonte mudou. Descarte a indicação e revise a versão atual.'; end if;
   if nullif(trim(p_documento),'') is null or nullif(trim(p_trecho),'') is null or
      coalesce(trim(p_url),'') !~ '^https://[^[:space:]]+$' or (p_pagina is null and nullif(trim(p_item),'') is null) or p_pagina<=0
   then raise exception 'Informe documento, URL HTTPS, trecho e página positiva ou item.'; end if;
   insert into public.licitacao_execucao_municipios(fonte,identificador,observada_em,codigo_ibge,documento,url_documento,trecho,pagina,item_documento,verificado_em)
   values(r.fonte,r.identificador,r.observada_em,r.codigo_ibge,trim(p_documento),trim(p_url),trim(p_trecho),p_pagina,nullif(trim(p_item),''),now());
   prova:=jsonb_build_object('documento',trim(p_documento),'url',trim(p_url),'trecho',trim(p_trecho),'pagina',p_pagina,'item',nullif(trim(p_item),''));
 end if;
 update public.licitacao_revisoes_local set estado=p_estado,revisor_id=usuario,revisor=nome,decidida_em=now(),decisao=trim(p_decisao),evidencia=prova where id=r.id;
end;
$$;
revoke all on function public.sugerir_local_licitacao(text,text,timestamptz,integer,text),
 public.decidir_local_licitacao(uuid,text,text,text,text,text,integer,text) from public,anon,authenticated;
grant execute on function public.sugerir_local_licitacao(text,text,timestamptz,integer,text),
 public.decidir_local_licitacao(uuid,text,text,text,text,text,integer,text) to authenticated;
commit;
