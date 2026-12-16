-- 1.034 · Situação das coletas por fonte: última conclusão, duração, defasagem e estado.
-- Os crons são diários (vercel.json): uma fonte sem conclusão há mais de 26 horas está
-- atrasada. Uma execução pendente sem avanço há mais de 30 minutos parou sem registrar
-- erro (por exemplo, a função foi encerrada pela plataforma antes do tratamento).
begin;

create view public.licitacao_coletas_situacao with (security_invoker = true) as
with fontes(fonte, ordem) as (values ('PNCP', 1), ('Compras.gov.br', 2), ('TCE-RJ', 3)),
ultima as (
  select distinct on (fonte) fonte, referencia, iniciada, concluida, paginas, lidos,
    inseridos, alterados, repetidos, rejeitados, ajustes
  from public.licitacao_coletas where concluida is not null
  order by fonte, concluida desc
),
pendente as (
  select fonte, referencia, iniciada, atualizada, paginas, lidos, erro
  from public.licitacao_coletas where concluida is null
)
select f.fonte,
  case
    when p.erro is not null then 'erro'
    when p.fonte is not null and p.atualizada < now() - interval '30 minutes' then 'parada'
    when u.fonte is null then case when p.fonte is not null then 'em_andamento' else 'sem_coleta' end
    when u.concluida < now() - interval '26 hours' then 'atrasada'
    when p.fonte is not null then 'em_andamento'
    else 'em_dia'
  end as estado,
  u.concluida as ultima_conclusao,
  u.referencia as ultima_referencia,
  -- Do início da execução à conclusão; inclui a espera entre chamadas se ela foi retomada.
  extract(epoch from u.concluida - u.iniciada)::integer as duracao_segundos,
  extract(epoch from now() - u.concluida)::integer as defasagem_segundos,
  u.paginas as ultima_paginas, u.lidos as ultima_lidos, u.inseridos as ultima_inseridos,
  u.alterados as ultima_alterados, u.repetidos as ultima_repetidos, u.rejeitados as ultima_rejeitados,
  u.ajustes as ultima_ajustes,
  p.referencia as pendente_referencia, p.iniciada as pendente_desde, p.atualizada as pendente_atualizada,
  p.paginas as pendente_paginas, p.lidos as pendente_lidos, p.erro as pendente_erro,
  26 as limite_horas
from fontes f
left join ultima u using (fonte)
left join pendente p using (fonte)
order by f.ordem;

comment on view public.licitacao_coletas_situacao is
  'Uma linha por fonte. estado: em_dia, em_andamento, atrasada (sem conclusão há mais de 26 h), erro, parada (pendente sem avanço há 30 min) ou sem_coleta.';
revoke all on public.licitacao_coletas_situacao from public, anon, authenticated;
grant select on public.licitacao_coletas_situacao to authenticated, service_role;
commit;
