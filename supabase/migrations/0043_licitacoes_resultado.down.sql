-- Reverte 0043 (2.018–2.019). Apaga os valores de proposta e contrato e a data do resultado.
drop trigger if exists data_resultado on public.licitacoes;
drop function if exists public.licitacoes_data_resultado();
alter table public.licitacoes
  drop column if exists valor_proposta,
  drop column if exists valor_contratado,
  drop column if exists resultado_em;
