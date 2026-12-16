-- 0057 · Obra Aberta, item 5.04: o titular convida e remove pessoas sozinho.
--
-- Regras (no banco, não na tela):
--   · só o TITULAR ativo da obra (painel ligado) gerencia pelo painel;
--   · convida como família, arquitetura ou convidado: nunca outro titular e
--     nunca com permissão de decidir (pode_aprovar). Isso mexe no contrato e
--     continua com a equipe, pela aba Obra Aberta;
--   · remove quem não é titular e não decide; remover = desativar, com registro
--     de quem e quando (a equipe vê e pode reativar);
--   · até 12 pessoas ativas além do titular; até 15 convites por obra e 3 por
--     pessoa a cada 24 horas (o e-mail sai do domínio da Tyron).
-- O e-mail do convite é enviado pelo servidor (server action do painel), que
-- pede os dados a painel_convite_preparar e confirma com painel_convite_enviado.
--
-- Depende da 0048 (obra_acessos, obra_painel, schema bastidores).
-- Aplicar no SQL Editor. Reverter: 0057_obra_pessoas.down.sql.

-- 1. Registro de quem convidou e de quem removeu --------------------------------------
alter table public.obra_acessos add column if not exists convidado_por uuid references public.obra_acessos(id) on delete set null;
alter table public.obra_acessos add column if not exists removido_em  timestamptz;
alter table public.obra_acessos add column if not exists removido_por uuid;

create table if not exists bastidores.painel_convites (
  id         bigint generated always as identity primary key,
  obra_id    uuid not null,
  acesso_id  uuid not null,
  por        uuid,
  em         timestamptz not null default now()
);
create index if not exists ix_painel_convites on bastidores.painel_convites (obra_id, em);

-- 2. Acesso de titular do usuário logado (uso interno das funções abaixo) ---------------
create or replace function public.painel_titular(p_obra_id uuid)
returns public.obra_acessos
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_a public.obra_acessos;
begin
  select a.* into v_a
    from public.obra_acessos a
    join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
   where a.obra_id = p_obra_id and a.ativo and a.papel = 'titular'
     and a.email = public.painel_email_atual();
  if not found then
    raise exception 'Só o titular do contrato gerencia quem acompanha a obra' using errcode = '42501';
  end if;
  return v_a;
end;
$$;
revoke all on function public.painel_titular(uuid) from public, anon, authenticated;

-- 3. Quem acompanha (com e-mail e situação): titular, ou a equipe em prévia ----------
create or replace function public.painel_pessoas(p_obra_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid;
begin
  if not public.is_staff() then
    v_eu := (public.painel_titular(p_obra_id)).id;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', a.id, 'nome', a.nome, 'email', a.email, 'papel', a.papel,
             'pode_aprovar', a.pode_aprovar,
             'convite_enviado_em', a.convite_enviado_em,
             'ultimo_acesso_em', a.ultimo_acesso_em,
             'convidado_por', c.nome,
             'eu', a.id = v_eu,
             'pode_remover', a.papel <> 'titular' and not a.pode_aprovar)
           order by (a.papel = 'titular') desc, a.criado_em)
      from public.obra_acessos a
      left join public.obra_acessos c on c.id = a.convidado_por
     where a.obra_id = p_obra_id and a.ativo
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.painel_pessoas(uuid) from public, anon;
grant execute on function public.painel_pessoas(uuid) to authenticated;

-- 4. Convidar -------------------------------------------------------------------------
create or replace function public.painel_convidar(p_obra_id uuid, p_email text, p_nome text, p_papel text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tit    public.obra_acessos := public.painel_titular(p_obra_id);
  v_email  text := lower(btrim(coalesce(p_email, '')));
  v_nome   text := regexp_replace(btrim(coalesce(p_nome, '')), '\s+', ' ', 'g');
  v_papel  text := coalesce(p_papel, '');
  v_a      public.obra_acessos;
  v_existe boolean;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then
    raise exception 'E-mail inválido' using errcode = '22023';
  end if;
  if char_length(v_nome) not between 2 and 80 then
    raise exception 'Informe o nome (2 a 80 letras)' using errcode = '22023';
  end if;
  if v_papel not in ('familia', 'arquiteto', 'outro') then
    raise exception 'Escolha família, arquitetura ou convidado' using errcode = '22023';
  end if;

  select * into v_a from public.obra_acessos where obra_id = p_obra_id and email = v_email for update;
  v_existe := found;
  if v_existe and v_a.ativo then
    raise exception 'Este e-mail já acompanha a obra' using errcode = '22023';
  end if;
  if (select count(*) from public.obra_acessos
       where obra_id = p_obra_id and ativo and papel <> 'titular') >= 12 then
    raise exception 'Limite de 12 pessoas por obra. Remova alguém ou fale com a equipe' using errcode = '22023';
  end if;

  if v_existe then
    update public.obra_acessos
       set ativo = true, nome = v_nome, papel = v_papel, pode_aprovar = false,
           convidado_por = v_tit.id, removido_em = null, removido_por = null,
           convite_enviado_em = null
     where id = v_a.id
     returning * into v_a;
  else
    insert into public.obra_acessos (obra_id, email, nome, papel, pode_aprovar, convidado_por)
    values (p_obra_id, v_email, v_nome, v_papel, false, v_tit.id)
    returning * into v_a;
  end if;
  return v_a.id;
end;
$$;
revoke all on function public.painel_convidar(uuid, text, text, text) from public, anon;
grant execute on function public.painel_convidar(uuid, text, text, text) to authenticated;

-- 5. Remover --------------------------------------------------------------------------
create or replace function public.painel_remover_pessoa(p_acesso_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a public.obra_acessos;
begin
  select * into v_a from public.obra_acessos where id = p_acesso_id for update;
  if not found then
    raise exception 'Pessoa não encontrada' using errcode = 'P0002';
  end if;
  perform public.painel_titular(v_a.obra_id);
  if v_a.papel = 'titular' or v_a.pode_aprovar then
    raise exception 'Quem é titular ou decide pela obra só sai pela equipe da Tyron' using errcode = '42501';
  end if;
  if not v_a.ativo then
    raise exception 'Esta pessoa já não acompanha a obra' using errcode = '22023';
  end if;

  update public.obra_acessos
     set ativo = false, removido_em = now(), removido_por = auth.uid()
   where id = v_a.id;
end;
$$;
revoke all on function public.painel_remover_pessoa(uuid) from public, anon;
grant execute on function public.painel_remover_pessoa(uuid) to authenticated;

-- 6. Convite por e-mail: dados para o servidor enviar, com limite ---------------------
create or replace function public.painel_convite_preparar(p_acesso_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_a     public.obra_acessos;
  v_tit   public.obra_acessos;
  v_obra  text;
begin
  select * into v_a from public.obra_acessos where id = p_acesso_id;
  if not found then
    raise exception 'Pessoa não encontrada' using errcode = 'P0002';
  end if;
  v_tit := public.painel_titular(v_a.obra_id);
  if not v_a.ativo or v_a.papel = 'titular' then
    raise exception 'Convite só para quem acompanha a obra' using errcode = '22023';
  end if;

  delete from bastidores.painel_convites where em < now() - interval '2 days';
  if (select count(*) from bastidores.painel_convites where acesso_id = v_a.id and em > now() - interval '1 day') >= 3 then
    raise exception 'Já enviamos 3 convites para esta pessoa hoje. Tente amanhã' using errcode = '22023';
  end if;
  if (select count(*) from bastidores.painel_convites where obra_id = v_a.obra_id and em > now() - interval '1 day') >= 15 then
    raise exception 'Limite de convites por dia atingido. Tente amanhã' using errcode = '22023';
  end if;
  insert into bastidores.painel_convites (obra_id, acesso_id, por) values (v_a.obra_id, v_a.id, auth.uid());

  select o.name into v_obra from public.obras o where o.id = v_a.obra_id;
  return jsonb_build_object('email', v_a.email, 'nome', v_a.nome, 'obra_nome', v_obra, 'convidado_por', v_tit.nome);
end;
$$;
revoke all on function public.painel_convite_preparar(uuid) from public, anon;
grant execute on function public.painel_convite_preparar(uuid) to authenticated;

create or replace function public.painel_convite_enviado(p_acesso_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_obra uuid;
begin
  select obra_id into v_obra from public.obra_acessos where id = p_acesso_id and ativo and papel <> 'titular';
  if not found then
    raise exception 'Pessoa não encontrada' using errcode = 'P0002';
  end if;
  perform public.painel_titular(v_obra);
  update public.obra_acessos set convite_enviado_em = now() where id = p_acesso_id;
end;
$$;
revoke all on function public.painel_convite_enviado(uuid) from public, anon;
grant execute on function public.painel_convite_enviado(uuid) to authenticated;
