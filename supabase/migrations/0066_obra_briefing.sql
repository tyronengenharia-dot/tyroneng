-- 0066 · Obra Aberta, item 5.07: briefing do cliente no painel.
--
-- Questionário padrão do primeiro atendimento (você e a obra, prioridades,
-- investimento, terreno e documentos, projetos, o que a obra vai ter, como a
-- Tyron pode ajudar). A equipe libera o briefing na obra; quem tem acesso ao
-- painel responde em /painel/obra/<id>/briefing e as respostas ficam aqui.
--
-- As perguntas moram no código (src/lib/briefing.ts); aqui só as respostas, por
-- chave da pergunta, num jsonb. O cliente lê e grava só pelas funções
-- painel_briefing e painel_briefing_salvar (security definer), como no resto do
-- painel. A equipe lê e grava a tabela direto (RLS is_staff).
--
-- Depende da 0048 (obra_acessos, obra_painel, painel_email_atual) e da 0027
-- (is_staff). Não depende de deploy nem das migrations 0055–0065.
-- Aplicar no SQL Editor. Reverter: 0066_obra_briefing.down.sql.

-- 1. Tabela ----------------------------------------------------------------------------
create table if not exists public.obra_briefing (
  obra_id               uuid primary key references public.obras(id) on delete cascade,
  versao                integer not null default 1,
  respostas             jsonb not null default '{}'::jsonb,
  liberado_em           timestamptz not null default now(),
  liberado_por          uuid default auth.uid(),
  -- primeiro envio do cliente (não muda depois)
  enviado_em            timestamptz,
  enviado_por_email     text,
  enviado_por_nome      text,
  -- última gravação (rascunho, envio ou ajuste depois do envio)
  atualizado_em         timestamptz,
  atualizado_por_email  text,
  atualizado_por_nome   text,
  constraint obra_briefing_objeto check (jsonb_typeof(respostas) = 'object'),
  constraint obra_briefing_tamanho check (pg_column_size(respostas) <= 65536),
  constraint obra_briefing_versao check (versao between 1 and 100)
);

alter table public.obra_briefing enable row level security;
revoke all on public.obra_briefing from public, anon;
grant select, insert, update, delete on public.obra_briefing to authenticated;
drop policy if exists equipe_tudo on public.obra_briefing;
create policy equipe_tudo on public.obra_briefing for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- 2. Quem pode: equipe, ou e-mail com acesso ativo e painel ligado -----------------------
-- Devolve o acesso (null para a equipe). Erro 42501 para quem não pode.
create or replace function public.painel_briefing_acesso(p_obra_id uuid)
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
revoke all on function public.painel_briefing_acesso(uuid) from public, anon, authenticated;

-- 3. Leitura -------------------------------------------------------------------------------
-- null: a equipe ainda não liberou o briefing nesta obra.
create or replace function public.painel_briefing(p_obra_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_b public.obra_briefing;
begin
  perform public.painel_briefing_acesso(p_obra_id);
  select * into v_b from public.obra_briefing where obra_id = p_obra_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'versao', v_b.versao,
    'respostas', v_b.respostas,
    'liberado_em', v_b.liberado_em,
    'enviado_em', v_b.enviado_em,
    'enviado_por_nome', v_b.enviado_por_nome,
    'atualizado_em', v_b.atualizado_em,
    'atualizado_por_nome', v_b.atualizado_por_nome
  );
end;
$$;
revoke all on function public.painel_briefing(uuid) from public, anon;
grant execute on function public.painel_briefing(uuid) to authenticated;

-- 4. Gravação (rascunho ou envio) -------------------------------------------------------------
-- O servidor do site já limpa as respostas (só perguntas e opções conhecidas);
-- aqui ficam as travas de forma e tamanho. p_enviar marca o primeiro envio;
-- gravar de novo depois do envio só atualiza "atualizado_em" (a equipe vê que
-- houve ajuste). Devolve o nome da obra para o aviso por e-mail.
create or replace function public.painel_briefing_salvar(p_obra_id uuid, p_respostas jsonb, p_enviar boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_acesso  public.obra_acessos := public.painel_briefing_acesso(p_obra_id);
  v_email   text := public.painel_email_atual();
  v_nome    text;
  v_b       public.obra_briefing;
  v_primeiro boolean;
begin
  if p_respostas is null or jsonb_typeof(p_respostas) <> 'object' then
    raise exception 'Respostas em formato inválido' using errcode = '22023';
  end if;
  if pg_column_size(p_respostas) > 65536 then
    raise exception 'Respostas longas demais' using errcode = '22023';
  end if;

  v_nome := case when v_acesso.id is null then 'Equipe Tyron' else v_acesso.nome end;

  select * into v_b from public.obra_briefing where obra_id = p_obra_id for update;
  if not found then
    raise exception 'O briefing desta obra ainda não foi liberado' using errcode = '22023';
  end if;
  v_primeiro := coalesce(p_enviar, false) and v_b.enviado_em is null;

  update public.obra_briefing
     set respostas = p_respostas,
         atualizado_em = now(),
         atualizado_por_email = v_email,
         atualizado_por_nome = v_nome,
         enviado_em = case when v_primeiro then now() else enviado_em end,
         enviado_por_email = case when v_primeiro then v_email else enviado_por_email end,
         enviado_por_nome = case when v_primeiro then v_nome else enviado_por_nome end
   where obra_id = p_obra_id
   returning * into v_b;

  return jsonb_build_object(
    'enviado_em', v_b.enviado_em,
    'atualizado_em', v_b.atualizado_em,
    'primeiro_envio', v_primeiro,
    'equipe', v_acesso.id is null,
    'por', v_nome,
    'obra', (select o.name from public.obras o where o.id = p_obra_id)
  );
end;
$$;
revoke all on function public.painel_briefing_salvar(uuid, jsonb, boolean) from public, anon;
grant execute on function public.painel_briefing_salvar(uuid, jsonb, boolean) to authenticated;
