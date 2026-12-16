-- Aceite do marco M1 da Central de Licitações, em produção. Só leitura: não altera nada.
-- Rodar no SQL Editor do Supabase depois de pelo menos uma coleta do PNCP com o código do 1.039
-- (cron das 10h UTC ou "Sincronizar agora"). Uma linha por verificação:
--   ok = true   passou;  ok = false  falhou (ver "valor" e "esperado");  ok = null  informativo.
with
pncp as (
  select * from public.licitacao_coletas where fonte = 'PNCP' and concluida is not null order by concluida desc limit 1
),
recentes as (
  select * from public.licitacao_coletas where iniciada > now() - interval '7 days'
),
eventos_pncp as (
  select * from public.licitacao_eventos where fonte = 'PNCP' and observada_em > now() - interval '14 days'
),
checks(ordem, item, verificacao, valor, esperado, ok) as (
  -- 1.056 / 1.025: executor com cursor do PNCP.
  select 1, '1.056', 'Última execução do PNCP concluída (referência, páginas, lidos, duração)',
    (select referencia || ' · ' || paginas || ' páginas · ' || lidos || ' lidos · ' ||
            round(extract(epoch from concluida - iniciada)) || ' s' from pncp),
    'concluída nas últimas 26 h, abaixo de 255 s',
    (select concluida > now() - interval '26 hours' and concluida - iniciada < interval '255 seconds' from pncp)
  union all
  select 2, '1.025', 'Tentativas do PNCP registradas nos últimos 7 dias (concluídas / com erro)',
    (select count(*) filter (where concluida is not null) || ' / ' || count(*) filter (where erro is not null)
     from recentes where fonte = 'PNCP'), 'ao menos 1 concluída',
    (select count(*) filter (where concluida is not null) > 0 from recentes where fonte = 'PNCP')
  -- 1.055: situação oficial guardada.
  union all
  select 3, '1.055', 'Oportunidades do PNCP com prazo aberto e sem situação oficial',
    (select count(*)::text from public.licitacao_oportunidades
     where 'PNCP' = any(fontes) and encerramento_em > now() and situacao_id is null), '0',
    (select count(*) = 0 from public.licitacao_oportunidades
     where 'PNCP' = any(fontes) and encerramento_em > now() and situacao_id is null)
  union all
  select 4, '1.055', 'Oportunidades abertas do PNCP por situação',
    (select string_agg(coalesce(situacao, 'sem situação') || ': ' || n, ' · ' order by n desc)
     from (select situacao, count(*) n from public.licitacao_oportunidades
           where 'PNCP' = any(fontes) and encerramento_em > now() group by situacao) s), 'informativo', null
  -- 1.026: contagens.
  union all
  select 5, '1.026', 'Execuções concluídas e medidas em que novos + alterados + repetidos ≠ lidos',
    (select count(*)::text from public.licitacao_coletas
     where concluida is not null and inseridos is not null and inseridos + alterados + repetidos <> lidos), '0',
    (select count(*) = 0 from public.licitacao_coletas
     where concluida is not null and inseridos is not null and inseridos + alterados + repetidos <> lidos)
  union all
  select 6, '1.026', 'Fontes com execução medida nos últimos 7 dias',
    (select string_agg(distinct fonte, ', ') from recentes where inseridos is not null), 'PNCP, Compras.gov.br e TCE-RJ',
    (select count(distinct fonte) = 3 from recentes where inseridos is not null)
  -- 1.027: validação.
  union all
  select 7, '1.027', 'Rejeitados / lidos nos últimos 7 dias, por fonte',
    (select string_agg(fonte || ': ' || r || ' / ' || l, ' · ' order by fonte)
     from (select fonte, sum(rejeitados) r, sum(lidos) l from recentes where rejeitados is not null group by fonte) x),
    'rejeitados bem abaixo de lidos',
    (select coalesce(bool_and(r * 10 < greatest(l, 1)), true)
     from (select fonte, sum(rejeitados) r, sum(lidos) l from recentes where rejeitados is not null group by fonte) x)
  union all
  select 8, '1.027', 'Motivos de rejeição e de campos descartados nos últimos 7 dias',
    (select coalesce(string_agg(k || ': ' || v, ' · '), 'nenhum') from (
       select key k, sum(value::text::int) v from recentes, jsonb_each(coalesce(rejeicoes, '{}') || coalesce(ajustes, '{}'))
       group by key) m), 'informativo', null
  -- 1.034: situação das coletas.
  union all
  select 9, '1.034', 'Estado de cada fonte',
    (select string_agg(fonte || ': ' || estado, ' · ') from public.licitacao_coletas_situacao), 'as três em_dia ou em_andamento',
    (select bool_and(estado in ('em_dia', 'em_andamento')) from public.licitacao_coletas_situacao)
  -- 1.038: alterações do PNCP.
  union all
  select 10, '1.038', 'Última execução do PNCP passou pela fase de alterações (ignorados fora do escopo)',
    (select coalesce(cursor->>'fase', 'sem fase') || ' · ignorados: ' || coalesce(ignorados::text, 'nulo') from pncp),
    'fase atualizacao e ignorados contados',
    (select cursor->>'fase' = 'atualizacao' and ignorados is not null from pncp)
  -- 1.039: eventos e atos.
  union all
  select 11, '1.039', 'Eventos por tipo (todos)',
    (select coalesce(string_agg(tipo || ': ' || n, ' · ' order by n desc), 'nenhum')
     from (select tipo, count(*) n from public.licitacao_eventos group by tipo) t), 'informativo', null
  union all
  select 12, '1.039', 'Eventos do PNCP (14 dias) anteriores à última coleta ainda sem ato consultado',
    (select count(*)::text from eventos_pncp e where e.ato_consultado_em is null and e.ato_tentativas < 3
       and e.observada_em < (select concluida from pncp)), '0',
    (select count(*) = 0 from eventos_pncp e where e.ato_consultado_em is null and e.ato_tentativas < 3
       and e.observada_em < (select concluida from pncp))
  union all
  select 13, '1.039', 'Eventos do PNCP (14 dias): consultados / com ato / com erro',
    (select count(*) filter (where ato_consultado_em is not null) || ' / ' || count(*) filter (where ato ? 'data')
       || ' / ' || count(*) filter (where ato_erro is not null) from eventos_pncp), 'informativo', null
  -- 2.006: filtro comum.
  union all
  select 14, '2.006', 'Catálogo pelo filtro comum = visão do catálogo',
    (select count(*) from public.licitacao_filtrar('{}'))::text || ' = ' || (select count(*) from public.licitacao_consulta)::text,
    'iguais',
    (select count(*) from public.licitacao_filtrar('{}')) = (select count(*) from public.licitacao_consulta)
  union all
  select 15, '2.006', 'Total dos indicadores = catálogo',
    (select quantidade::text from public.indicadores_licitacoes('{}') where dimensao = 'total'), 'igual à linha 14',
    (select quantidade from public.indicadores_licitacoes('{}') where dimensao = 'total') = (select count(*) from public.licitacao_consulta)
  union all
  select 16, '2.006', 'Oportunidades no monitor sem filtro (comparar com o número que a tela mostra)',
    jsonb_array_length(public.licitacao_monitor_pncp('{}')->'oportunidades')::text, 'mesmo número da tela do monitor', null
  -- 1.033 e 2.052: uso pela equipe.
  union all
  select 17, '1.033', 'Sincronizações manuais por resultado',
    (select coalesce(string_agg(coalesce(resultado, 'em andamento') || ': ' || n, ' · '), 'nenhuma')
     from (select resultado, count(*) n from public.licitacao_sincronizacoes group by resultado) s),
    'ao menos uma concluída ou já concluída hoje',
    (select count(*) filter (where resultado in ('concluída', 'já concluída hoje')) > 0 from public.licitacao_sincronizacoes)
  union all
  select 18, '2.052', 'Usuários com favoritos / com filtros salvos na conta',
    (select count(distinct usuario_id) from public.licitacao_favoritos)::text || ' / ' ||
    (select count(distinct usuario_id) from public.licitacao_preferencias)::text, 'informativo (conferir em dois navegadores)', null
)
select item, verificacao, valor, esperado, ok from checks order by ordem;
