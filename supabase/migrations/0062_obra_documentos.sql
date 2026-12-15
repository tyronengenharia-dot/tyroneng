-- 0062 — Obra Aberta: documentos da obra enviados pelo sistema (item 5.05)
--
-- Antes: a aba Docs & Contratos só guardava um link colado (Google Drive etc.), e o
-- cliente só via documento com link https.
-- Agora a equipe também pode ENVIAR o arquivo (contrato, ART, projeto em PDF,
-- planilha, foto), que fica num bucket PRIVADO:
--
--   * Bucket `obra-documentos`: PDF, imagem, Word e Excel, até 20 MB por arquivo.
--     Caminho: <obra_id>/<documento_id>/<nome>. O documento guarda o link
--     /api/arquivo/obra-documentos/<caminho> (a rota da 1.5.03, que confere a
--     sessão e redireciona para uma URL assinada de 5 minutos).
--   * Equipe: envia, lê e apaga. Cliente: só LÊ, e só o arquivo de um documento
--     liberado (visivel_cliente) de obra com o painel ligado em que o e-mail dele
--     tem acesso ativo. Esconder o documento ou desligar o painel corta na hora.
--   * painel_obra e painel_entrega passam a aceitar esses links (além de https), e
--     painel_obra devolve o tamanho do arquivo. Link para outro bucket (ex.:
--     /api/arquivo/documentos/..., só da equipe) continua fora do painel.
--   * obra_documentos_uso(obra): espaço usado e arquivos soltos (sem documento que
--     os cite), para a limpeza na aba Docs & Contratos (decisão de 14/12: guardar
--     só o pedido, com espaço visível e limpeza).
--
-- ORDEM: depois da 0056 (redefine painel_entrega) e do deploy do código com a rota
-- /api/arquivo (1.5.03). Não depende da 0061.
-- Idempotente. Se o SQL Editor responder "must be owner of table objects", crie
-- as duas policies pela tela Storage > Policies com as mesmas regras.
-- Reverter: 0062_obra_documentos.down.sql (não apaga os arquivos do bucket).

begin;

-- 1. Bucket privado
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('obra-documentos', 'obra-documentos', false, 20971520, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 2. Link que o cliente consegue abrir: https de fora, ou arquivo DESTA obra no bucket.
create or replace function public.painel_link_documento_ok(p_url text, p_obra_id uuid)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    p_url ~ '^https?://'
    or (starts_with(p_url, '/api/arquivo/obra-documentos/' || p_obra_id::text || '/')
        and p_url !~ '/\.\.?(/|$)'),
    false);
$$;
revoke all on function public.painel_link_documento_ok(text, uuid) from public, anon;
grant execute on function public.painel_link_documento_ok(text, uuid) to authenticated, service_role;

-- 3. Quem pode ler um arquivo (caminho <obra_id>/<documento_id>/<nome>): o documento
--    tem de apontar para ESTE arquivo e estar liberado.
create or replace function public.obra_documento_visivel(p_nome text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select public.is_staff())
      or exists (
        select 1
          from public.obra_acessos a
          join public.obra_painel p on p.obra_id = a.obra_id and p.ativo
          join public.documentos_obras d on d.obra_id = a.obra_id and d.visivel_cliente
         where a.ativo
           and a.email = public.painel_email_atual()
           and a.obra_id::text = split_part(p_nome, '/', 1)
           and d.id::text = split_part(p_nome, '/', 2)
           and d.url = '/api/arquivo/obra-documentos/' || p_nome
      );
$$;
revoke all on function public.obra_documento_visivel(text) from public, anon;
grant execute on function public.obra_documento_visivel(text) to authenticated;

-- 4. Policies do bucket
drop policy if exists obra_documentos_equipe on storage.objects;
create policy obra_documentos_equipe on storage.objects for all to authenticated
  using (bucket_id = 'obra-documentos' and (select public.is_staff()))
  with check (bucket_id = 'obra-documentos' and (select public.is_staff()));

drop policy if exists obra_documentos_cliente_le on storage.objects;
create policy obra_documentos_cliente_le on storage.objects for select to authenticated
  using (bucket_id = 'obra-documentos' and public.obra_documento_visivel(name));

-- 5. Espaço usado pelos documentos de uma obra e arquivos soltos (sem documento que
--    os cite: documento apagado com falha na remoção, envio interrompido). Ignora a
--    última hora, para não pegar envio em andamento. Só equipe.
create or replace function public.obra_documentos_uso(p_obra_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_usados text[];
begin
  perform public.tyron_exigir_equipe();

  select coalesce(array_agg(substr(d.url, length('/api/arquivo/obra-documentos/') + 1)), '{}') into v_usados
    from public.documentos_obras d
   where d.obra_id = p_obra_id and starts_with(d.url, '/api/arquivo/obra-documentos/');

  return (
    with arq as (
      select o.name, coalesce((o.metadata->>'size')::bigint, 0) bytes, o.created_at
        from storage.objects o
       where o.bucket_id = 'obra-documentos' and split_part(o.name, '/', 1) = p_obra_id::text
    ), soltos as (
      select * from arq where not (arq.name = any(v_usados)) and arq.created_at < now() - interval '1 hour'
    )
    select jsonb_build_object(
      'bytes',         (select coalesce(sum(bytes), 0) from arq),
      'arquivos',      (select count(*) from arq),
      'total_projeto', (select coalesce(sum(coalesce((o.metadata->>'size')::bigint, 0)), 0) from storage.objects o),
      'soltos',        coalesce((select jsonb_agg(name order by name) from soltos), '[]'::jsonb),
      'soltos_bytes',  (select coalesce(sum(bytes), 0) from soltos)
    )
  );
end;
$$;
revoke all on function public.obra_documentos_uso(uuid) from public, anon;
grant execute on function public.obra_documentos_uso(uuid) to authenticated, service_role;

-- 6. painel_obra: documentos com arquivo do bucket, e o tamanho
--    (cópia da 0054; mudam só o filtro de link e o campo tamanho_kb)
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

-- 7. painel_entrega: termo e manual também podem ser arquivo do bucket
--    (cópia da 0056; muda só o filtro de link)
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
                 and d.visivel_cliente and public.painel_link_documento_ok(d.url, p_obra_id)),
    'manual', (select jsonb_build_object('nome', d.nome, 'url', d.url)
                 from public.documentos_obras d
                where d.id = v_e.manual_documento_id and d.obra_id = p_obra_id
                  and d.visivel_cliente and public.painel_link_documento_ok(d.url, p_obra_id)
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

commit;
