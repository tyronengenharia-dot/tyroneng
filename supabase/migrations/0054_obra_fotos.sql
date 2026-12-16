-- 0054 — Obra Aberta: fotos do diário enviadas pelo sistema (item 5.01)
--
-- Antes: o diário só aceitava foto por link colado. Agora a equipe envia a foto
-- pelo sistema. O navegador reduz o tamanho (até 2048 px) e regrava a imagem,
-- o que apaga os dados de localização (GPS), e gera também uma prévia de 640 px.
--
--   * Bucket PRIVADO `obra-fotos` (casa do cliente não fica em URL pública).
--     Caminho: <obra_id>/<diario_id>/<id>.jpg e <id>-p.jpg (prévia).
--   * Equipe: envia, lê e apaga. Cliente: só LÊ, e só fotos de diário liberado
--     de obra com o painel ligado em que o e-mail dele tem acesso ativo.
--   * As fotos são servidas por /api/obra-foto/<caminho>, que gera uma URL
--     assinada com a sessão de quem pede (a policy decide).
--   * painel_obra passa a devolver essas fotos (url + prévia).
--   * obra_fotos_uso(obra): espaço usado e fotos soltas (sem diário), para a
--     limpeza na aba Obra Aberta (decisão de 14/12: guardar só o pedido, com
--     espaço visível e limpeza).
--
-- Idempotente. Se o SQL Editor responder "must be owner of table objects", crie
-- as duas policies pela tela Storage > Policies com as mesmas regras.
-- Reverter: 0054_obra_fotos.down.sql (não apaga os arquivos do bucket).

begin;

-- 1. Bucket privado: só JPEG (o navegador já converte), até 5 MB por arquivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('obra-fotos', 'obra-fotos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 2. Quem pode ver uma foto (caminho <obra_id>/<diario_id>/<arquivo>).
create or replace function public.obra_foto_visivel(p_nome text)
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
          join public.diarios_obra d on d.obra_id = a.obra_id and d.visivel_cliente
         where a.ativo
           and a.email = public.painel_email_atual()
           and a.obra_id::text = split_part(p_nome, '/', 1)
           and d.id::text = split_part(p_nome, '/', 2)
      );
$$;
revoke all on function public.obra_foto_visivel(text) from public, anon;
grant execute on function public.obra_foto_visivel(text) to authenticated;

-- 3. Policies do bucket
drop policy if exists obra_fotos_equipe on storage.objects;
create policy obra_fotos_equipe on storage.objects for all to authenticated
  using (bucket_id = 'obra-fotos' and (select public.is_staff()))
  with check (bucket_id = 'obra-fotos' and (select public.is_staff()));

drop policy if exists obra_fotos_cliente_le on storage.objects;
create policy obra_fotos_cliente_le on storage.objects for select to authenticated
  using (bucket_id = 'obra-fotos' and public.obra_foto_visivel(name));

-- 4. Espaço usado pelas fotos de uma obra e fotos soltas (arquivo sem diário que
--    o cite: diário apagado, foto removida, envio cancelado). Ignora a última
--    hora, para não pegar envio em andamento. Só equipe.
create or replace function public.obra_fotos_uso(p_obra_id uuid)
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

  select coalesce(array_agg(c), '{}') into v_usados
    from (
      select ft->>'path' c
        from public.diarios_obra d,
             jsonb_array_elements(case when jsonb_typeof(to_jsonb(d.fotos)) = 'array' then to_jsonb(d.fotos) else '[]'::jsonb end) ft
       where d.obra_id = p_obra_id and ft->>'path' is not null
      union all
      select ft->>'previa'
        from public.diarios_obra d,
             jsonb_array_elements(case when jsonb_typeof(to_jsonb(d.fotos)) = 'array' then to_jsonb(d.fotos) else '[]'::jsonb end) ft
       where d.obra_id = p_obra_id and ft->>'previa' is not null
    ) s;

  return (
    with arq as (
      select o.name, coalesce((o.metadata->>'size')::bigint, 0) bytes, o.created_at
        from storage.objects o
       where o.bucket_id = 'obra-fotos' and split_part(o.name, '/', 1) = p_obra_id::text
    ), soltas as (
      select * from arq where not (arq.name = any(v_usados)) and arq.created_at < now() - interval '1 hour'
    )
    select jsonb_build_object(
      'bytes',        (select coalesce(sum(bytes), 0) from arq),
      'arquivos',     (select count(*) from arq),
      'total_bucket', (select coalesce(sum(coalesce((o.metadata->>'size')::bigint, 0)), 0) from storage.objects o where o.bucket_id = 'obra-fotos'),
      'total_projeto',(select coalesce(sum(coalesce((o.metadata->>'size')::bigint, 0)), 0) from storage.objects o),
      'soltas',       coalesce((select jsonb_agg(name order by name) from soltas), '[]'::jsonb),
      'soltas_bytes', (select coalesce(sum(bytes), 0) from soltas)
    )
  );
end;
$$;
revoke all on function public.obra_fotos_uso(uuid) from public, anon;
grant execute on function public.obra_fotos_uso(uuid) to authenticated, service_role;

-- 5. painel_obra com as fotos do bucket
-- Tudo o que o cliente vê de uma obra. Tabelas feitas à mão (obras, etapas,
-- diarios_obra, documentos_obras) são lidas por to_jsonb + lista branca, para não
-- quebrar se uma coluna mudar e nunca levar um campo novo por engano.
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

commit;
