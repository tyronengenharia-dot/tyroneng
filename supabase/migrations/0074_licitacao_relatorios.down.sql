-- Volta da 0074 (2.101): remove a função dos relatórios. Nenhum dado é apagado.
drop function if exists public.licitacao_relatorio(jsonb, text, text, text[]);
