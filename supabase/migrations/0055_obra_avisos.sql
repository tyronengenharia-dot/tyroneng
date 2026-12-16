-- 0055 — Obra Aberta: avisos ao cliente por e-mail (item 5.02)
--
-- O cliente recebe e-mail quando há novidade no painel, sem a equipe lembrar:
--   * decisão nova aguardando a resposta dele  → sai na hora seguinte;
--   * diário liberado, medição aprovada, medição paga → resumo diário às 19h
--     (um e-mail por dia no máximo; se houver decisão, vai tudo junto antes).
--
-- Como funciona:
--   * Gatilhos em diarios_obra, medicao_boletins e obra_decisoes põem um aviso na
--     fila obra_avisos, só se o painel da obra estiver ligado (ligar o painel não
--     dispara o passado). Um aviso por fato (unique tipo + ref_id).
--   * Na hora do envio o conteúdo é relido: diário escondido, decisão já decidida
--     ou cancelada saem do e-mail.
--   * Recebe quem tem acesso ativo, não desligou os avisos e já foi convidado ou
--     já entrou no painel.
--   * O envio é da rota /api/painel/avisos (cron do Worker, de hora em hora, ou
--     o botão "Enviar agora" da equipe). Ela usa as duas funções abaixo.
--   * O cliente liga/desliga os avisos no painel (painel_avisos_preferencia).
--
-- Um erro nos gatilhos nunca impede salvar o diário, a medição ou a decisão.
-- Idempotente. Reverter: 0055_obra_avisos.down.sql

begin;

-- 1. Preferência do cliente
alter table public.obra_acessos add column if not exists avisos_email boolean not null default true;

-- 2. Fila de avisos
create table if not exists public.obra_avisos (
  id         uuid primary key default gen_random_uuid(),
  obra_id    uuid not null references public.obras(id) on delete cascade,
  tipo       text not null,
  ref_id     uuid not null,
  criado_em  timestamptz not null default now(),
  enviado_em timestamptz,
  constraint obra_avisos_tipo check (tipo in ('diario', 'medicao', 'pagamento', 'decisao')),
  constraint obra_avisos_unico unique (tipo, ref_id)
);
create index if not exists obra_avisos_pendentes on public.obra_avisos (obra_id) where enviado_em is null;

alter table public.obra_avisos enable row level security;
grant select, insert, update, delete on public.obra_avisos to authenticated;
drop policy if exists equipe_tudo on public.obra_avisos;
create policy equipe_tudo on public.obra_avisos for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- 3. Gatilho único para as três tabelas
create or replace function public.tg_obra_aviso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo text;
begin
  begin
    if tg_table_name = 'diarios_obra' then
      if not coalesce(new.visivel_cliente, false) then return null; end if;
      if tg_op = 'UPDATE' and coalesce(old.visivel_cliente, false) then return null; end if;
      v_tipo := 'diario';
    elsif tg_table_name = 'medicao_boletins' then
      if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
      v_tipo := case new.status when 'aprovado' then 'medicao' when 'pago' then 'pagamento' end;
      if v_tipo is null then return null; end if;
    elsif tg_table_name = 'obra_decisoes' then
      if new.status <> 'pendente' then return null; end if;
      v_tipo := 'decisao';
    else
      return null;
    end if;

    if not exists (select 1 from public.obra_painel p where p.obra_id = new.obra_id and p.ativo) then
      return null;
    end if;

    insert into public.obra_avisos (obra_id, tipo, ref_id)
    values (new.obra_id, v_tipo, new.id)
    on conflict (tipo, ref_id) do nothing;
  exception when others then
    raise warning '[obra_avisos] % em %: %', tg_op, tg_table_name, sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists obra_aviso on public.diarios_obra;
create trigger obra_aviso after insert or update of visivel_cliente on public.diarios_obra
  for each row execute function public.tg_obra_aviso();

drop trigger if exists obra_aviso on public.medicao_boletins;
create trigger obra_aviso after insert or update of status on public.medicao_boletins
  for each row execute function public.tg_obra_aviso();

drop trigger if exists obra_aviso on public.obra_decisoes;
create trigger obra_aviso after insert on public.obra_decisoes
  for each row execute function public.tg_obra_aviso();

-- 4. O que enviar agora. Uma entrada por obra com avisos pendentes e painel ligado:
--    p_obra_id   → só essa obra (botão "Enviar agora" da equipe);
--    p_resumo    → horário do resumo diário: todas as obras com pendência;
--    senão       → só obras com decisão nova pendente (urgente).
--    Devolve os ids de TODOS os avisos pendentes da obra (para marcar depois,
--    inclusive os que saíram do e-mail por não valerem mais) e só os itens válidos.
create or replace function public.painel_avisos_pendentes(p_obra_id uuid default null, p_resumo boolean default false)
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
          'avisos', (select jsonb_agg(v.id) from public.obra_avisos v where v.obra_id = o.id and v.enviado_em is null),
          'destinatarios', coalesce((
            select jsonb_agg(jsonb_build_object('email', a.email, 'nome', a.nome) order by a.criado_em)
              from public.obra_acessos a
             where a.obra_id = o.id and a.ativo and a.avisos_email
               and (a.convite_enviado_em is not null or a.ultimo_acesso_em is not null)
          ), '[]'::jsonb),
          'decisoes', coalesce((
            select jsonb_agg(jsonb_build_object('titulo', d.titulo, 'valor', d.valor, 'prazo_dias', d.prazo_dias,
                                                'responder_ate', d.responder_ate) order by d.criada_em)
              from public.obra_avisos v join public.obra_decisoes d on d.id = v.ref_id
             where v.obra_id = o.id and v.enviado_em is null and v.tipo = 'decisao' and d.status = 'pendente'
          ), '[]'::jsonb),
          'diarios', coalesce((
            select jsonb_agg(jsonb_build_object(
                     'data', j->'data', 'numero', j->'numero',
                     'fotos', case when jsonb_typeof(j->'fotos') = 'array' then jsonb_array_length(j->'fotos') else 0 end,
                     'servicos', (select coalesce(jsonb_agg(sv->>'descricao'), '[]'::jsonb)
                                    from (select sv from jsonb_array_elements(case when jsonb_typeof(j->'servicos') = 'array' then j->'servicos' else '[]'::jsonb end) sv
                                           where coalesce(sv->>'descricao', '') <> '' limit 3) s3))
                   order by j->>'data')
              from public.obra_avisos v
              join lateral (select to_jsonb(dd) j from public.diarios_obra dd where dd.id = v.ref_id and dd.visivel_cliente) dj on true
             where v.obra_id = o.id and v.enviado_em is null and v.tipo = 'diario'
          ), '[]'::jsonb),
          'medicoes', coalesce((
            select jsonb_agg(jsonb_build_object(
                     'numero', b.numero, 'periodo', b.periodo, 'pago', v.tipo = 'pagamento',
                     'valor', (select coalesce(sum(mi.quantidade * mi.valor_unitario), 0) from public.medicao_itens mi where mi.boletim_id = b.id))
                   order by b.numero)
              from public.obra_avisos v join public.medicao_boletins b on b.id = v.ref_id
             where v.obra_id = o.id and v.enviado_em is null
               and ((v.tipo = 'pagamento' and b.status = 'pago')
                 or (v.tipo = 'medicao' and b.status in ('aprovado', 'pago')
                     and not exists (select 1 from public.obra_avisos v2 where v2.tipo = 'pagamento' and v2.ref_id = b.id and v2.enviado_em is null)))
          ), '[]'::jsonb)
        ) x
          from public.obras o
          join public.obra_painel p on p.obra_id = o.id and p.ativo
         where exists (select 1 from public.obra_avisos v where v.obra_id = o.id and v.enviado_em is null)
           and case
                 when p_obra_id is not null then o.id = p_obra_id
                 when p_resumo then true
                 else exists (select 1 from public.obra_avisos v
                               join public.obra_decisoes d on d.id = v.ref_id and d.status = 'pendente'
                              where v.obra_id = o.id and v.enviado_em is null and v.tipo = 'decisao')
               end
      ) s
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.painel_avisos_pendentes(uuid, boolean) from public, anon;
grant execute on function public.painel_avisos_pendentes(uuid, boolean) to authenticated, service_role;

create or replace function public.painel_avisos_marcar(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  perform public.tyron_exigir_equipe();
  update public.obra_avisos set enviado_em = now() where id = any(p_ids) and enviado_em is null;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.painel_avisos_marcar(uuid[]) from public, anon;
grant execute on function public.painel_avisos_marcar(uuid[]) to authenticated, service_role;

-- 5. O cliente lê (p_receber nulo) ou muda a própria preferência. Equipe: nulo.
create or replace function public.painel_avisos_preferencia(p_obra_id uuid, p_receber boolean default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := public.painel_email_atual();
  v_acesso public.obra_acessos;
begin
  select a.* into v_acesso
    from public.obra_acessos a
    join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
   where a.obra_id = p_obra_id and a.ativo and a.email = v_email;
  if not found then
    if public.is_staff() then return null; end if;
    raise exception 'Sem acesso a esta obra' using errcode = '42501';
  end if;
  if p_receber is not null then
    update public.obra_acessos set avisos_email = p_receber where id = v_acesso.id;
    v_acesso.avisos_email := p_receber;
  end if;
  return jsonb_build_object('email', v_acesso.email, 'avisos_email', v_acesso.avisos_email);
end;
$$;
revoke all on function public.painel_avisos_preferencia(uuid, boolean) from public, anon;
grant execute on function public.painel_avisos_preferencia(uuid, boolean) to authenticated;

commit;
