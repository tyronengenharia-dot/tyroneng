-- Reverte 0044 (2.068). Os cadastros trazidos da procura continuam em Minhas licitações, sem o vínculo.
drop function if exists public.licitacao_levar_oportunidade(text);
drop index if exists public.licitacoes_oportunidade_unica;
alter table public.licitacoes drop column if exists oportunidade_chave;
