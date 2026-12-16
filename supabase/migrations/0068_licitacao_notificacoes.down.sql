-- Reverte 0068: remove a central de notificações (as notificações recebidas se perdem).
begin;
drop function if exists public.licitacao_notificar(uuid[], text, text, text, text, text, uuid, text);
drop table if exists public.licitacao_notificacoes;
commit;
