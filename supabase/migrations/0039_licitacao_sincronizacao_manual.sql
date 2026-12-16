-- 1.033 · Sincronização manual autenticada: registro de quem pediu, quando e com que resultado.
-- A rota /api/coletas/sincronizar abre e fecha o registro com a chave de serviço, depois de
-- conferir que a pessoa é admin ou gestor. Uma sincronização manual por fonte de cada vez.
begin;

create table public.licitacao_sincronizacoes (
  id bigint generated always as identity primary key,
  fonte text not null check (fonte in ('PNCP', 'Compras.gov.br', 'TCE-RJ')),
  usuario_id uuid references auth.users(id) on delete set null,
  solicitada_em timestamptz not null default now(),
  concluida_em timestamptz,
  resultado text check (resultado in ('concluída', 'já concluída hoje', 'outra execução avançou', 'interrompida', 'erro')),
  erro text check (length(erro) <= 1000),
  coleta_id bigint references public.licitacao_coletas(id) on delete set null,
  check ((concluida_em is null) = (resultado is null))
);
create unique index licitacao_sincronizacoes_ativa on public.licitacao_sincronizacoes(fonte) where concluida_em is null;
create index licitacao_sincronizacoes_recentes on public.licitacao_sincronizacoes(solicitada_em desc);

alter table public.licitacao_sincronizacoes enable row level security;
revoke all on public.licitacao_sincronizacoes from public, anon, authenticated;
grant select on public.licitacao_sincronizacoes to authenticated;
grant select, insert, update on public.licitacao_sincronizacoes to service_role;
create policy leitura_gestao on public.licitacao_sincronizacoes for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));

-- Abre o pedido. Recusa (código 55P03) se já houver pedido ativo para a fonte ou se a
-- coleta da fonte avançou há menos de 2 minutos (cron ou outra pessoa rodando).
-- Pedido ativo há mais de 6 minutos é dado como interrompido: a função na Vercel tem 300 s.
create function public.licitacao_abrir_sincronizacao(p_fonte text, p_usuario uuid)
returns bigint language plpgsql set search_path = '' as $$
declare v_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('licitacao_sincronizacao:' || p_fonte));
  update public.licitacao_sincronizacoes set concluida_em = now(), resultado = 'interrompida',
    erro = 'Sem resposta em 6 minutos.'
  where fonte = p_fonte and concluida_em is null and solicitada_em < now() - interval '6 minutes';
  if exists (select 1 from public.licitacao_sincronizacoes where fonte = p_fonte and concluida_em is null) then
    raise exception 'Já existe uma sincronização manual de % em andamento.', p_fonte using errcode = '55P03';
  end if;
  if exists (select 1 from public.licitacao_coletas where fonte = p_fonte and concluida is null
             and erro is null and atualizada > now() - interval '2 minutes') then
    raise exception 'A coleta de % está em andamento agora. Aguarde alguns minutos.', p_fonte using errcode = '55P03';
  end if;
  insert into public.licitacao_sincronizacoes(fonte, usuario_id) values (p_fonte, p_usuario) returning id into v_id;
  return v_id;
end;
$$;

-- Fecha o pedido e o liga à execução mais recente da fonte.
create function public.licitacao_fechar_sincronizacao(p_id bigint, p_resultado text, p_erro text default null)
returns void language plpgsql set search_path = '' as $$
begin
  update public.licitacao_sincronizacoes s set concluida_em = now(), resultado = p_resultado,
    erro = left(p_erro, 1000),
    coleta_id = (select c.id from public.licitacao_coletas c where c.fonte = s.fonte order by c.id desc limit 1)
  where s.id = p_id and s.concluida_em is null;
end;
$$;

revoke all on function public.licitacao_abrir_sincronizacao(text, uuid), public.licitacao_fechar_sincronizacao(bigint, text, text)
  from public, anon, authenticated;
grant execute on function public.licitacao_abrir_sincronizacao(text, uuid), public.licitacao_fechar_sincronizacao(bigint, text, text)
  to service_role;
commit;
