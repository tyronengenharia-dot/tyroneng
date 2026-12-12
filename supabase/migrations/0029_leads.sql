-- 0029 — Pedidos de orçamento do site (brief 6.7, item 2.04 do PLANO.obra-aberta.md)
--
-- Quem está de fora (anon) NÃO lê nem grava a tabela direto. A única porta é a
-- função `registrar_lead`, que valida os campos e limita a frequência:
--   · até 3 pedidos por WhatsApp a cada 10 minutos;
--   · até 5 pedidos por origem (hash do IP) por hora;
--   · até 60 pedidos no total por hora (freio contra robô).
-- A equipe (is_staff) lê e atualiza pelo admin.
--
-- Reverter: 0029_leads.down.sql

begin;

create table public.leads (
  id               uuid primary key default gen_random_uuid(),
  criado_em        timestamptz not null default now(),

  nome             text not null check (char_length(nome) between 2 and 120),
  whatsapp         text not null check (whatsapp ~ '^[0-9]{10,13}$'),
  email            text check (email is null or (char_length(email) <= 160 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  tipo_obra        text not null check (tipo_obra in ('reforma_apartamento', 'reforma_casa', 'construcao', 'comercial', 'arquitetura')),
  local            text not null check (char_length(local) between 2 and 120),
  metragem         text check (metragem is null or char_length(metragem) <= 40),
  prazo_inicio     text not null check (prazo_inicio in ('ate_1_mes', '1_a_3_meses', 'mais_3_meses', 'pesquisando')),
  investimento     text not null check (investimento in ('ate_200k', '200k_500k', '500k_1mi', 'acima_1mi', 'nao_sei')),
  tem_projeto      text check (tem_projeto is null or tem_projeto in ('sim', 'nao', 'em_andamento')),
  mensagem         text check (mensagem is null or char_length(mensagem) <= 2000),
  consentimento_em timestamptz not null,

  origem_pagina    text check (origem_pagina is null or char_length(origem_pagina) <= 300),
  referrer         text check (referrer is null or char_length(referrer) <= 500),
  utm              jsonb,
  ip_hash          text check (ip_hash is null or char_length(ip_hash) <= 64),

  status           text not null default 'novo'
                   check (status in ('novo', 'em_contato', 'proposta', 'ganho', 'perdido', 'descartado')),
  observacoes      text
);

create index leads_criado_em_idx on public.leads (criado_em desc);
create index leads_whatsapp_idx on public.leads (whatsapp, criado_em desc);

alter table public.leads enable row level security;
revoke all on public.leads from anon;
revoke insert on public.leads from authenticated;
grant select, update, delete on public.leads to authenticated;

create policy equipe_tudo on public.leads
  for all to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

create function public.registrar_lead(
  p_nome text,
  p_whatsapp text,
  p_email text,
  p_tipo_obra text,
  p_local text,
  p_metragem text,
  p_prazo_inicio text,
  p_investimento text,
  p_tem_projeto text,
  p_mensagem text,
  p_consentimento boolean,
  p_origem_pagina text,
  p_referrer text,
  p_utm jsonb,
  p_ip_hash text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_whatsapp text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_id uuid;
begin
  if p_consentimento is not true then
    raise exception 'consentimento obrigatório' using errcode = '22023';
  end if;

  if (select count(*) from public.leads
       where whatsapp = v_whatsapp and criado_em > now() - interval '10 minutes') >= 3
  or (p_ip_hash is not null and (select count(*) from public.leads
       where ip_hash = p_ip_hash and criado_em > now() - interval '1 hour') >= 5)
  or (select count(*) from public.leads where criado_em > now() - interval '1 hour') >= 60
  then
    raise exception 'muitos pedidos, tente mais tarde' using errcode = 'P0429';
  end if;

  insert into public.leads (
    nome, whatsapp, email, tipo_obra, local, metragem, prazo_inicio, investimento,
    tem_projeto, mensagem, consentimento_em, origem_pagina, referrer, utm, ip_hash
  ) values (
    btrim(p_nome), v_whatsapp, nullif(lower(btrim(p_email)), ''), p_tipo_obra, btrim(p_local),
    nullif(btrim(p_metragem), ''), p_prazo_inicio, p_investimento, nullif(p_tem_projeto, ''),
    nullif(btrim(p_mensagem), ''), now(), left(p_origem_pagina, 300), left(p_referrer, 500),
    p_utm, p_ip_hash
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.registrar_lead(text, text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb, text) from public;
grant execute on function public.registrar_lead(text, text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb, text) to anon, authenticated;

commit;
