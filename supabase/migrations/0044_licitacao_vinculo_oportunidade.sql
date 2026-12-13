-- 2.068 · Vincular uma oportunidade da procura ao cadastro de Minhas licitações uma única vez.
-- A tabela licitacoes é anterior às migrações do projeto (tipos das colunas fora do repositório);
-- por isso o cadastro é montado com jsonb_populate_record, que converte cada valor para o tipo
-- real da coluna. Tudo pode ser rodado de novo sem erro.

alter table public.licitacoes add column if not exists oportunidade_chave text
  check (oportunidade_chave is null or length(oportunidade_chave) between 1 and 300);
comment on column public.licitacoes.oportunidade_chave is
  '2.068 · Chave da oportunidade (licitacao_oportunidades.chave) que originou o cadastro. Sem chave estrangeira: a oportunidade pode ser reconsolidada sob outra chave e o cadastro interno continua.';
create unique index if not exists licitacoes_oportunidade_unica on public.licitacoes (oportunidade_chave)
  where oportunidade_chave is not null;

-- Leva a oportunidade para Minhas licitações (etapa "Em análise") ou devolve o cadastro que já existe.
-- Gestão (admin e gestor), a mesma que lê as oportunidades. Concorrência: o índice único decide.
create or replace function public.licitacao_levar_oportunidade(p_chave text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.licitacao_oportunidades;
  v_id text;
  v_registro jsonb;
  fuso constant text := 'America/Sao_Paulo';
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'gestor')) then
    raise exception 'Acesso restrito a administradores e gestores.' using errcode = '42501';
  end if;
  select l.id::text into v_id from public.licitacoes l where l.oportunidade_chave = p_chave;
  if v_id is not null then return jsonb_build_object('id', v_id, 'criada', false); end if;

  select * into o from public.licitacao_oportunidades x where x.chave = p_chave;
  if not found then raise exception 'Oportunidade não encontrada.' using errcode = 'P0002'; end if;

  -- Prazo de proposta: é o fim do recebimento, que nas fontes coincide com a abertura da sessão.
  v_registro := jsonb_build_object(
    'titulo', left(coalesce(nullif(trim(o.objeto), ''), 'Oportunidade ' || o.chave), 500),
    'orgao', coalesce(o.orgao, ''),
    'local', coalesce(nullif(o.municipio_unidade, ''), o.localidade, ''),
    'valor_estimado', coalesce(o.valor_estimado, 0),
    'data_entrega', to_char(o.encerramento_em at time zone fuso, 'YYYY-MM-DD'),
    'data_disputa', to_char(o.encerramento_em at time zone fuso, 'YYYY-MM-DD'),
    'hora_disputa', coalesce(to_char(o.encerramento_em at time zone fuso, 'HH24:MI'), ''),
    'status', 'analise',
    'modalidade', coalesce(o.dados->>'modalidade', o.modalidade, ''),
    'processo', coalesce(nullif(concat_ws(' · ', o.processo, case when o.numero_compra is not null then 'Compra ' || o.numero_compra end), ''), ''),
    'lote', '',
    'plataforma', coalesce(o.plataforma, ''),
    'responsavel', '',
    'observacoes', format('Trazida da procura de oportunidades em %s (%s). Edital: %s',
      to_char(now() at time zone fuso, 'DD/MM/YYYY'), array_to_string(o.fontes, ', '), coalesce(o.link, 'sem link')),
    'user_id', auth.uid(),
    'oportunidade_chave', o.chave);

  insert into public.licitacoes (titulo, orgao, local, valor_estimado, data_entrega, data_disputa, hora_disputa, status,
    modalidade, processo, lote, plataforma, responsavel, observacoes, user_id, oportunidade_chave)
  select r.titulo, r.orgao, r.local, r.valor_estimado, r.data_entrega, r.data_disputa, r.hora_disputa, r.status,
    r.modalidade, r.processo, r.lote, r.plataforma, r.responsavel, r.observacoes, r.user_id, r.oportunidade_chave
  from jsonb_populate_record(null::public.licitacoes, v_registro) r
  on conflict (oportunidade_chave) where oportunidade_chave is not null do nothing
  returning id::text into v_id;

  if v_id is null then   -- outra pessoa levou no mesmo instante
    select l.id::text into v_id from public.licitacoes l where l.oportunidade_chave = p_chave;
    return jsonb_build_object('id', v_id, 'criada', false);
  end if;
  return jsonb_build_object('id', v_id, 'criada', true);
end $$;
revoke all on function public.licitacao_levar_oportunidade(text) from public, anon;
grant execute on function public.licitacao_levar_oportunidade(text) to authenticated;
