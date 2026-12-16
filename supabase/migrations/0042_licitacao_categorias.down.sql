-- Reverte 0042 (1.044). Apaga as categorias e o histórico dos critérios.
drop function if exists public.licitacao_excluir_categoria(bigint);
drop function if exists public.licitacao_salvar_categoria(bigint, bigint, text, text, integer, boolean);
drop table if exists public.licitacao_criterios_alteracoes;
drop table if exists public.licitacao_categorias;
drop function if exists public.licitacao_registrar_criterio();
drop function if exists public.licitacao_validar_categoria();
