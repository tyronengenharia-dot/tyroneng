-- 0060 — Obra Aberta: avisos no celular (push do aplicativo, item 5.06)
--
-- Quem instalou o Obra Aberta pode receber notificação no aparelho. Os avisos
-- saem da mesma fila dos e-mails (obra_avisos, 0055), com controle próprio:
--   * push_enviado_em: o push sai de hora em hora, das 8h às 21h (Brasília),
--     sem esperar o resumo diário do e-mail;
--   * aplicar esta migration não dispara o passado (a fila atual fica marcada);
--   * aviso com mais de 3 dias sem push é descartado (não chega velho).
--
-- painel_push guarda uma linha por aparelho (endpoint do navegador). O cliente
-- só mexe nas próprias linhas, por funções. Só aceitamos endpoints dos serviços
-- de push conhecidos (Google, Mozilla, Apple, Microsoft): o servidor nunca posta
-- para um endereço qualquer. Até 10 aparelhos por e-mail; o aparelho que falha
-- 5 vezes seguidas ou que o serviço diz não existir mais é apagado.
--
-- A notificação mostra só o assunto (nada de valores): a tela bloqueada pode
-- ser vista por outras pessoas.
--
-- Depende de 0048 e 0055. Idempotente. Reverter: 0060_obra_push.down.sql

begin;

-- 1. Aparelhos inscritos
create table if not exists public.painel_push (
  id              uuid primary key default gen_random_uuid(),
  email           text not null,
  user_id         uuid,
  endpoint        text not null,
  p256dh          text not null,
  auth            text not null,
  aparelho        text,
  criado_em       timestamptz not null default now(),
  ultimo_envio_em timestamptz,
  ultimo_teste_em timestamptz,
  falhas          integer not null default 0,
  constraint painel_push_endpoint_unico unique (endpoint),
  constraint painel_push_endpoint check (
    length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  constraint painel_push_chaves check (p256dh ~ '^[A-Za-z0-9_-]{86,88}={0,2}$' and auth ~ '^[A-Za-z0-9_-]{21,24}={0,2}$'),
  constraint painel_push_aparelho check (aparelho is null or length(aparelho) <= 60),
  constraint painel_push_email check (email = lower(btrim(email)) and email <> '')
);
create index if not exists painel_push_por_email on public.painel_push (email);

alter table public.painel_push enable row level security;
grant select, insert, update, delete on public.painel_push to authenticated;
drop policy if exists equipe_tudo on public.painel_push;
create policy equipe_tudo on public.painel_push for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- 2. Controle do push na fila de avisos
alter table public.obra_avisos add column if not exists push_enviado_em timestamptz;
update public.obra_avisos set push_enviado_em = now() where push_enviado_em is null;
create index if not exists obra_avisos_push_pendentes on public.obra_avisos (obra_id) where push_enviado_em is null;

-- 3. O cliente inscreve este aparelho. Precisa acompanhar ao menos uma obra
--    com o painel ligado. Se o endpoint já existia (aparelho trocou de dono,
--    chaves renovadas), a linha passa para quem inscreveu agora.
create or replace function public.painel_push_inscrever(p_endpoint text, p_p256dh text, p_auth text, p_aparelho text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := public.painel_email_atual();
begin
  if v_email is null or not exists (
    select 1 from public.obra_acessos a
      join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
     where lower(a.email) = v_email and a.ativo
  ) then
    raise exception 'Notificações são para quem acompanha uma obra' using errcode = '42501';
  end if;

  begin
    insert into public.painel_push as s (email, user_id, endpoint, p256dh, auth, aparelho)
    values (v_email, auth.uid(), btrim(p_endpoint), btrim(p_p256dh), btrim(p_auth), nullif(left(btrim(coalesce(p_aparelho, '')), 60), ''))
    on conflict (endpoint) do update
      set email = excluded.email, user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
          aparelho = excluded.aparelho, falhas = 0;
  exception when check_violation then
    raise exception 'Este navegador não é compatível com as notificações do Obra Aberta' using errcode = '22023';
  end;

  -- No máximo 10 aparelhos por e-mail: sai o mais antigo
  delete from public.painel_push
   where id in (select id from public.painel_push where email = v_email order by criado_em desc offset 10);
  return true;
end;
$$;
revoke all on function public.painel_push_inscrever(text, text, text, text) from public, anon;
grant execute on function public.painel_push_inscrever(text, text, text, text) to authenticated;

-- Este aparelho está inscrito para mim?
create or replace function public.painel_push_ativo(p_endpoint text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.painel_push where endpoint = btrim(p_endpoint) and email = public.painel_email_atual());
$$;
revoke all on function public.painel_push_ativo(text) from public, anon;
grant execute on function public.painel_push_ativo(text) to authenticated;

create or replace function public.painel_push_cancelar(p_endpoint text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.painel_push where endpoint = btrim(p_endpoint) and email = public.painel_email_atual();
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.painel_push_cancelar(text) from public, anon;
grant execute on function public.painel_push_cancelar(text) to authenticated;

-- Notificação de teste para o próprio aparelho: no máximo uma a cada 30 s.
create or replace function public.painel_push_teste(p_endpoint text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.painel_push;
begin
  select * into v from public.painel_push where endpoint = btrim(p_endpoint) and email = public.painel_email_atual();
  if not found then
    raise exception 'Este aparelho não está com as notificações ligadas' using errcode = '22023';
  end if;
  if v.ultimo_teste_em > now() - interval '30 seconds' then
    raise exception 'Aguarde alguns segundos para testar de novo' using errcode = '22023';
  end if;
  update public.painel_push set ultimo_teste_em = now() where id = v.id;
  return jsonb_build_object('id', v.id, 'endpoint', v.endpoint, 'p256dh', v.p256dh, 'auth', v.auth);
end;
$$;
revoke all on function public.painel_push_teste(text) from public, anon;
grant execute on function public.painel_push_teste(text) to authenticated;

-- 4. Envio (rota /api/painel/avisos: cron do Worker ou botão da equipe).
--    Uma entrada por obra com push pendente e painel ligado. Devolve os ids de
--    todos os avisos pendentes (para marcar depois), só o conteúdo que ainda vale
--    e tem menos de 3 dias, e os aparelhos de quem tem acesso ativo.
create or replace function public.painel_push_pendentes(p_obra_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tyron_exigir_equipe();

  return coalesce((
    select jsonb_agg(x order by x->>'obra_nome')
      from (
        select jsonb_build_object(
          'obra_id', o.id,
          'obra_nome', o.name,
          'avisos', (select jsonb_agg(v.id) from public.obra_avisos v where v.obra_id = o.id and v.push_enviado_em is null),
          'decisoes', coalesce((
            select jsonb_agg(d.titulo order by d.criada_em)
              from public.obra_avisos v join public.obra_decisoes d on d.id = v.ref_id
             where v.obra_id = o.id and v.push_enviado_em is null and v.criado_em > now() - interval '3 days'
               and v.tipo = 'decisao' and d.status = 'pendente'
          ), '[]'::jsonb),
          'diarios', (
            select count(*)
              from public.obra_avisos v join public.diarios_obra dd on dd.id = v.ref_id and dd.visivel_cliente
             where v.obra_id = o.id and v.push_enviado_em is null and v.criado_em > now() - interval '3 days' and v.tipo = 'diario'
          ),
          'fotos', (
            select coalesce(sum(case when jsonb_typeof(to_jsonb(dd)->'fotos') = 'array' then jsonb_array_length(to_jsonb(dd)->'fotos') else 0 end), 0)
              from public.obra_avisos v join public.diarios_obra dd on dd.id = v.ref_id and dd.visivel_cliente
             where v.obra_id = o.id and v.push_enviado_em is null and v.criado_em > now() - interval '3 days' and v.tipo = 'diario'
          ),
          'medicoes', (
            select count(*)
              from public.obra_avisos v join public.medicao_boletins b on b.id = v.ref_id
             where v.obra_id = o.id and v.push_enviado_em is null and v.criado_em > now() - interval '3 days'
               and v.tipo = 'medicao' and b.status = 'aprovado'
          ),
          'pagamentos', (
            select count(*)
              from public.obra_avisos v join public.medicao_boletins b on b.id = v.ref_id
             where v.obra_id = o.id and v.push_enviado_em is null and v.criado_em > now() - interval '3 days'
               and v.tipo = 'pagamento' and b.status = 'pago'
          ),
          'aparelhos', coalesce((
            select jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
              from public.painel_push s
             where exists (select 1 from public.obra_acessos a where a.obra_id = o.id and a.ativo and lower(a.email) = s.email)
          ), '[]'::jsonb)
        ) x
          from public.obras o
          join public.obra_painel p on p.obra_id = o.id and p.ativo
         where exists (select 1 from public.obra_avisos v where v.obra_id = o.id and v.push_enviado_em is null)
           and (p_obra_id is null or o.id = p_obra_id)
      ) s
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.painel_push_pendentes(uuid) from public, anon;
grant execute on function public.painel_push_pendentes(uuid) to authenticated, service_role;

create or replace function public.painel_push_marcar(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  perform public.tyron_exigir_equipe();
  update public.obra_avisos set push_enviado_em = now() where id = any(p_ids) and push_enviado_em is null;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.painel_push_marcar(uuid[]) from public, anon;
grant execute on function public.painel_push_marcar(uuid[]) to authenticated, service_role;

-- Resultado do envio por aparelho: entregue, falhou ou não existe mais.
create or replace function public.painel_push_resultado(p_ok uuid[], p_falha uuid[], p_remover uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.tyron_exigir_equipe();
  delete from public.painel_push where id = any(coalesce(p_remover, '{}'));
  update public.painel_push set ultimo_envio_em = now(), falhas = 0 where id = any(coalesce(p_ok, '{}'));
  update public.painel_push set falhas = falhas + 1 where id = any(coalesce(p_falha, '{}'));
  delete from public.painel_push where falhas >= 5;
end;
$$;
revoke all on function public.painel_push_resultado(uuid[], uuid[], uuid[]) from public, anon;
grant execute on function public.painel_push_resultado(uuid[], uuid[], uuid[]) to authenticated, service_role;

commit;
