-- =============================================================================
-- 0048 — Obra Aberta: painel do cliente (Fase 4.02)
--
-- O que faz:
--   1. 1.5.02b: as RPCs security definer de planilha e medição passam a exigir
--      equipe (is_staff) ou service_role. Antes, qualquer usuário logado — e o
--      cliente do painel será um usuário logado — podia chamá-las.
--   2. obra_painel: liga/desliga o painel por obra, capa e mensagem.
--   3. obra_acessos: quem acompanha cada obra (e-mail, nome, papel, se aprova).
--   4. obra_decisoes: alterações que esperam a decisão do cliente; depois de
--      decidida, a linha não muda mais nem pode ser apagada (auditoria).
--   5. diarios_obra.visivel_cliente (padrão: sim) e
--      documentos.visivel_cliente (padrão: não).
--   6. Funções do painel (o cliente NUNCA lê tabela; só estas funções, que
--      devolvem uma lista branca de campos):
--        painel_email_autorizado(email)  → anon: pode pedir código?
--        painel_minhas_obras()           → obras que o usuário acompanha
--        painel_obra(obra_id)            → tudo o que o cliente vê da obra
--        painel_decidir(id, aprovar, comentario)
--
-- O cliente nunca recebe: custo planejado, custo real, BDI, margem, preço de
-- fornecedor, lista de compras, contas, empréstimos, riscos, observações e
-- ocorrências do diário, nomes da equipe de obra.
--
-- Reverter: 0048_obra_aberta_painel.down.sql
-- Idempotente: pode rodar de novo sem erro.
-- =============================================================================

begin;

-- 1. 1.5.02b — RPCs internas só para a equipe ----------------------------------
-- Corpo idêntico ao original (0001, 0003, 0005), mais a checagem no início e
-- search_path fixo.

create or replace function public.tyron_exigir_equipe()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce((select auth.jwt() ->> 'role'), '') = 'service_role' then
    return;
  end if;
  if not public.is_staff() then
    raise exception 'Ação restrita à equipe da Tyron' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.tyron_exigir_equipe() from public, anon;
grant execute on function public.tyron_exigir_equipe() to authenticated, service_role;

create or replace function public.fechar_venda(p_obra_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.tyron_exigir_equipe();
  update planilhas
     set status = 'fechada', fechado_em = now()
   where obra_id = p_obra_id and tipo = 'venda' and status = 'rascunho';
  if not found then
    raise exception 'Venda inexistente ou já fechada para a obra %', p_obra_id;
  end if;
end;
$$;

create or replace function public.aprovar_custo_planejado(p_obra_id uuid, p_aprovado_por uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.tyron_exigir_equipe();
  update planilhas
     set status = 'aprovada', aprovado_em = now(), aprovado_por = p_aprovado_por
   where obra_id = p_obra_id and tipo = 'custo_planejado' and status = 'rascunho';
  if not found then
    raise exception 'Custo Planejado inexistente ou não está em rascunho (obra %)', p_obra_id;
  end if;

  update planilhas
     set status = 'liberada'
   where obra_id = p_obra_id and tipo = 'custo_real';
end;
$$;

create or replace function public.criar_aditivo(p_obra_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_venda_status text;
  v_num          int;
  v_id           uuid;
begin
  perform public.tyron_exigir_equipe();
  select status into v_venda_status
    from planilhas where obra_id = p_obra_id and tipo = 'venda';

  if v_venda_status is distinct from 'fechada' then
    raise exception 'Aditivo só pode ser criado após o fechamento da Venda (status: %)',
      coalesce(v_venda_status, 'inexistente');
  end if;

  select coalesce(max(aditivo_numero), 0) + 1 into v_num
    from planilhas where obra_id = p_obra_id and tipo = 'aditivo';

  insert into planilhas (obra_id, tipo, aditivo_numero, status)
       values (p_obra_id, 'aditivo', v_num, 'rascunho')
    returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.fechar_aditivo(p_planilha_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.tyron_exigir_equipe();
  update planilhas
     set status = 'fechada', fechado_em = now()
   where id = p_planilha_id and tipo = 'aditivo' and status = 'rascunho';
  if not found then
    raise exception 'Aditivo inexistente ou já fechado (%)', p_planilha_id;
  end if;
end;
$$;

create or replace function public.criar_boletim_medicao(
  p_obra_id uuid,
  p_periodo text default null,
  p_data    date default current_date
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_venda_status text;
  v_num          int;
  v_id           uuid;
begin
  perform public.tyron_exigir_equipe();
  select status into v_venda_status
    from planilhas where obra_id = p_obra_id and tipo = 'venda';

  if v_venda_status is distinct from 'fechada' then
    raise exception 'Medição só pode ser emitida após o fechamento da Venda (status: %)',
      coalesce(v_venda_status, 'inexistente');
  end if;

  select coalesce(max(numero), 0) + 1 into v_num
    from medicao_boletins where obra_id = p_obra_id;

  insert into medicao_boletins (obra_id, numero, periodo, data_medicao)
       values (p_obra_id, v_num, p_periodo, p_data)
    returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.reabrir_custo_planejado(
  p_obra_id           uuid,
  p_apagar_custo_real boolean default false
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_plan_id  uuid;
  v_real_id  uuid;
  v_real_qtd int;
begin
  perform public.tyron_exigir_equipe();
  select id into v_plan_id
    from planilhas
   where obra_id = p_obra_id and tipo = 'custo_planejado' and status = 'aprovada';
  if not found then
    raise exception 'Custo Planejado não está aprovado — nada a reabrir (obra %)', p_obra_id;
  end if;

  select id into v_real_id
    from planilhas
   where obra_id = p_obra_id and tipo = 'custo_real';

  select count(*) into v_real_qtd
    from planilha_itens
   where obra_id = p_obra_id and tipo = 'custo_real';

  if v_real_qtd > 0 and not p_apagar_custo_real then
    raise exception
      'O Custo Real possui % item(ns) que serão apagados. Confirme a exclusão para reabrir.', v_real_qtd
      using errcode = 'check_violation';
  end if;

  if v_real_id is not null then
    delete from planilha_itens
     where obra_id = p_obra_id and tipo = 'custo_real';
    delete from planilha_categorias
     where obra_id = p_obra_id and tipo = 'custo_real';
    update planilhas set status = 'bloqueada' where id = v_real_id;
  end if;

  update planilhas
     set status = 'rascunho', aprovado_em = null, aprovado_por = null
   where id = v_plan_id;
end;
$$;

-- 2. obra_painel -----------------------------------------------------------------
create table if not exists public.obra_painel (
  obra_id        uuid primary key references public.obras(id) on delete cascade,
  ativo          boolean not null default false,
  capa_url       text,
  -- recorte da capa (CSS object-position), ex.: 'center 60%'
  capa_posicao   text,
  apresentacao   text,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid default auth.uid(),
  constraint obra_painel_apresentacao_tam check (char_length(apresentacao) <= 600),
  constraint obra_painel_capa_https check (capa_url is null or capa_url ~ '^https://')
);

-- 3. obra_acessos ----------------------------------------------------------------
create table if not exists public.obra_acessos (
  id                  uuid primary key default gen_random_uuid(),
  obra_id             uuid not null references public.obras(id) on delete cascade,
  email               text not null,
  nome                text not null,
  papel               text not null default 'titular',
  pode_aprovar        boolean not null default false,
  ativo               boolean not null default true,
  convite_enviado_em  timestamptz,
  ultimo_acesso_em    timestamptz,
  criado_em           timestamptz not null default now(),
  criado_por          uuid default auth.uid(),
  constraint obra_acessos_email_formato check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint obra_acessos_nome_tam check (char_length(btrim(nome)) between 2 and 80),
  constraint obra_acessos_papel check (papel in ('titular', 'familia', 'arquiteto', 'outro')),
  constraint obra_acessos_unico unique (obra_id, email)
);
create index if not exists ix_obra_acessos_email on public.obra_acessos (email) where ativo;

-- 4. obra_decisoes ---------------------------------------------------------------
create table if not exists public.obra_decisoes (
  id                  uuid primary key default gen_random_uuid(),
  obra_id             uuid not null references public.obras(id) on delete cascade,
  titulo              text not null,
  descricao           text,
  -- impacto: valor positivo aumenta o contrato; negativo reduz
  valor               numeric(14,2) not null default 0,
  prazo_dias          integer not null default 0,
  aditivo_planilha_id uuid references public.planilhas(id) on delete set null,
  responder_ate       date,
  status              text not null default 'pendente',
  criada_em           timestamptz not null default now(),
  criada_por          uuid default auth.uid(),
  decidida_em         timestamptz,
  decidida_por        uuid,
  decidida_por_email  text,
  decidida_por_nome   text,
  comentario_cliente  text,
  constraint obra_decisoes_status check (status in ('pendente', 'aprovada', 'recusada', 'cancelada')),
  constraint obra_decisoes_titulo_tam check (char_length(btrim(titulo)) between 3 and 140),
  constraint obra_decisoes_descricao_tam check (char_length(descricao) <= 2000),
  constraint obra_decisoes_comentario_tam check (char_length(comentario_cliente) <= 1000)
);
create index if not exists ix_obra_decisoes_obra on public.obra_decisoes (obra_id, status);

-- Trava de auditoria: a decisão só sai de "pendente" pelo painel (cliente) ou
-- para "cancelada" (equipe). Decidida/cancelada, não muda nem é apagada.
create or replace function public.tg_obra_decisoes_trava()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_pelo_painel boolean := coalesce(current_setting('tyron.painel_decisao', true), '') = 'sim';
begin
  if tg_op = 'INSERT' then
    new.status := 'pendente';
    new.decidida_em := null;
    new.decidida_por := null;
    new.decidida_por_email := null;
    new.decidida_por_nome := null;
    new.comentario_cliente := null;
    new.criada_em := now();
    new.criada_por := coalesce(new.criada_por, auth.uid());
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.status <> 'pendente' then
      raise exception 'Decisão já encerrada: não pode ser apagada (fica no histórico)' using errcode = '42501';
    end if;
    return old;
  end if;

  -- UPDATE
  if old.status <> 'pendente' then
    raise exception 'Decisão já encerrada: não pode ser alterada' using errcode = '42501';
  end if;
  if new.status in ('aprovada', 'recusada') and not v_pelo_painel then
    raise exception 'Só o cliente aprova ou recusa, pelo painel' using errcode = '42501';
  end if;
  if not v_pelo_painel then
    -- equipe editando uma pendente (ou cancelando): campos de decisão intocados
    new.decidida_em := null;
    new.decidida_por := null;
    new.decidida_por_email := null;
    new.decidida_por_nome := null;
    new.comentario_cliente := null;
  end if;
  new.obra_id := old.obra_id;
  new.criada_em := old.criada_em;
  new.criada_por := old.criada_por;
  return new;
end;
$$;

drop trigger if exists trg_obra_decisoes_trava on public.obra_decisoes;
create trigger trg_obra_decisoes_trava
  before insert or update or delete on public.obra_decisoes
  for each row execute function public.tg_obra_decisoes_trava();

-- RLS: só a equipe lê/grava as tabelas novas; o cliente usa as funções painel_*.
do $$
declare
  t text;
begin
  foreach t in array array['obra_painel', 'obra_acessos', 'obra_decisoes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists equipe_tudo on public.%I', t);
    execute format(
      'create policy equipe_tudo on public.%I for all to authenticated '
      'using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop;
end $$;

-- 5. O que o cliente vê do diário e dos documentos ------------------------------
alter table public.diarios_obra add column if not exists visivel_cliente boolean not null default true;
alter table public.documentos   add column if not exists visivel_cliente boolean not null default false;

-- 6. Funções do painel -------------------------------------------------------------

-- E-mail do usuário logado, como está no token (confirmado pelo código/link).
create or replace function public.painel_email_atual()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(lower(btrim(coalesce((select auth.jwt() ->> 'email'), ''))), '');
$$;
revoke all on function public.painel_email_atual() from public, anon;
grant execute on function public.painel_email_atual() to authenticated;

-- Pode pedir código de acesso? Chamado pela tela de entrada (anon). A tela
-- responde sempre a mesma frase, então a resposta não aparece para a pessoa.
-- Limite: 5 pedidos por e-mail por hora e 120 no total a cada 10 minutos.
create schema if not exists bastidores;
revoke all on schema bastidores from public, anon, authenticated;
create table if not exists bastidores.painel_pedidos_codigo (
  email_hash text not null,
  criado_em  timestamptz not null default now()
);
create index if not exists ix_painel_pedidos_codigo on bastidores.painel_pedidos_codigo (email_hash, criado_em);

create or replace function public.painel_email_autorizado(p_email text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_hash  text;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 200 then
    return false;
  end if;
  v_hash := md5(v_email);

  delete from bastidores.painel_pedidos_codigo where criado_em < now() - interval '1 day';
  if (select count(*) from bastidores.painel_pedidos_codigo where email_hash = v_hash and criado_em > now() - interval '1 hour') >= 5
     or (select count(*) from bastidores.painel_pedidos_codigo where criado_em > now() - interval '10 minutes') >= 120 then
    return false;
  end if;
  insert into bastidores.painel_pedidos_codigo (email_hash) values (v_hash);

  return exists (
    select 1
      from public.obra_acessos a
      join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
     where a.email = v_email and a.ativo
  );
end;
$$;
revoke all on function public.painel_email_autorizado(text) from public;
grant execute on function public.painel_email_autorizado(text) to anon, authenticated;

-- Obras que o usuário acompanha. Equipe: todas as obras com painel configurado.
create or replace function public.painel_minhas_obras()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff boolean := public.is_staff();
  v_email text := public.painel_email_atual();
begin
  return coalesce((
    select jsonb_agg(x order by x->>'nome')
      from (
        select jsonb_build_object(
                 'id', o.id,
                 'nome', o.name,
                 'local', o.location,
                 'capa_url', p.capa_url,
                 'capa_posicao', p.capa_posicao,
                 'ativo', p.ativo,
                 'papel', a.papel,
                 'pendentes', (select count(*) from public.obra_decisoes d where d.obra_id = o.id and d.status = 'pendente')
               ) as x
          from public.obras o
          join public.obra_painel p on p.obra_id = o.id
          left join public.obra_acessos a on a.obra_id = o.id and a.email = v_email and a.ativo
         where (v_staff)
            or (p.ativo and a.id is not null)
      ) s
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.painel_minhas_obras() from public, anon;
grant execute on function public.painel_minhas_obras() to authenticated;

-- Tudo o que o cliente vê de uma obra. Tabelas feitas à mão (obras, etapas,
-- diarios_obra, documentos) são lidas por to_jsonb + lista branca, para não
-- quebrar se uma coluna mudar e nunca levar um campo novo por engano.
create or replace function public.painel_obra(p_obra_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_staff   boolean := public.is_staff();
  v_email   text := public.painel_email_atual();
  v_acesso  public.obra_acessos;
  v_o       jsonb;
  v_painel  jsonb;
  v_ini     numeric;
  v_adit    numeric;
  v_medido  numeric;
  v_pago    numeric;
begin
  if not v_staff then
    select a.* into v_acesso
      from public.obra_acessos a
      join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
     where a.obra_id = p_obra_id and a.ativo and a.email = v_email;
    if not found then
      raise exception 'Sem acesso a esta obra' using errcode = '42501';
    end if;
    update public.obra_acessos set ultimo_acesso_em = now() where id = v_acesso.id;
  end if;

  select to_jsonb(o) into v_o from public.obras o where o.id = p_obra_id;
  if v_o is null then
    raise exception 'Obra não encontrada' using errcode = 'P0002';
  end if;

  select jsonb_build_object(
           'ativo', p.ativo, 'capa_url', p.capa_url, 'capa_posicao', p.capa_posicao,
           'apresentacao', p.apresentacao, 'atualizado_em', p.atualizado_em)
    into v_painel
    from public.obra_painel p where p.obra_id = p_obra_id;

  -- Contrato: Venda + aditivos fechados (mesma regra do medicaoService)
  select coalesce(sum(i.quantidade * i.valor_unitario), 0) into v_ini
    from public.planilha_itens i
   where i.obra_id = p_obra_id and i.tipo = 'venda';

  select coalesce(sum(i.quantidade * i.valor_unitario), 0) into v_adit
    from public.planilha_itens i
    join public.planilhas h on h.id = i.planilha_id
   where h.obra_id = p_obra_id and h.tipo = 'aditivo' and h.status = 'fechada';

  select coalesce(sum(mi.quantidade * mi.valor_unitario) filter (where b.status in ('aprovado', 'pago')), 0),
         coalesce(sum(mi.quantidade * mi.valor_unitario) filter (where b.status = 'pago'), 0)
    into v_medido, v_pago
    from public.medicao_boletins b
    join public.medicao_itens mi on mi.boletim_id = b.id
   where b.obra_id = p_obra_id;

  return jsonb_build_object(
    'gerado_em', now(),
    'usuario', jsonb_build_object(
      'email', v_email,
      'equipe', v_staff,
      'nome', v_acesso.nome,
      'papel', v_acesso.papel,
      'pode_aprovar', coalesce(v_acesso.pode_aprovar, false)
    ),
    'obra', jsonb_build_object(
      'id', v_o->'id',
      'nome', v_o->'name',
      'cliente', v_o->'client',
      'local', v_o->'location',
      'status', v_o->'status',
      'descricao', v_o->'description',
      'data_inicio', v_o->'start_date',
      'data_fim', v_o->'end_date',
      'contrato_numero', v_o->'contrato'->'numero',
      'contrato_objeto', v_o->'contrato'->'objeto',
      'contrato_assinatura', v_o->'contrato'->'dataAssinatura'
    ),
    'painel', v_painel,
    'responsavel', (
      select jsonb_build_object('nome', e.rt_nome, 'titulo', e.rt_titulo, 'crea', e.rt_crea)
        from public.empresa_config e limit 1
    ),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object('nome', a.nome, 'papel', a.papel) order by a.criado_em)
        from public.obra_acessos a where a.obra_id = p_obra_id and a.ativo
    ), '[]'::jsonb),
    'etapas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', j->'id', 'nome', j->'nome', 'ordem', j->'ordem',
               'data_inicio', j->'data_inicio', 'data_fim', j->'data_fim',
               'duracao_dias', j->'duracao_dias', 'percentual_fisico', j->'percentual_fisico',
               'status', j->'status')
             order by (j->>'ordem')::numeric nulls last, j->>'data_inicio')
        from (select to_jsonb(e) j from public.etapas e where e.obra_id = p_obra_id) s
    ), '[]'::jsonb),
    'diario', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', j->'id', 'data', j->'data', 'numero', j->'numero',
               'clima_manha', j->'clima_manha', 'clima_tarde', j->'clima_tarde',
               'temperatura_max', j->'temperatura_max', 'temperatura_min', j->'temperatura_min',
               'chuva_mm', j->'chuva_mm', 'total_funcionarios', j->'total_funcionarios',
               'servicos', (
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'descricao', sv->'descricao', 'percentual_executado', sv->'percentual_executado')), '[]'::jsonb)
                   from jsonb_array_elements(case when jsonb_typeof(j->'servicos') = 'array' then j->'servicos' else '[]'::jsonb end) sv
               ),
               'fotos', (
                 select coalesce(jsonb_agg(jsonb_build_object('url', ft->'url', 'legenda', ft->'legenda')), '[]'::jsonb)
                   from jsonb_array_elements(case when jsonb_typeof(j->'fotos') = 'array' then j->'fotos' else '[]'::jsonb end) ft
                  where ft->>'url' ~ '^https://'
               ))
             order by j->>'data' desc, (j->>'numero')::numeric desc nulls last)
        from (
          select to_jsonb(d) j
            from public.diarios_obra d
           where d.obra_id = p_obra_id and d.visivel_cliente
           order by d.data desc
           limit 180
        ) s
    ), '[]'::jsonb),
    'documentos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', j->'id', 'nome', j->'nome', 'tipo', j->'tipo', 'url', j->'url',
               'descricao', j->'descricao', 'data', coalesce(j->'data_upload', j->'created_at'))
             order by coalesce(j->>'data_upload', j->>'created_at') desc)
        from (select to_jsonb(d) j from public.documentos d where d.obra_id = p_obra_id and d.visivel_cliente) s
       where j->>'url' ~ '^https?://'
    ), '[]'::jsonb),
    'decisoes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'titulo', d.titulo, 'descricao', d.descricao, 'valor', d.valor,
               'prazo_dias', d.prazo_dias, 'responder_ate', d.responder_ate, 'status', d.status,
               'criada_em', d.criada_em, 'decidida_em', d.decidida_em,
               'decidida_por_nome', d.decidida_por_nome, 'comentario_cliente', d.comentario_cliente,
               'aditivo_numero', h.aditivo_numero)
             order by (d.status = 'pendente') desc, d.criada_em desc)
        from public.obra_decisoes d
        left join public.planilhas h on h.id = d.aditivo_planilha_id
       where d.obra_id = p_obra_id and d.status <> 'cancelada'
    ), '[]'::jsonb),
    'financeiro', jsonb_build_object(
      'venda_status', (select h.status from public.planilhas h where h.obra_id = p_obra_id and h.tipo = 'venda' limit 1),
      'contratado_inicial', v_ini,
      'aditivos', v_adit,
      'contratado', v_ini + v_adit,
      'medido', v_medido,
      'pago', v_pago,
      'categorias', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', c.id, 'nome', c.nome,
                 'contratado', (select coalesce(sum(i.quantidade * i.valor_unitario), 0)
                                  from public.planilha_itens i where i.categoria_id = c.id),
                 'medido', (select coalesce(sum(mi.quantidade * mi.valor_unitario), 0)
                              from public.medicao_itens mi
                              join public.medicao_boletins b on b.id = mi.boletim_id and b.status in ('aprovado', 'pago')
                              join public.planilha_itens i on i.id = mi.planilha_item_id
                             where i.categoria_id = c.id),
                 'itens', coalesce((
                   select jsonb_agg(jsonb_build_object(
                            'codigo', i.codigo, 'descricao', i.descricao, 'unidade', i.unidade,
                            'quantidade', i.quantidade, 'valor_unitario', i.valor_unitario,
                            'medido_qtd', (select coalesce(sum(mi.quantidade), 0)
                                             from public.medicao_itens mi
                                             join public.medicao_boletins b on b.id = mi.boletim_id and b.status in ('aprovado', 'pago')
                                            where mi.planilha_item_id = i.id))
                          order by i.ordem, i.codigo)
                     from public.planilha_itens i where i.categoria_id = c.id
                 ), '[]'::jsonb))
               order by c.ordem, c.nome)
          from public.planilha_categorias c
         where c.obra_id = p_obra_id and c.tipo = 'venda'
      ), '[]'::jsonb),
      'aditivos_lista', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'numero', h.aditivo_numero, 'fechado_em', h.fechado_em,
                 'valor', (select coalesce(sum(i.quantidade * i.valor_unitario), 0)
                             from public.planilha_itens i where i.planilha_id = h.id))
               order by h.aditivo_numero)
          from public.planilhas h
         where h.obra_id = p_obra_id and h.tipo = 'aditivo' and h.status = 'fechada'
      ), '[]'::jsonb),
      'boletins', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'numero', b.numero, 'periodo', b.periodo, 'data', b.data_medicao,
                 'status', b.status, 'data_pagamento', to_jsonb(b)->'data_pagamento',
                 'valor', (select coalesce(sum(mi.quantidade * mi.valor_unitario), 0)
                             from public.medicao_itens mi where mi.boletim_id = b.id))
               order by b.numero desc)
          from public.medicao_boletins b
         where b.obra_id = p_obra_id and b.status in ('aprovado', 'pago')
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.painel_obra(uuid) from public, anon;
grant execute on function public.painel_obra(uuid) to authenticated;

-- O cliente aprova ou recusa uma decisão. Só quem tem "pode_aprovar".
create or replace function public.painel_decidir(p_decisao_id uuid, p_aprovar boolean, p_comentario text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email   text := public.painel_email_atual();
  v_d       public.obra_decisoes;
  v_acesso  public.obra_acessos;
  v_coment  text := nullif(btrim(coalesce(p_comentario, '')), '');
begin
  if p_aprovar is null then
    raise exception 'Escolha aprovar ou recusar' using errcode = '22023';
  end if;
  if char_length(v_coment) > 1000 then
    raise exception 'Comentário com mais de 1000 caracteres' using errcode = '22023';
  end if;

  select * into v_d from public.obra_decisoes where id = p_decisao_id for update;
  if not found then
    raise exception 'Decisão não encontrada' using errcode = 'P0002';
  end if;

  select a.* into v_acesso
    from public.obra_acessos a
    join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
   where a.obra_id = v_d.obra_id and a.ativo and a.email = v_email;
  if not found or not v_acesso.pode_aprovar then
    raise exception 'Seu acesso não permite decidir nesta obra' using errcode = '42501';
  end if;
  if v_d.status <> 'pendente' then
    raise exception 'Esta decisão já foi encerrada' using errcode = '22023';
  end if;

  perform set_config('tyron.painel_decisao', 'sim', true);
  update public.obra_decisoes
     set status = case when p_aprovar then 'aprovada' else 'recusada' end,
         decidida_em = now(),
         decidida_por = auth.uid(),
         decidida_por_email = v_email,
         decidida_por_nome = v_acesso.nome,
         comentario_cliente = v_coment
   where id = p_decisao_id
   returning * into v_d;
  perform set_config('tyron.painel_decisao', '', true);

  return jsonb_build_object('id', v_d.id, 'status', v_d.status, 'decidida_em', v_d.decidida_em);
end;
$$;
revoke all on function public.painel_decidir(uuid, boolean, text) from public, anon;
grant execute on function public.painel_decidir(uuid, boolean, text) to authenticated;

-- Funções internas de gatilho não ficam expostas na API
revoke all on function public.tg_obra_decisoes_trava() from public, anon, authenticated;

commit;

-- Conferência (rodar depois, opcional): funções security definer do schema
-- public que um usuário logado comum ainda pode executar.
-- select p.oid::regprocedure
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.prosecdef
--    and has_function_privilege('authenticated', p.oid, 'execute')
--  order by 1;
