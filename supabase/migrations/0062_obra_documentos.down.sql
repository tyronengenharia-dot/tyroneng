-- Reverte 0062_obra_documentos.sql. Não apaga o bucket nem os arquivos (apagar é
-- pela tela Storage). Documento com arquivo do bucket some do painel do cliente
-- (volta a valer só link https); a equipe continua abrindo.
begin;

drop policy if exists obra_documentos_cliente_le on storage.objects;
drop policy if exists obra_documentos_equipe on storage.objects;

-- painel_obra e painel_entrega como na 0054 e na 0056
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
  select coalesce(sum(i.quantidade * i.valor_unitario), 0) into v_ini
    from public.planilha_itens i
   where i.obra_id = p_obra_id and i.tipo = 'venda';

  select coalesce(sum(i.quantidade * i.valor_unitario), 0) into v_adit
    from public.planilha_itens i
    join public.planilhas h on h.id = i.planilha_id
   where h.obra_id = p_obra_id and h.tipo = 'aditivo' and h.status = 'fechada';

  select coalesce(sum(mi.quantidade * mi.valor_unitario) filter (where b.status in ('aprovado', 'pago')), 0),
         coalesce(sum(mi.quantidade * mi.valor_unitario) filter (where b.status = 'pago'), 0)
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
               'descricao', j->'descricao', 'data', coalesce(j->'data_upload', j->'created_at'))
             order by coalesce(j->>'data_upload', j->>'created_at') desc)
        from (select to_jsonb(d) j from public.documentos_obras d where d.obra_id = p_obra_id and d.visivel_cliente) s
       where j->>'url' ~ '^https?://'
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
                 'contratado', (select coalesce(sum(i.quantidade * i.valor_unitario), 0)
                                  from public.planilha_itens i where i.categoria_id = c.id),
                 'medido', (select coalesce(sum(mi.quantidade * mi.valor_unitario), 0)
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
                 'valor', (select coalesce(sum(i.quantidade * i.valor_unitario), 0)
                             from public.planilha_itens i where i.planilha_id = h.id))
               order by h.aditivo_numero)
          from public.planilhas h
         where h.obra_id = p_obra_id and h.tipo = 'aditivo' and h.status = 'fechada'
      ), '[]'::jsonb),
      'boletins', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'numero', b.numero, 'periodo', b.periodo, 'data', b.data_medicao,
                 'status', b.status, 'data_pagamento', to_jsonb(b)->'data_pagamento',
                 'valor', (select coalesce(sum(mi.quantidade * mi.valor_unitario), 0)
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

create or replace function public.painel_entrega(p_obra_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff   boolean := public.is_staff();
  v_email   text := public.painel_email_atual();
  v_acesso  public.obra_acessos;
  v_e       public.obra_entrega;
  v_manual  boolean;
begin
  if not v_staff then
    select a.* into v_acesso
      from public.obra_acessos a
      join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
     where a.obra_id = p_obra_id and a.ativo and a.email = v_email;
    if not found then
      raise exception 'Sem acesso a esta obra' using errcode = '42501';
    end if;
  end if;

  select * into v_e from public.obra_entrega where obra_id = p_obra_id;
  if not found or (not v_staff and v_e.status = 'preparando') then
    return null;
  end if;
  v_manual := v_e.manual_publicado_em is not null;

  return jsonb_build_object(
    'status', v_e.status,
    'vistoria_em', v_e.vistoria_em,
    'entregue_em', v_e.entregue_em,
    'mensagem', v_e.mensagem,
    'manual_publicado', v_manual,
    'termo', (select jsonb_build_object('nome', d.nome, 'url', d.url)
                from public.documentos_obras d
               where d.id = v_e.termo_documento_id and d.obra_id = p_obra_id
                 and d.visivel_cliente and d.url ~ '^https?://'),
    'manual', (select jsonb_build_object('nome', d.nome, 'url', d.url)
                 from public.documentos_obras d
                where d.id = v_e.manual_documento_id and d.obra_id = p_obra_id
                  and d.visivel_cliente and d.url ~ '^https?://'
                  and (v_manual or v_staff)),
    'recebido', case when v_e.recebido_em is null then null else jsonb_build_object(
                  'em', v_e.recebido_em, 'nome', v_e.recebido_por_nome,
                  'comentario', v_e.recebido_comentario,
                  'ressalvas', coalesce(v_e.recebido_ressalvas, '[]'::jsonb)) end,
    'pode_receber', (not v_staff and coalesce(v_acesso.pode_aprovar, false)
                     and v_e.status = 'entregue' and v_e.recebido_em is null),
    'pendencias', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'ambiente', p.ambiente, 'descricao', p.descricao,
               'prazo', p.prazo, 'resolvida_em', p.resolvida_em)
             order by (p.resolvida_em is null) desc, p.ordem, p.criado_em)
        from public.obra_vistoria_pendencias p
       where p.obra_id = p_obra_id
    ), '[]'::jsonb),
    'sistemas', case when v_manual or v_staff then coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'nome', s.nome, 'fornecedor', s.fornecedor, 'cuidados', s.cuidados,
               'garantias', s.garantias, 'manutencoes', s.manutencoes)
             order by s.ordem, s.criado_em)
        from public.obra_entrega_sistemas s
       where s.obra_id = p_obra_id
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;
revoke all on function public.painel_entrega(uuid) from public, anon;
grant execute on function public.painel_entrega(uuid) to authenticated;

drop function if exists public.obra_documentos_uso(uuid);
drop function if exists public.obra_documento_visivel(text);
drop function if exists public.painel_link_documento_ok(text, uuid);

commit;
