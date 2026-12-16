-- Reverte a 0071 (chamados do cliente). APAGA todos os chamados e mensagens.
begin;
drop function if exists public.chamado_equipe_responder(uuid, text, text);
drop function if exists public.painel_chamado_responder(uuid, text);
drop function if exists public.painel_chamado_abrir(uuid, text, text, text);
drop function if exists public.painel_chamados(uuid);
drop function if exists public.painel_chamado_limite(text);
drop function if exists public.painel_chamado_texto(text);
drop function if exists public.painel_chamado_acesso(uuid);
drop table if exists public.obra_chamado_mensagens;
drop table if exists public.obra_chamados;
commit;
