-- Reverte a 0066 (briefing do cliente). Apaga as respostas de todas as obras.
drop function if exists public.painel_briefing_salvar(uuid, jsonb, boolean);
drop function if exists public.painel_briefing(uuid);
drop function if exists public.painel_briefing_acesso(uuid);
drop table if exists public.obra_briefing;
