-- 0073 — Total = soma das linhas como aparecem (PLANO.obras.md, item OB0.10, decisão D11)
--
-- Cada linha da planilha e de cada boletim de medição vale quantidade × preço
-- arredondado a 2 casas, e o total é a soma dessas linhas. Antes o banco somava a
-- conta sem arredondar e só o total era arredondado na tela: com preços de 3 ou 4
-- casas, a soma das linhas impressas podia dar 1 centavo diferente do total. As
-- telas e os PDFs passaram a usar a mesma regra (src/lib/totaisPlanilha.ts).
--
-- Muda só a conta. Estrutura, segurança e permissões ficam iguais:
--   1. painel_obra (app do cliente): contratado, aditivos, medido, pago, totais por
--      categoria, aditivo e boletim. Cópia da 0062; só sum(q * v) vira sum(round(q * v, 2)).
--   2. painel_avisos_pendentes (e-mail de avisos ao cliente): valor de cada medição.
--      Cópia da 0055, com a mesma troca.
--   3. view movimentacoes_consolidadas (caixa): entrada de cada medição. Cópia da
--      0009, com a mesma troca. `create or replace view` troca as opções da view,
--      por isso o security_invoker da 0027 vem repetido aqui, com as permissões.
--
-- Conferido em 16/12/2026 com os dados reais: nenhum valor fechado muda. A única
-- Venda fechada (MAGARI CUCINA) dá R$ 98.117,31 nas duas contas; não há aditivo
-- fechado nem boletim aprovado ou pago.
--
-- ORDEM: depois da 0062 (e da 0009/0027, já aplicadas). Aplicar junto com o deploy
-- do código desta entrega. Idempotente.
-- Volta: 0073_total_soma_das_linhas.down.sql
-- Teste: node scripts/testes-obras/teste-0073.mjs

begin;

-- 1. painel_obra -------------------------------------------------------------------
create or replace function public.painel_obra(p_obra_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_staff   boolean := public.is_staff();
  v_email   text := public.painel_email_atual();
  v_acesso  public.obra_acessos;
  v_o       jsonb;
  v_painel  jsonb;
  v_ini     numeric;
  v_adit    numeric;
  v_medido  numeric;
  v_pago    numeric;
begin
  if not v_staff then
    select a.* into v_acesso
      from public.obra_acessos a
      join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
     where a.obra_id = p_obra_id and a.ativo and a.email = v_email;
    if not found then
      raise exception 'Sem acesso a esta obra' using errcode = '42501';
    end if;
    update public.obra_acessos set ultimo_acesso_em = now() where id = v_acesso.id;
  end if;

  select to_jsonb(o) into v_o from public.obras o where o.id = p_obra_id;
  if v_o is null then
    raise exception 'Obra não encontrada' using errcode = 'P0002';
  end if;

  select jsonb_build_object(
           'ativo', p.ativo, 'capa_url', p.capa_url, 'capa_posicao', p.capa_posicao,
           'apresentacao', p.apresentacao, 'atualizado_em', p.atualizado_em)
    into v_painel
    from public.obra_painel p where p.obra_id = p_obra_id;

  -- Contrato: Venda + aditivos fechados (mesma regra do medicaoService)
  select coalesce(sum(round(i.quantidade * i.valor_unitario, 2)), 0) into v_ini
    from public.planilha_itens i
   where i.obra_id = p_obra_id and i.tipo = 'venda';

  select coalesce(sum(round(i.quantidade * i.valor_unitario, 2)), 0) into v_adit
    from public.planilha_itens i
    join public.planilhas h on h.id = i.planilha_id
   where h.obra_id = p_obra_id and h.tipo = 'aditivo' and h.status = 'fechada';

  select coalesce(sum(round(mi.quantidade * mi.valor_unitario, 2)) filter (where b.status in ('aprovado', 'pago')), 0),
         coalesce(sum(round(mi.quantidade * mi.valor_unitario, 2)) filter (where b.status = 'pago'), 0)
    into v_medido, v_pago
    from public.medicao_boletins b
    join public.medicao_itens mi on mi.boletim_id = b.id
   where b.obra_id = p_obra_id;

  return jsonb_build_object(
    'gerado_em', now(),
    'usuario', jsonb_build_object(
      'email', v_email,
      'equipe', v_staff,
      'nome', v_acesso.nome,
      'papel', v_acesso.papel,
      'pode_aprovar', coalesce(v_acesso.pode_aprovar, false)
    ),
    'obra', jsonb_build_object(
      'id', v_o->'id',
      'nome', v_o->'name',
      'cliente', v_o->'client',
      'local', v_o->'location',
      'status', v_o->'status',
      'descricao', v_o->'description',
      'data_inicio', v_o->'start_date',
      'data_fim', v_o->'end_date',
      'contrato_numero', v_o->'contrato'->'numero',
      'contrato_objeto', v_o->'contrato'->'objeto',
      'contrato_assinatura', v_o->'contrato'->'dataAssinatura'
    ),
    'painel', v_painel,
    'responsavel', (
      select jsonb_build_object('nome', e.rt_nome, 'titulo', e.rt_titulo, 'crea', e.rt_crea)
        from public.empresa_config e limit 1
    ),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object('nome', a.nome, 'papel', a.papel) order by a.criado_em)
        from public.obra_acessos a where a.obra_id = p_obra_id and a.ativo
    ), '[]'::jsonb),
    'etapas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', j->'id', 'nome', j->'nome', 'ordem', j->'ordem',
               'data_inicio', j->'data_inicio', 'data_fim', j->'data_fim',
               'duracao_dias', j->'duracao_dias', 'percentual_fisico', j->'percentual_fisico',
               'status', j->'status')
             order by (j->>'ordem')::numeric nulls last, j->>'data_inicio')
        from (select to_jsonb(e) j from public.etapas e where e.obra_id = p_obra_id) s
    ), '[]'::jsonb),
    'diario', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', j->'id', 'data', j->'data', 'numero', j->'numero',
               'clima_manha', j->'clima_manha', 'clima_tarde', j->'clima_tarde',
               'temperatura_max', j->'temperatura_max', 'temperatura_min', j->'temperatura_min',
               'chuva_mm', j->'chuva_mm', 'total_funcionarios', j->'total_funcionarios',
               'servicos', (
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'descricao', sv->'descricao', 'percentual_executado', sv->'percentual_executado')), '[]'::jsonb)
                   from jsonb_array_elements(case when jsonb_typeof(j->'servicos') = 'array' then j->'servicos' else '[]'::jsonb end) sv
               ),
               'fotos', (
                 -- Foto enviada pelo sistema (bucket privado obra-fotos): servida por
                 -- /api/obra-foto/<caminho>, que confere a permissão a cada pedido. Só vale
                 -- caminho desta obra e deste diário. Foto antiga por link: só https.
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'url', case when ft->>'path' is not null then to_jsonb('/api/obra-foto/' || (ft->>'path')) else ft->'url' end,
                          'previa', case when ft->>'previa' is not null then to_jsonb('/api/obra-foto/' || (ft->>'previa')) end,
                          'legenda', ft->'legenda')), '[]'::jsonb)
                   from jsonb_array_elements(case when jsonb_typeof(j->'fotos') = 'array' then j->'fotos' else '[]'::jsonb end) ft
                  where (ft->>'path' like p_obra_id::text || '/' || (j->>'id') || '/%'
                         and ft->>'path' !~ '\.\.'
                         and (ft->>'previa' is null or ft->>'previa' like p_obra_id::text || '/' || (j->>'id') || '/%'))
                     or (ft->>'path' is null and ft->>'url' ~ '^https://')
               ))
             order by j->>'data' desc, (j->>'numero')::numeric desc nulls last)
        from (
          select to_jsonb(d) j
            from public.diarios_obra d
           where d.obra_id = p_obra_id and d.visivel_cliente
           order by d.data desc
           limit 180
        ) s
    ), '[]'::jsonb),
    'documentos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', j->'id', 'nome', j->'nome', 'tipo', j->'tipo', 'url', j->'url',
               'descricao', j->'descricao', 'data', coalesce(j->'data_upload', j->'created_at'),
               'tamanho_kb', j->'tamanho_kb')
             order by coalesce(j->>'data_upload', j->>'created_at') desc)
        from (select to_jsonb(d) j from public.documentos_obras d where d.obra_id = p_obra_id and d.visivel_cliente) s
       where public.painel_link_documento_ok(j->>'url', p_obra_id)
    ), '[]'::jsonb),
    'decisoes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'titulo', d.titulo, 'descricao', d.descricao, 'valor', d.valor,
               'prazo_dias', d.prazo_dias, 'responder_ate', d.responder_ate, 'status', d.status,
               'criada_em', d.criada_em, 'decidida_em', d.decidida_em,
               'decidida_por_nome', d.decidida_por_nome, 'comentario_cliente', d.comentario_cliente,
               'aditivo_numero', h.aditivo_numero)
             order by (d.status = 'pendente') desc, d.criada_em desc)
        from public.obra_decisoes d
        left join public.planilhas h on h.id = d.aditivo_planilha_id
       where d.obra_id = p_obra_id and d.status <> 'cancelada'
    ), '[]'::jsonb),
    'financeiro', jsonb_build_object(
      'venda_status', (select h.status from public.planilhas h where h.obra_id = p_obra_id and h.tipo = 'venda' limit 1),
      'contratado_inicial', v_ini,
      'aditivos', v_adit,
      'contratado', v_ini + v_adit,
      'medido', v_medido,
      'pago', v_pago,
      'categorias', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', c.id, 'nome', c.nome,
                 'contratado', (select coalesce(sum(round(i.quantidade * i.valor_unitario, 2)), 0)
                                  from public.planilha_itens i where i.categoria_id = c.id),
                 'medido', (select coalesce(sum(round(mi.quantidade * mi.valor_unitario, 2)), 0)
                              from public.medicao_itens mi
                              join public.medicao_boletins b on b.id = mi.boletim_id and b.status in ('aprovado', 'pago')
                              join public.planilha_itens i on i.id = mi.planilha_item_id
                             where i.categoria_id = c.id),
                 'itens', coalesce((
                   select jsonb_agg(jsonb_build_object(
                            'codigo', i.codigo, 'descricao', i.descricao, 'unidade', i.unidade,
                            'quantidade', i.quantidade, 'valor_unitario', i.valor_unitario,
                            'medido_qtd', (select coalesce(sum(mi.quantidade), 0)
                                             from public.medicao_itens mi
                                             join public.medicao_boletins b on b.id = mi.boletim_id and b.status in ('aprovado', 'pago')
                                            where mi.planilha_item_id = i.id))
                          order by i.ordem, i.codigo)
                     from public.planilha_itens i where i.categoria_id = c.id
                 ), '[]'::jsonb))
               order by c.ordem, c.nome)
          from public.planilha_categorias c
         where c.obra_id = p_obra_id and c.tipo = 'venda'
      ), '[]'::jsonb),
      'aditivos_lista', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'numero', h.aditivo_numero, 'fechado_em', h.fechado_em,
                 'valor', (select coalesce(sum(round(i.quantidade * i.valor_unitario, 2)), 0)
                             from public.planilha_itens i where i.planilha_id = h.id))
               order by h.aditivo_numero)
          from public.planilhas h
         where h.obra_id = p_obra_id and h.tipo = 'aditivo' and h.status = 'fechada'
      ), '[]'::jsonb),
      'boletins', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'numero', b.numero, 'periodo', b.periodo, 'data', b.data_medicao,
                 'status', b.status, 'data_pagamento', to_jsonb(b)->'data_pagamento',
                 'valor', (select coalesce(sum(round(mi.quantidade * mi.valor_unitario, 2)), 0)
                             from public.medicao_itens mi where mi.boletim_id = b.id))
               order by b.numero desc)
          from public.medicao_boletins b
         where b.obra_id = p_obra_id and b.status in ('aprovado', 'pago')
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.painel_obra(uuid) from public, anon;
grant execute on function public.painel_obra(uuid) to authenticated;

-- 2. painel_avisos_pendentes ----------------------------------------------------
create or replace function public.painel_avisos_pendentes(p_obra_id uuid default null, p_resumo boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.tyron_exigir_equipe();

  return coalesce((
    select jsonb_agg(x order by x->>'obra_nome')
      from (
        select jsonb_build_object(
          'obra_id', o.id,
          'obra_nome', o.name,
          'avisos', (select jsonb_agg(v.id) from public.obra_avisos v where v.obra_id = o.id and v.enviado_em is null),
          'destinatarios', coalesce((
            select jsonb_agg(jsonb_build_object('email', a.email, 'nome', a.nome) order by a.criado_em)
              from public.obra_acessos a
             where a.obra_id = o.id and a.ativo and a.avisos_email
               and (a.convite_enviado_em is not null or a.ultimo_acesso_em is not null)
          ), '[]'::jsonb),
          'decisoes', coalesce((
            select jsonb_agg(jsonb_build_object('titulo', d.titulo, 'valor', d.valor, 'prazo_dias', d.prazo_dias,
                                                'responder_ate', d.responder_ate) order by d.criada_em)
              from public.obra_avisos v join public.obra_decisoes d on d.id = v.ref_id
             where v.obra_id = o.id and v.enviado_em is null and v.tipo = 'decisao' and d.status = 'pendente'
          ), '[]'::jsonb),
          'diarios', coalesce((
            select jsonb_agg(jsonb_build_object(
                     'data', j->'data', 'numero', j->'numero',
                     'fotos', case when jsonb_typeof(j->'fotos') = 'array' then jsonb_array_length(j->'fotos') else 0 end,
                     'servicos', (select coalesce(jsonb_agg(sv->>'descricao'), '[]'::jsonb)
                                    from (select sv from jsonb_array_elements(case when jsonb_typeof(j->'servicos') = 'array' then j->'servicos' else '[]'::jsonb end) sv
                                           where coalesce(sv->>'descricao', '') <> '' limit 3) s3))
                   order by j->>'data')
              from public.obra_avisos v
              join lateral (select to_jsonb(dd) j from public.diarios_obra dd where dd.id = v.ref_id and dd.visivel_cliente) dj on true
             where v.obra_id = o.id and v.enviado_em is null and v.tipo = 'diario'
          ), '[]'::jsonb),
          'medicoes', coalesce((
            select jsonb_agg(jsonb_build_object(
                     'numero', b.numero, 'periodo', b.periodo, 'pago', v.tipo = 'pagamento',
                     'valor', (select coalesce(sum(round(mi.quantidade * mi.valor_unitario, 2)), 0) from public.medicao_itens mi where mi.boletim_id = b.id))
                   order by b.numero)
              from public.obra_avisos v join public.medicao_boletins b on b.id = v.ref_id
             where v.obra_id = o.id and v.enviado_em is null
               and ((v.tipo = 'pagamento' and b.status = 'pago')
                 or (v.tipo = 'medicao' and b.status in ('aprovado', 'pago')
                     and not exists (select 1 from public.obra_avisos v2 where v2.tipo = 'pagamento' and v2.ref_id = b.id and v2.enviado_em is null)))
          ), '[]'::jsonb)
        ) x
          from public.obras o
          join public.obra_painel p on p.obra_id = o.id and p.ativo
         where exists (select 1 from public.obra_avisos v where v.obra_id = o.id and v.enviado_em is null)
           and case
                 when p_obra_id is not null then o.id = p_obra_id
                 when p_resumo then true
                 else exists (select 1 from public.obra_avisos v
                               join public.obra_decisoes d on d.id = v.ref_id and d.status = 'pendente'
                              where v.obra_id = o.id and v.enviado_em is null and v.tipo = 'decisao')
               end
      ) s
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.painel_avisos_pendentes(uuid, boolean) from public, anon;
grant execute on function public.painel_avisos_pendentes(uuid, boolean) to authenticated, service_role;

-- 3. Caixa: entrada de cada medição = soma das linhas do boletim ------------------
create or replace view public.movimentacoes_consolidadas
with (security_invoker = true) as
-- 3.1 Lançamentos GERAIS (não-obra) + transferências — tabela bancos_movimentacoes.
--     É o único fluxo digitado à mão, feito na página Financeiro.
select
  'mov-' || m.id::text                     as id,
  'geral'::text                            as origem,
  m.id                                     as origem_id,
  m.data                                   as data,
  m.tipo                                   as tipo,
  m.valor                                  as valor,
  (m.status in ('pago','conciliado'))      as realizado,
  m.conta_id                               as conta_id,
  m.obra_id                                as obra_id,
  m.categoria_id                           as categoria_id,
  m.descricao                              as descricao,
  m.anexo_url                              as comprovante_url,
  m.forma_pagamento                        as forma_pagamento,
  m.beneficiario                           as beneficiario,
  m.transferencia_id                       as transferencia_id
from bancos_movimentacoes m

union all
-- 3.2 SAÍDAS de obra — parcelas do Custo Real.
select
  'crp-' || p.id::text,
  'custo_real',
  p.id,
  p.data,
  'saida',
  p.valor,
  (p.status = 'pago'),
  p.conta_id,
  p.obra_id,
  null::uuid,
  coalesce(nullif(trim(p.descricao), ''), 'Custo Real'),
  p.comprovante_url,
  null::text,
  null::text,
  null::uuid
from custo_real_pagamentos p

union all
-- 3.3 ENTRADAS de obra — Medições (rascunho ignorado; valor = Σ dos itens).
select
  'med-' || b.id::text,
  'medicao',
  b.id,
  coalesce(b.data_pagamento, b.data_medicao),
  'entrada',
  coalesce(t.total, 0),
  (b.status = 'pago'),
  b.conta_id,
  b.obra_id,
  null::uuid,
  'Medição — Boletim Nº ' || b.numero::text,
  b.comprovante_url,
  b.forma_pagamento,
  null::text,
  null::uuid
from medicao_boletins b
left join (
  select boletim_id, sum(round(quantidade * valor_unitario, 2)) as total
  from medicao_itens
  group by boletim_id
) t on t.boletim_id = b.id
where b.status <> 'rascunho'

union all
-- 3.4 SAÍDAS — pagamento de parcela de Empréstimo (dinheiro indo ao credor).
select
  'epar-' || pa.id::text,
  'emprestimo_parcela',
  pa.id,
  pa.data_pagamento,
  'saida',
  pa.valor_pago,
  true,
  pa.conta_id,
  null::uuid,
  null::uuid,
  'Empréstimo — Parcela ' || pa.numero::text,
  pa.comprovante_url,
  pa.forma_pagamento,
  null::text,
  null::uuid
from emprestimo_parcelas pa
where coalesce(pa.valor_pago, 0) > 0 and pa.data_pagamento is not null

union all
-- 3.5 ENTRADAS — desembolso de empréstimo rateado (dinheiro entrando na conta).
select
  'erat-' || r.id::text,
  'emprestimo_rateio',
  r.id,
  r.data,
  'entrada',
  r.valor,
  (r.status = 'recebido'),
  r.conta_id,
  r.obra_id,
  null::uuid,
  coalesce(nullif(trim(r.descricao), ''), 'Empréstimo (desembolso)'),
  r.comprovante_url,
  null::text,
  null::text,
  null::uuid
from emprestimo_rateios r;
revoke all on public.movimentacoes_consolidadas from anon;
grant select on public.movimentacoes_consolidadas to authenticated, service_role;

commit;
