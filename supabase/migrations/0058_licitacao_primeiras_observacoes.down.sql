-- Desfaz a 0058: só remove a função de leitura (nada foi gravado).
drop function if exists public.licitacao_primeiras_observacoes(jsonb, integer);
