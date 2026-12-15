import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoLeitura } from '@/components/licitacoes/AvisoLeitura'
import { falhasDaTela } from '@/lib/licitacaoLeituras'
import { TERMOS_ENGENHARIA, descreverFiltro, filtroParaBanco, lerFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { FILTRO_INICIAL, linkOportunidades } from '@/lib/licitacaoOportunidades'
import { ehEtapa, etapaDoStatus, linkKanban, type Cartao, type CartaoOportunidade, type CartaoRegistro } from '@/lib/licitacaoKanban'
import { KanbanCliente } from '@/components/licitacoes/KanbanCliente'
import { contarPorLicitacao, hojeBrasilia } from '@/lib/licitacaoTarefas'

// 2.069, 2.070, 2.038 · Kanban: Minhas licitações nas 14 etapas e nos resultados, e as oportunidades da
// pesquisa (mesmo filtro de Oportunidades) ainda não levadas, em "Nova oportunidade" e "Favoritada".

const POR_COLUNA = 30
// A ordem das funções do PostgREST só usa colunas lidas: primeira_observacao entra por isso.
const COLUNAS_OPORTUNIDADE = 'chave,objeto,orgao,municipio_unidade,ente_informante,valor_estimado,encerramento_em,primeira_observacao'
interface LinhaOportunidade {
  chave: string; objeto: string | null; orgao: string | null; municipio_unidade: string | null; ente_informante: string | null
  valor_estimado: number | string | null; encerramento_em: string | null
}
interface LinhaRegistro {
  id: string; titulo: string; orgao: string | null; valor_estimado: number | string | null; data_entrega: string | null
  data_disputa: string | null; status: string; etapa?: string | null; etapa_desde?: string | null; responsavel: string | null
  oportunidade_chave?: string | null
}
const numero = (v: number | string | null) => (v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))

export default async function KanbanLicitacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  if (!Object.keys(params).length) redirect(linkKanban(FILTRO_INICIAL))
  const filtro = lerFiltro(params)
  const p_filtro = filtroParaBanco(filtro)
  const db = await createSupabaseServer()

  // Sem a 0051 não há etapa: o quadro mostra a etapa equivalente ao status e não deixa mover.
  let registros = await db.from('licitacoes')
    .select('id,titulo,orgao,valor_estimado,data_entrega,data_disputa,status,etapa,etapa_desde,responsavel,oportunidade_chave')
    .order('created_at', { ascending: false })
  const semEtapa = !!registros.error && /etapa/.test(registros.error.message ?? '')
  if (semEtapa) registros = await db.from('licitacoes').select('id,titulo,orgao,valor_estimado,data_entrega,data_disputa,status,responsavel')
    .order('created_at', { ascending: false }) as typeof registros
  const linhas = (registros.data ?? []) as LinhaRegistro[]
  const levadas = [...new Set(linhas.map(l => l.oportunidade_chave).filter((c): c is string => !!c))]

  const [checklist, tarefas, favoritas, novas, levadasNaPesquisa] = await Promise.all([
    db.from('licitacao_checklist').select('licitacao_id,status'),
    // 2.067 · Tarefas abertas (0054); sem a tabela, o cartão só não mostra tarefas.
    db.from('licitacao_tarefas').select('licitacao_id,vence_em').is('concluida_em', null).limit(5000),
    db.rpc('licitacao_oportunidades_filtradas', { p_filtro: { ...p_filtro, favoritos: true } }, { count: 'exact' })
      .select(COLUNAS_OPORTUNIDADE).order('encerramento_em', { ascending: true, nullsFirst: false }).order('chave').limit(200),
    db.rpc('licitacao_oportunidades_filtradas', { p_filtro }, { count: 'exact' })
      .select(COLUNAS_OPORTUNIDADE).order('primeira_observacao', { ascending: false }).order('chave').limit(POR_COLUNA + 200),
    levadas.length
      ? db.rpc('licitacao_oportunidades_filtradas', { p_filtro }, { count: 'exact', head: true }).in('chave', levadas)
      : Promise.resolve({ count: 0, error: null }),
  ])
  // 2.087 · Cada parte que não carregou é dita; o quadro mostra o resto.
  const falhas = falhasDaTela('o Kanban', [
    ['Minhas licitações', registros], ['as oportunidades da pesquisa', novas], ['as favoritas', favoritas],
    ['a contagem das já levadas', levadasNaPesquisa], ['as pendências do checklist', checklist], ['as tarefas', tarefas, true],
  ])

  const pendencias = new Map<string, number>()
  for (const c of checklist.data ?? []) if (c.status !== 'concluido') pendencias.set(c.licitacao_id, (pendencias.get(c.licitacao_id) ?? 0) + 1)
  const porLicitacao = contarPorLicitacao(tarefas.error ? [] : tarefas.data ?? [], hojeBrasilia())
  const cartoesRegistro: CartaoRegistro[] = linhas.map(l => ({
    tipo: 'registro', id: String(l.id), etapa: ehEtapa(l.etapa) ? l.etapa : etapaDoStatus(l.status), etapaDesde: l.etapa_desde ?? null,
    titulo: l.titulo, orgao: l.orgao, valor: numero(l.valor_estimado), entrega: l.data_entrega, disputa: l.data_disputa,
    responsavel: l.responsavel || null, pendencias: pendencias.get(String(l.id)) ?? 0, oportunidade: l.oportunidade_chave ?? null,
    tarefas: porLicitacao.get(String(l.id)),
  }))
  const jaLevada = new Set(levadas)
  const paraCartao = (o: LinhaOportunidade, etapa: 'nova' | 'favoritada'): CartaoOportunidade => ({
    tipo: 'oportunidade', chave: o.chave, etapa, titulo: o.objeto || o.chave, orgao: o.orgao, valor: numero(o.valor_estimado),
    prazo: o.encerramento_em, municipio: o.municipio_unidade || o.ente_informante,
  })
  const listaFavoritas = ((favoritas.data ?? []) as LinhaOportunidade[])
  const chavesFavoritas = new Set(listaFavoritas.map(o => o.chave))
  const favoritasFora = listaFavoritas.filter(o => !jaLevada.has(o.chave))
  const novasFora = ((novas.data ?? []) as LinhaOportunidade[]).filter(o => !jaLevada.has(o.chave) && !chavesFavoritas.has(o.chave))
  // Totais da pesquisa fora de Minhas licitações: todas, menos as favoritas e as já levadas (sem contar duas vezes).
  const favoritasLevadas = listaFavoritas.length - favoritasFora.length
  const totalFavoritas = Math.max(0, (favoritas.count ?? 0) - favoritasLevadas)
  const totalNovas = Math.max(0, (novas.count ?? 0) - (favoritas.count ?? 0) - ((levadasNaPesquisa.count ?? 0) - favoritasLevadas))
  const cartoes: Cartao[] = [
    ...novasFora.slice(0, POR_COLUNA).map(o => paraCartao(o, 'nova')),
    ...favoritasFora.slice(0, POR_COLUNA).map(o => paraCartao(o, 'favoritada')),
    ...cartoesRegistro,
  ]

  const ativos = descreverFiltro(filtro)
  const mesmo = (f: FiltroLicitacoes) => JSON.stringify(p_filtro) === JSON.stringify(filtroParaBanco(f))
  const engenharia: FiltroLicitacoes = { termos: [...TERMOS_ENGENHARIA] }
  const botao = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors'
  const ativo = 'border-zinc-500 bg-zinc-800 text-zinc-100'
  const inativo = 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'

  return <div className="min-w-0 space-y-4 p-4 sm:p-6">
    <header className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Kanban das licitações</h1>
        <p className="mt-1 text-sm text-zinc-400">Minhas licitações em cada etapa, do edital ao resultado. As duas primeiras colunas trazem as oportunidades
          da pesquisa que ainda não foram levadas.{' '}
          <Link className="text-blue-300 hover:underline" href={linkOportunidades(filtro)}>Ver em lista e ajustar os filtros →</Link></p>
      </div>
      <nav aria-label="Atalhos" className="flex flex-wrap gap-2">
        <Link className={`${botao} ${mesmo(FILTRO_INICIAL) ? ativo : inativo}`} href={linkKanban(FILTRO_INICIAL)}>Abertas de engenharia</Link>
        <Link className={`${botao} ${mesmo(engenharia) ? ativo : inativo}`} href={linkKanban(engenharia)}>Engenharia</Link>
        <Link className={`${botao} ${!ativos.length ? ativo : inativo}`} href={linkKanban({})}>Tudo</Link>
      </nav>
    </header>
    {ativos.length > 0 && <p className="mx-auto max-w-7xl text-xs text-zinc-500">Pesquisa: {ativos.map(a => a.startsWith('Objeto: ') && filtro.termos?.join('|') === TERMOS_ENGENHARIA.join('|')
      ? 'Objeto: termos de engenharia' : a).join(' · ')}</p>}
    {semEtapa && <p role="note" className="mx-auto max-w-7xl rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">
      Falta aplicar a migração 0051 no banco: o quadro mostra a etapa equivalente à situação de cada licitação, mas ainda não permite mover.</p>}
    <AvisoLeitura partes={falhas} className="mx-auto max-w-7xl" />
    <KanbanCliente key={JSON.stringify(p_filtro)} cartoes={cartoes} totais={{ nova: totalNovas, favoritada: totalFavoritas }}
      filtro={filtro} podeMover={!semEtapa} />
  </div>
}
