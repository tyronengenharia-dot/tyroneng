-- 0071 · Obra Aberta, item 5.09: chamados do cliente no painel.
--
-- Até aqui o cliente só respondia ao que a equipe mandava (decisões, briefing);
-- para pedir, perguntar ou avisar de um problema ele ia para o WhatsApp, e a
-- conversa saía do sistema. Agora quem tem acesso ao painel abre um chamado em
-- /painel/obra/<id>/chamados, a equipe responde na aba "Chamados" da obra, e
-- tudo fica registrado com nome, data e hora.
--
-- Regras:
--   * Chamado = tipo, assunto e uma conversa (mensagens). Número sequencial por obra.
--   * Situação: aberto (esperando a equipe) → respondido (a equipe respondeu)
--     → resolvido. Resposta do cliente em chamado respondido ou resolvido o
--     reabre.
--   * Nada se apaga nem se edita: sem grant de update/delete para ninguém; toda
--     gravação passa pelas funções abaixo (security definer). Só a exclusão da
--     obra leva os chamados junto (cascade).
--   * O cliente nunca vê o nome de quem respondeu na equipe: aparece "Equipe
--     Tyron" (regra do painel: nomes da equipe não aparecem). O e-mail de quem
--     respondeu fica gravado para a equipe.
--   * Todos que acompanham a obra no painel veem os chamados da obra.
--   * Limite contra abuso: 30 mensagens por pessoa por hora.
--
-- Depende da 0048 (obra_acessos, obra_painel, painel_email_atual) e da 0027
-- (is_staff). A 0055 (obra_acessos.avisos_email) é lida se existir.
-- Idempotente. Aplicar no SQL Editor. Reverter: 0071_obra_chamados.down.sql.

begin;

-- 1. Tabelas -----------------------------------------------------------------------------
create table if not exists public.obra_chamados (
  id                uuid primary key default gen_random_uuid(),
  obra_id           uuid not null references public.obras(id) on delete cascade,
  numero            integer not null,
  tipo              text not null,
  assunto           text not null,
  status            text not null default 'aberto',
  aberto_por_email  text not null,
  aberto_por_nome   text not null,
  criado_em         timestamptz not null default now(),
  -- última mensagem (de qualquer lado)
  atualizado_em     timestamptz not null default now(),
  resolvido_em      timestamptz,
  constraint obra_chamados_tipo check (tipo in ('duvida', 'pedido', 'problema', 'outro')),
  constraint obra_chamados_status check (status in ('aberto', 'respondido', 'resolvido')),
  constraint obra_chamados_assunto check (char_length(btrim(assunto)) between 3 and 120),
  constraint obra_chamados_numero unique (obra_id, numero)
);
create index if not exists obra_chamados_por_obra on public.obra_chamados (obra_id, atualizado_em desc);
create index if not exists obra_chamados_abertos on public.obra_chamados (status) where status = 'aberto';

create table if not exists public.obra_chamado_mensagens (
  id           uuid primary key default gen_random_uuid(),
  chamado_id   uuid not null references public.obra_chamados(id) on delete cascade,
  autor        text not null,
  autor_nome   text not null,
  autor_email  text,
  texto        text not null,
  criada_em    timestamptz not null default now(),
  constraint obra_chamado_mensagens_autor check (autor in ('cliente', 'equipe')),
  constraint obra_chamado_mensagens_texto check (char_length(btrim(texto)) between 1 and 4000)
);
create index if not exists obra_chamado_mensagens_por_chamado on public.obra_chamado_mensagens (chamado_id, criada_em);
create index if not exists obra_chamado_mensagens_por_email on public.obra_chamado_mensagens (autor_email, criada_em);

-- A equipe só lê direto; gravar é pelas funções.
alter table public.obra_chamados enable row level security;
alter table public.obra_chamado_mensagens enable row level security;
revoke all on public.obra_chamados, public.obra_chamado_mensagens from public, anon, authenticated;
grant select on public.obra_chamados, public.obra_chamado_mensagens to authenticated;
drop policy if exists equipe_le on public.obra_chamados;
create policy equipe_le on public.obra_chamados for select to authenticated using ((select public.is_staff()));
drop policy if exists equipe_le on public.obra_chamado_mensagens;
create policy equipe_le on public.obra_chamado_mensagens for select to authenticated using ((select public.is_staff()));

-- 2. Quem pode: equipe, ou e-mail com acesso ativo e painel ligado ----------------------------
-- Devolve o acesso (null para a equipe). Erro 42501 para quem não pode.
create or replace function public.painel_chamado_acesso(p_obra_id uuid)
returns public.obra_acessos
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_acesso public.obra_acessos;
begin
  if public.is_staff() then
    return null;
  end if;
  select a.* into v_acesso
    from public.obra_acessos a
    join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
   where a.obra_id = p_obra_id and a.ativo and a.email = public.painel_email_atual();
  if not found then
    raise exception 'Sem acesso a esta obra' using errcode = '42501';
  end if;
  return v_acesso;
end;
$$;
revoke all on function public.painel_chamado_acesso(uuid) from public, anon, authenticated;

-- Texto limpo e dentro do limite; senão 22023.
create or replace function public.painel_chamado_texto(p_texto text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(coalesce(p_texto, ''));
begin
  if v = '' then
    raise exception 'Escreva a mensagem' using errcode = '22023';
  end if;
  if char_length(v) > 4000 then
    raise exception 'Mensagem longa demais (até 4.000 caracteres)' using errcode = '22023';
  end if;
  return v;
end;
$$;
revoke all on function public.painel_chamado_texto(text) from public, anon, authenticated;

create or replace function public.painel_chamado_limite(p_email text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.obra_chamado_mensagens
       where autor_email = p_email and criada_em > now() - interval '1 hour') >= 30 then
    raise exception 'Muitas mensagens em pouco tempo. Tente de novo mais tarde.' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.painel_chamado_limite(text) from public, anon, authenticated;

-- 3. Leitura pelo painel --------------------------------------------------------------------
-- Lista da obra, mais recente primeiro, com a conversa de cada chamado.
create or replace function public.painel_chamados(p_obra_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.painel_chamado_acesso(p_obra_id);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', c.id,
             'numero', c.numero,
             'tipo', c.tipo,
             'assunto', c.assunto,
             'status', c.status,
             'aberto_por_nome', c.aberto_por_nome,
             'criado_em', c.criado_em,
             'atualizado_em', c.atualizado_em,
             'resolvido_em', c.resolvido_em,
             'mensagens', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'id', m.id,
                        'autor', m.autor,
                        'autor_nome', m.autor_nome,
                        'texto', m.texto,
                        'criada_em', m.criada_em
                      ) order by m.criada_em, m.id)
                 from public.obra_chamado_mensagens m
                where m.chamado_id = c.id), '[]'::jsonb)
           ) order by (c.status = 'resolvido'), c.atualizado_em desc)
      from public.obra_chamados c
     where c.obra_id = p_obra_id), '[]'::jsonb);
end;
$$;
revoke all on function public.painel_chamados(uuid) from public, anon;
grant execute on function public.painel_chamados(uuid) to authenticated;

-- 4. O cliente abre um chamado ---------------------------------------------------------------
-- A equipe não abre chamado pelo painel (responde pelo sistema). Devolve o que o
-- aviso por e-mail à equipe precisa.
create or replace function public.painel_chamado_abrir(p_obra_id uuid, p_tipo text, p_assunto text, p_texto text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_acesso  public.obra_acessos := public.painel_chamado_acesso(p_obra_id);
  v_email   text := public.painel_email_atual();
  v_assunto text := btrim(coalesce(p_assunto, ''));
  v_texto   text := public.painel_chamado_texto(p_texto);
  v_c       public.obra_chamados;
begin
  if v_acesso.id is null then
    raise exception 'A equipe responde os chamados pelo sistema, na aba Chamados da obra' using errcode = '22023';
  end if;
  if p_tipo is null or p_tipo not in ('duvida', 'pedido', 'problema', 'outro') then
    raise exception 'Escolha o tipo do chamado' using errcode = '22023';
  end if;
  if char_length(v_assunto) < 3 then
    raise exception 'Escreva o assunto (pelo menos 3 letras)' using errcode = '22023';
  end if;
  if char_length(v_assunto) > 120 then
    raise exception 'Assunto longo demais (até 120 caracteres)' using errcode = '22023';
  end if;
  perform public.painel_chamado_limite(v_email);

  -- número sequencial por obra, sem corrida entre dois envios ao mesmo tempo
  perform pg_advisory_xact_lock(hashtextextended('obra_chamados:' || p_obra_id::text, 0));
  insert into public.obra_chamados (obra_id, numero, tipo, assunto, aberto_por_email, aberto_por_nome)
  values (p_obra_id,
          coalesce((select max(numero) from public.obra_chamados where obra_id = p_obra_id), 0) + 1,
          p_tipo, v_assunto, v_email, v_acesso.nome)
  returning * into v_c;

  insert into public.obra_chamado_mensagens (chamado_id, autor, autor_nome, autor_email, texto)
  values (v_c.id, 'cliente', v_acesso.nome, v_email, v_texto);

  return jsonb_build_object(
    'id', v_c.id,
    'numero', v_c.numero,
    'tipo', v_c.tipo,
    'assunto', v_c.assunto,
    'por', v_acesso.nome,
    'obra', (select o.name from public.obras o where o.id = p_obra_id)
  );
end;
$$;
revoke all on function public.painel_chamado_abrir(uuid, text, text, text) from public, anon;
grant execute on function public.painel_chamado_abrir(uuid, text, text, text) to authenticated;

-- 5. O cliente responde (e reabre, se preciso) -------------------------------------------------
create or replace function public.painel_chamado_responder(p_chamado_id uuid, p_texto text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_c      public.obra_chamados;
  v_acesso public.obra_acessos;
  v_email  text := public.painel_email_atual();
  v_texto  text;
  v_antes  text;
begin
  select * into v_c from public.obra_chamados where id = p_chamado_id for update;
  if not found then
    raise exception 'Chamado não encontrado' using errcode = 'P0002';
  end if;
  v_acesso := public.painel_chamado_acesso(v_c.obra_id);
  if v_acesso.id is null then
    raise exception 'A equipe responde os chamados pelo sistema, na aba Chamados da obra' using errcode = '22023';
  end if;
  v_texto := public.painel_chamado_texto(p_texto);
  perform public.painel_chamado_limite(v_email);
  v_antes := v_c.status;

  insert into public.obra_chamado_mensagens (chamado_id, autor, autor_nome, autor_email, texto)
  values (v_c.id, 'cliente', v_acesso.nome, v_email, v_texto);

  update public.obra_chamados
     set status = 'aberto', atualizado_em = now(), resolvido_em = null
   where id = v_c.id;

  return jsonb_build_object(
    'id', v_c.id,
    'obra_id', v_c.obra_id,
    'numero', v_c.numero,
    'assunto', v_c.assunto,
    'reaberto', v_antes = 'resolvido',
    'por', v_acesso.nome,
    'obra', (select o.name from public.obras o where o.id = v_c.obra_id)
  );
end;
$$;
revoke all on function public.painel_chamado_responder(uuid, text) from public, anon;
grant execute on function public.painel_chamado_responder(uuid, text) to authenticated;

-- 6. A equipe responde e/ou muda a situação --------------------------------------------------
-- p_texto vazio: só muda a situação. p_status null: com texto vira "respondido";
-- sem texto, mantém. Devolve quem avisar (quem abriu, se ainda tem acesso e não
-- desligou os avisos).
create or replace function public.chamado_equipe_responder(p_chamado_id uuid, p_texto text default null, p_status text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_c      public.obra_chamados;
  v_texto  text := nullif(btrim(coalesce(p_texto, '')), '');
  v_status text;
  v_avisar jsonb;
begin
  if not public.is_staff() then
    raise exception 'Só a equipe' using errcode = '42501';
  end if;
  select * into v_c from public.obra_chamados where id = p_chamado_id for update;
  if not found then
    raise exception 'Chamado não encontrado' using errcode = 'P0002';
  end if;
  if p_status is not null and p_status not in ('aberto', 'respondido', 'resolvido') then
    raise exception 'Situação inválida' using errcode = '22023';
  end if;
  if v_texto is null and p_status is null then
    raise exception 'Escreva a resposta ou escolha a situação' using errcode = '22023';
  end if;

  if v_texto is not null then
    v_texto := public.painel_chamado_texto(v_texto);
    insert into public.obra_chamado_mensagens (chamado_id, autor, autor_nome, autor_email, texto)
    values (v_c.id, 'equipe', 'Equipe Tyron', public.painel_email_atual(), v_texto);
  end if;

  v_status := coalesce(p_status, case when v_texto is not null then 'respondido' else v_c.status end);
  update public.obra_chamados
     set status = v_status,
         atualizado_em = case when v_texto is not null then now() else atualizado_em end,
         resolvido_em = case when v_status = 'resolvido' then coalesce(resolvido_em, now()) else null end
   where id = v_c.id;

  -- Quem abriu, se ainda acompanha a obra e não desligou os avisos (coluna da 0055).
  select jsonb_build_object('email', a.email, 'nome', a.nome) into v_avisar
    from public.obra_acessos a
    join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
   where a.obra_id = v_c.obra_id and a.email = v_c.aberto_por_email and a.ativo
     and coalesce((to_jsonb(a) ->> 'avisos_email')::boolean, true);

  return jsonb_build_object(
    'id', v_c.id,
    'obra_id', v_c.obra_id,
    'numero', v_c.numero,
    'assunto', v_c.assunto,
    'status', v_status,
    'respondeu', v_texto is not null,
    'obra', (select o.name from public.obras o where o.id = v_c.obra_id),
    'avisar', v_avisar
  );
end;
$$;
revoke all on function public.chamado_equipe_responder(uuid, text, text) from public, anon;
grant execute on function public.chamado_equipe_responder(uuid, text, text) to authenticated;

commit;
