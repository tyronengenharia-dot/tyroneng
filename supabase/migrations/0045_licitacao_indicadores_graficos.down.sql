-- Reverte 0045. Indicadores volta a usar só indicadores_licitacoes.
drop function if exists public.licitacao_indicadores_graficos(jsonb);
