-- 0056 · Obra Aberta, item 5.03: entrega da obra no painel do cliente.
--
-- O site promete "vistoria final com você, termo de entrega, garantias e manual
-- de uso e manutenção". Esta migration guarda isso por obra:
--   obra_entrega               1 linha por obra: situação, datas, termo, recebimento
--   obra_vistoria_pendencias   o que a vistoria final apontou e quando foi resolvido
--   obra_entrega_sistemas      sistemas da casa: cuidados de uso, garantias, manutenções
-- O cliente lê só por painel_entrega e confirma o recebimento por
-- painel_entrega_receber, que fica registrado e não muda depois.
--
-- Prazos de garantia: o modelo do sistema traz SUGESTÕES. O cliente só vê as
-- garantias e o manual depois que a equipe publica (manual_publicado_em),
-- confirmando que os prazos seguem o contrato e a ABNT NBR 17170:2022.
--
-- Depende da 0048 e da 0051 (obra_acessos, obra_painel, documentos_obras.visivel_cliente).
-- Aplicar no SQL Editor. Reverter: 0056_obra_entrega.down.sql.

-- 1. Validação das listas (jsonb) de garantias e manutenções ----------------------
create or replace function public.obra_entrega_garantias_ok(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) <= 30
     and not exists (
       select 1 from jsonb_array_elements(p) e
        where jsonb_typeof(e) <> 'object'
           or jsonb_typeof(e->'item') is distinct from 'string'
           or char_length(btrim(e->>'item')) not between 2 and 140
           or jsonb_typeof(e->'meses') is distinct from 'number'
           or (e->>'meses')::numeric <> trunc((e->>'meses')::numeric)
           or (e->>'meses')::numeric not between 1 and 360
     );
$$;

create or replace function public.obra_entrega_manutencoes_ok(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) <= 30
     and not exists (
       select 1 from jsonb_array_elements(p) e
        where jsonb_typeof(e) <> 'object'
           or jsonb_typeof(e->'atividade') is distinct from 'string'
           or char_length(btrim(e->>'atividade')) not between 3 and 200
           or jsonb_typeof(e->'meses') is distinct from 'number'
           or (e->>'meses')::numeric <> trunc((e->>'meses')::numeric)
           or (e->>'meses')::numeric not between 1 and 120
           or coalesce(e->>'quem', '') not in ('proprietario', 'especializada')
     );
$$;

-- 2. Tabelas -------------------------------------------------------------------------
create table if not exists public.obra_entrega (
  obra_id               uuid primary key references public.obras(id) on delete cascade,
  -- preparando: só a equipe vê · vistoria: vistoria final marcada/feita · entregue
  status                text not null default 'preparando',
  vistoria_em           date,
  entregue_em           date,
  mensagem              text,
  termo_documento_id    uuid references public.documentos_obras(id) on delete set null,
  manual_documento_id   uuid references public.documentos_obras(id) on delete set null,
  manual_publicado_em   timestamptz,
  manual_publicado_por  uuid,
  recebido_em           timestamptz,
  recebido_por          uuid,
  recebido_por_email    text,
  recebido_por_nome     text,
  recebido_comentario   text,
  -- pendências abertas no momento do recebimento (ressalvas do termo)
  recebido_ressalvas    jsonb,
  atualizado_em         timestamptz not null default now(),
  atualizado_por        uuid default auth.uid(),
  constraint obra_entrega_status check (status in ('preparando', 'vistoria', 'entregue')),
  constraint obra_entrega_data check (status <> 'entregue' or entregue_em is not null),
  constraint obra_entrega_mensagem_tam check (char_length(mensagem) <= 1200),
  constraint obra_entrega_comentario_tam check (char_length(recebido_comentario) <= 1000)
);

create table if not exists public.obra_vistoria_pendencias (
  id            uuid primary key default gen_random_uuid(),
  obra_id       uuid not null references public.obras(id) on delete cascade,
  ambiente      text,
  descricao     text not null,
  prazo         date,
  resolvida_em  date,
  ordem         integer not null default 0,
  criado_em     timestamptz not null default now(),
  constraint obra_vistoria_ambiente_tam check (char_length(ambiente) <= 60),
  constraint obra_vistoria_descricao_tam check (char_length(btrim(descricao)) between 3 and 300)
);
create index if not exists ix_obra_vistoria_obra on public.obra_vistoria_pendencias (obra_id);

create table if not exists public.obra_entrega_sistemas (
  id           uuid primary key default gen_random_uuid(),
  obra_id      uuid not null references public.obras(id) on delete cascade,
  nome         text not null,
  fornecedor   text,
  cuidados     text,
  garantias    jsonb not null default '[]'::jsonb,
  manutencoes  jsonb not null default '[]'::jsonb,
  ordem        integer not null default 0,
  criado_em    timestamptz not null default now(),
  constraint obra_sistemas_nome_tam check (char_length(btrim(nome)) between 2 and 80),
  constraint obra_sistemas_fornecedor_tam check (char_length(fornecedor) <= 160),
  constraint obra_sistemas_cuidados_tam check (char_length(cuidados) <= 3000),
  constraint obra_sistemas_garantias check (public.obra_entrega_garantias_ok(garantias)),
  constraint obra_sistemas_manutencoes check (public.obra_entrega_manutencoes_ok(manutencoes))
);
create index if not exists ix_obra_sistemas_obra on public.obra_entrega_sistemas (obra_id, ordem);

-- 3. Trava do recebimento ---------------------------------------------------------------
-- O recebimento só é gravado pelo cliente (painel_entrega_receber). Depois de
-- gravado, nem ele nem a data/situação da entrega mudam, e a linha não é apagada.
create or replace function public.tg_obra_entrega_trava()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_pelo_painel boolean := coalesce(current_setting('tyron.painel_entrega', true), '') = 'sim';
begin
  if tg_op = 'DELETE' then
    if old.recebido_em is not null then
      raise exception 'Entrega já recebida pelo cliente: não pode ser apagada' using errcode = '42501';
    end if;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if new.recebido_em is not null or new.recebido_por is not null or new.recebido_ressalvas is not null
       or new.recebido_por_email is not null or new.recebido_por_nome is not null or new.recebido_comentario is not null then
      raise exception 'O recebimento só é registrado pelo cliente no painel' using errcode = '42501';
    end if;
  else
    if old.recebido_em is not null then
      if (new.recebido_em, new.recebido_por, new.recebido_por_email, new.recebido_por_nome, new.recebido_comentario, new.recebido_ressalvas)
         is distinct from
         (old.recebido_em, old.recebido_por, old.recebido_por_email, old.recebido_por_nome, old.recebido_comentario, old.recebido_ressalvas)
         or new.status is distinct from old.status
         or new.entregue_em is distinct from old.entregue_em then
        raise exception 'Entrega já recebida pelo cliente: recebimento, situação e data não mudam' using errcode = '42501';
      end if;
    elsif not v_pelo_painel and
       (new.recebido_em, new.recebido_por, new.recebido_por_email, new.recebido_por_nome, new.recebido_comentario, new.recebido_ressalvas)
       is distinct from (null::timestamptz, null::uuid, null::text, null::text, null::text, null::jsonb) then
      raise exception 'O recebimento só é registrado pelo cliente no painel' using errcode = '42501';
    end if;
  end if;

  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_obra_entrega_trava on public.obra_entrega;
create trigger trg_obra_entrega_trava
  before insert or update or delete on public.obra_entrega
  for each row execute function public.tg_obra_entrega_trava();

-- 4. RLS: só a equipe lê/grava; o cliente usa as funções painel_* ----------------------
do $$
declare
  t text;
begin
  foreach t in array array['obra_entrega', 'obra_vistoria_pendencias', 'obra_entrega_sistemas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists equipe_tudo on public.%I', t);
    execute format(
      'create policy equipe_tudo on public.%I for all to authenticated '
      'using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop;
end $$;

-- 5. O que o cliente vê -------------------------------------------------------------------
-- null: não há entrega para mostrar (sem linha, ou "preparando" para o cliente).
-- A equipe recebe tudo, inclusive o que ainda não foi publicado (prévia).
create or replace function public.painel_entrega(p_obra_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff   boolean := public.is_staff();
  v_email   text := public.painel_email_atual();
  v_acesso  public.obra_acessos;
  v_e       public.obra_entrega;
  v_manual  boolean;
begin
  if not v_staff then
    select a.* into v_acesso
      from public.obra_acessos a
      join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
     where a.obra_id = p_obra_id and a.ativo and a.email = v_email;
    if not found then
      raise exception 'Sem acesso a esta obra' using errcode = '42501';
    end if;
  end if;

  select * into v_e from public.obra_entrega where obra_id = p_obra_id;
  if not found or (not v_staff and v_e.status = 'preparando') then
    return null;
  end if;
  v_manual := v_e.manual_publicado_em is not null;

  return jsonb_build_object(
    'status', v_e.status,
    'vistoria_em', v_e.vistoria_em,
    'entregue_em', v_e.entregue_em,
    'mensagem', v_e.mensagem,
    'manual_publicado', v_manual,
    'termo', (select jsonb_build_object('nome', d.nome, 'url', d.url)
                from public.documentos_obras d
               where d.id = v_e.termo_documento_id and d.obra_id = p_obra_id
                 and d.visivel_cliente and d.url ~ '^https?://'),
    'manual', (select jsonb_build_object('nome', d.nome, 'url', d.url)
                 from public.documentos_obras d
                where d.id = v_e.manual_documento_id and d.obra_id = p_obra_id
                  and d.visivel_cliente and d.url ~ '^https?://'
                  and (v_manual or v_staff)),
    'recebido', case when v_e.recebido_em is null then null else jsonb_build_object(
                  'em', v_e.recebido_em, 'nome', v_e.recebido_por_nome,
                  'comentario', v_e.recebido_comentario,
                  'ressalvas', coalesce(v_e.recebido_ressalvas, '[]'::jsonb)) end,
    'pode_receber', (not v_staff and coalesce(v_acesso.pode_aprovar, false)
                     and v_e.status = 'entregue' and v_e.recebido_em is null),
    'pendencias', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'ambiente', p.ambiente, 'descricao', p.descricao,
               'prazo', p.prazo, 'resolvida_em', p.resolvida_em)
             order by (p.resolvida_em is null) desc, p.ordem, p.criado_em)
        from public.obra_vistoria_pendencias p
       where p.obra_id = p_obra_id
    ), '[]'::jsonb),
    'sistemas', case when v_manual or v_staff then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'nome', s.nome, 'fornecedor', s.fornecedor, 'cuidados', s.cuidados,
               'garantias', s.garantias, 'manutencoes', s.manutencoes)
             order by s.ordem, s.criado_em)
        from public.obra_entrega_sistemas s
       where s.obra_id = p_obra_id
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;
revoke all on function public.painel_entrega(uuid) from public, anon;
grant execute on function public.painel_entrega(uuid) to authenticated;

-- 6. O cliente confirma o recebimento ------------------------------------------------------
-- Só quem pode decidir (pode_aprovar) e só com a obra "entregue". Grava quem,
-- quando, o comentário e as pendências ainda abertas (ressalvas). Não se desfaz.
create or replace function public.painel_entrega_receber(p_obra_id uuid, p_comentario text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email   text := public.painel_email_atual();
  v_acesso  public.obra_acessos;
  v_e       public.obra_entrega;
  v_coment  text := nullif(btrim(coalesce(p_comentario, '')), '');
begin
  if char_length(v_coment) > 1000 then
    raise exception 'Comentário com mais de 1000 caracteres' using errcode = '22023';
  end if;

  select a.* into v_acesso
    from public.obra_acessos a
    join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
   where a.obra_id = p_obra_id and a.ativo and a.email = v_email;
  if not found or not v_acesso.pode_aprovar then
    raise exception 'Seu acesso não permite confirmar o recebimento' using errcode = '42501';
  end if;

  select * into v_e from public.obra_entrega where obra_id = p_obra_id for update;
  if not found or v_e.status <> 'entregue' then
    raise exception 'A obra ainda não foi entregue' using errcode = '22023';
  end if;
  if v_e.recebido_em is not null then
    raise exception 'O recebimento já foi confirmado' using errcode = '22023';
  end if;

  perform set_config('tyron.painel_entrega', 'sim', true);
  update public.obra_entrega
     set recebido_em = now(),
         recebido_por = auth.uid(),
         recebido_por_email = v_email,
         recebido_por_nome = v_acesso.nome,
         recebido_comentario = v_coment,
         recebido_ressalvas = coalesce((
           select jsonb_agg(jsonb_build_object('ambiente', p.ambiente, 'descricao', p.descricao, 'prazo', p.prazo)
                            order by p.ordem, p.criado_em)
             from public.obra_vistoria_pendencias p
            where p.obra_id = p_obra_id and p.resolvida_em is null), '[]'::jsonb)
   where obra_id = p_obra_id
   returning * into v_e;
  perform set_config('tyron.painel_entrega', '', true);

  return jsonb_build_object('recebido_em', v_e.recebido_em, 'ressalvas', jsonb_array_length(v_e.recebido_ressalvas));
end;
$$;
revoke all on function public.painel_entrega_receber(uuid, text) from public, anon;
grant execute on function public.painel_entrega_receber(uuid, text) to authenticated;

revoke all on function public.tg_obra_entrega_trava() from public, anon, authenticated;
