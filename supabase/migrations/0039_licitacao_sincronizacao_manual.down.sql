-- Reverte 0039. O registro de sincronizações manuais é apagado.
begin;
drop function public.licitacao_fechar_sincronizacao(bigint, text, text);
drop function public.licitacao_abrir_sincronizacao(text, uuid);
drop table public.licitacao_sincronizacoes;
commit;
