import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CalendarDays, Columns3, Download, FileSpreadsheet, LayoutGrid, List, Map as Mapa, Rows3, SlidersHorizontal } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoLeitura } from '@/components/licitacoes/AvisoLeitura'
import { falhasDaTela } from '@/lib/licitacaoLeituras'
import { AvisoColetas, COLUNAS_SITUACAO, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { SeloEvento, type EventoLicitacao } from '@/components/licitacoes/EventosLicitacao'
import { BotaoFavorito, FavoritosDoNavegador, LembrarConsulta, PesquisasSalvas } from '@/components/licitacoes/OportunidadesCliente'
import {
  ALTERACOES, ESFERAS, FONTES, NOMES_ESFERAS, OPCOES_ALTERACAO_DIAS, OPCOES_NOVAS, OPCOES_RAIO, REGIOES, SITUACOES, SITUACOES_INTERNAS, TERMOS_ENGENHARIA, descreverFiltro, filtroParaBanco, lerFiltro,
  linkComFiltro, type FiltroLicitacoes,
} from '@/lib/licitacaoFiltros'
import {
  COLUNAS, CONTEXTO_OPORTUNIDADES, CONTEXTO_PESQUISAS, FILTRO_INICIAL, lerPesquisas, ORDENS, ROTA_OPORTUNIDADES, VISTAS, consultaInicial, diasAte, lerVista,
  linkOportunidades, paginaOportunidade, paramsOportunidades, rotuloPrazo, temVazio, type Coluna, type FormaVista, type Vista,
} from '@/lib/licitacaoOportunidades'
import { linkCalendario } from '@/lib/licitacaoCalendario'
import { linkMapa } from '@/lib/licitacaoMapa'
import { linkKanban } from '@/lib/licitacaoKanban'
import { MAX_LINHAS_CSV } from '@/lib/licitacaoCsv'
import { MAX_LINHAS_PDF } from '@/lib/licitacaoPdf'
import { ExportarPdf } from '@/components/licitacoes/ExportarPdf'
import { CaixaSelecao, SelecaoOportunidades, SelecionarPagina } from '@/components/licitacoes/SelecaoOportunidades'

// 2.037 · Uma só tela de procura: tudo o que as três fontes trouxeram, com o filtro comum (2.006)
// aplicado no banco, em cards, tabela (2.035) ou lista compacta (2.036). Substitui "Oportunidades abertas" e "Catálogo".

const COLUNAS_LIDAS = 'chave,fontes,objeto,orgao,orgao_cnpj,municipio_unidade,ente_informante,modalidade,valor_estimado,' +
  'publicada_em,abertura_em,encerramento_em,link,situacao_id,situacao,plataforma,processo,numero_compra,primeira_observacao,atualizada'
// A ordem só pode usar colunas lidas acima (ORDENS).
interface Oportunidade {
  chave: string
  fontes: string[]
  objeto: string | null
  orgao: string | null
  orgao_cnpj: string | null
  municipio_unidade: string | null
  ente_informante: string | null
  modalidade: string | null
  valor_estimado: number | null
  publicada_em: string | null
  abertura_em: string | null
  encerramento_em: string | null
  link: string | null
  situacao_id: number | null
  situacao: string | null
  plataforma: string | null
  processo: string | null
  numero_compra: string | null
  primeira_observacao: string
}
interface Evidencia {
  chave: string; fonte: string; identificador: string; codigo_ibge: number; municipio: string; documento: string
  url_documento: string; trecho: string; pagina: number | null; item_documento: string | null; verificado_em: string
}
type Ultimo = Pick<EventoLicitacao, 'tipo' | 'ocorrido_em' | 'mudancas' | 'ato'>

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const diaHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
const dia = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' })
const quando = (t: string | null, f = diaHora) => t && Number.isFinite(Date.parse(t)) ? f.format(Date.parse(t)) : '—'
const valor = (v: number | null) => v === null ? 'Valor não informado' : moeda.format(Number(v))
function dominio(endereco: string) {
  try { return new URL(endereco).hostname } catch { return 'link externo' }
}

const link = 'text-blue-300 hover:underline'
const campo = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600'
const rotulo = 'space-y-1 text-xs text-zinc-400'
// Parâmetros com controle no formulário; os demais (vista, ordem, colunas) seguem como ocultos.
const NO_FORMULARIO = ['busca', 'municipio', 'orgao', 'fonte', 'modalidade', 'uf', 'valorMin', 'valorMax', 'abertas', 'favoritos', 'mes',
  'localidade', 'numero', 'plataforma', 'execucao', 'regiao', 'situacao', 'esfera', 'publicadaDe', 'publicadaAte', 'aberturaDe', 'aberturaAte',
  'prazoDe', 'prazoAte', 'novas', 'naoVistas', 'raio', 'alteracao', 'alteracaoDias', 'interno']
const caixa = 'flex items-center gap-2 text-sm text-zinc-300'

function Ocultos({ params, exceto }: { params: URLSearchParams; exceto: string[] }) {
  return <>{[...params].filter(([k]) => !exceto.includes(k) && k !== 'todas' && k !== 'pagina')
    .map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>
}

function Prazo({ item, agora }: { item: Oportunidade; agora: number }) {
  const r = rotuloPrazo(diasAte(item.encerramento_em, agora))
  return <span>
    <strong className="font-medium text-zinc-100">{quando(item.encerramento_em)}</strong>
    {r && <span className={`ml-1.5 ${r.cor}`}>· {r.texto}</span>}
  </span>
}

function Selos({ item, evento, agora }: { item: Oportunidade; evento?: Ultimo; agora: number }) {
  const nova = agora - Date.parse(item.primeira_observacao) < 2 * 86_400_000
  return <div className="flex flex-wrap items-center gap-1.5 text-xs">
    {nova && <span className="rounded border border-emerald-800 bg-emerald-950 px-2 py-0.5 font-medium text-emerald-200">Nova</span>}
    {evento && <SeloEvento evento={evento} />}
    {item.situacao_id != null && item.situacao_id !== 1 &&
      <span className="rounded bg-amber-950 px-2 py-0.5 font-medium text-amber-200">{item.situacao ?? 'Situação ' + item.situacao_id}</span>}
    {item.fontes.map(f => <span key={f} className="rounded border border-zinc-700 px-2 py-0.5 text-zinc-300">{f}</span>)}
    {item.modalidade && <span className="text-zinc-400">{item.modalidade}</span>}
  </div>
}

function Cartao({ item, evento, favorito, execucao, evidencias, agora, minhas }: {
  item: Oportunidade; evento?: Ultimo; favorito: boolean; execucao: string[]; evidencias: Evidencia[]; agora: number; minhas?: string
}) {
  return <li className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <CaixaSelecao chave={item.chave} rotulo={item.objeto ?? 'Objeto não informado'} />
        <Selos item={item} evento={evento} agora={agora} />
      </div>
      {/* key: depois de favoritar em lote (2.053), a tela recarrega e a estrela volta ao que está no banco. */}
      <BotaoFavorito key={String(favorito)} chave={item.chave} inicial={favorito} compacto />
    </div>
    {minhas && <Link href={`/admin/licitacao/minhas?id=${encodeURIComponent(minhas)}`}
      className="-mt-1 inline-flex w-fit items-center gap-1 rounded border border-[#FF5A1F]/60 px-2 py-0.5 text-xs text-[#FF8A5B] hover:bg-[#FF5A1F]/10">Em Minhas licitações →</Link>}
    <h2 className="text-sm font-medium leading-snug text-zinc-100">
      <Link href={paginaOportunidade(item.chave)} className="hover:text-white hover:underline">{item.objeto ?? 'Objeto não informado'}</Link></h2>
    <p className="text-xs text-zinc-400">
      {item.orgao ?? 'Órgão não informado'}
      {item.municipio_unidade && <> · Unidade em {item.municipio_unidade}</>}
      {item.ente_informante && <> · Ente informante (TCE-RJ): {item.ente_informante}</>}
      {(item.processo || item.numero_compra) && <> · {[item.processo && 'Processo ' + item.processo, item.numero_compra && 'Compra ' + item.numero_compra].filter(Boolean).join(' · ')}</>}
    </p>
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
      <div><dt className="text-zinc-500">Valor estimado</dt><dd className="font-medium text-emerald-300">{valor(item.valor_estimado)}</dd></div>
      <div><dt className="text-zinc-500">Publicação</dt><dd>{quando(item.publicada_em, dia)}</dd></div>
      <div><dt className="text-zinc-500">Abertura</dt><dd>{quando(item.abertura_em)}</dd></div>
      <div><dt className="text-zinc-500">Prazo da proposta</dt><dd><Prazo item={item} agora={agora} /></dd></div>
    </dl>
    <p className="text-xs text-zinc-400">Local de execução: {execucao.length ? execucao.join(', ') : 'a confirmar no edital'}</p>
    {evidencias.length > 0 && <details className="rounded-lg border border-zinc-800 p-3 text-xs">
      <summary className="cursor-pointer text-zinc-300">Comprovação do local de execução</summary>
      {evidencias.map(e => <div key={[e.fonte, e.identificador, e.codigo_ibge].join('|')} className="mt-3 space-y-1">
        <strong>{e.municipio}</strong>
        <blockquote className="border-l-2 border-zinc-600 pl-3">{e.trecho}</blockquote>
        <a className={link} href={e.url_documento + (e.pagina ? '#page=' + e.pagina : '')} target="_blank" rel="noreferrer">
          {e.documento}{e.pagina && ' · pág. ' + e.pagina}{e.item_documento && ' · ' + e.item_documento} ↗</a>
        <p className="text-zinc-500">Verificado em {quando(e.verificado_em, dia)} · {e.fonte}</p>
      </div>)}
    </details>}
    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-800 pt-3 text-xs">
      <Link href={paginaOportunidade(item.chave)} className="font-medium text-zinc-100 hover:underline">Ver detalhes →</Link>
      {item.link && <a href={item.link} target="_blank" rel="noopener noreferrer" className={link}>Edital na fonte oficial ↗</a>}
      {item.plataforma && <a href={item.plataforma} target="_blank" rel="noopener noreferrer" className={link}>
        Sistema da disputa ({dominio(item.plataforma)}) ↗</a>}
      <Link className={link} href={'/admin/licitacao/monitoramento/revisao?' + new URLSearchParams({ chave: item.chave })}>Revisar localização</Link>
    </div>
  </li>
}

function Celula({ coluna, item, agora }: { coluna: Coluna; item: Oportunidade; agora: number }) {
  switch (coluna) {
    case 'orgao': return <>{item.orgao ?? '—'}</>
    case 'municipio': return <>{item.municipio_unidade ?? item.ente_informante ?? '—'}</>
    case 'modalidade': return <>{item.modalidade ?? '—'}</>
    case 'valor': return <span className="whitespace-nowrap">{item.valor_estimado === null ? '—' : moeda.format(Number(item.valor_estimado))}</span>
    case 'publicacao': return <span className="whitespace-nowrap">{quando(item.publicada_em, dia)}</span>
    case 'abertura': return <span className="whitespace-nowrap">{quando(item.abertura_em)}</span>
    case 'prazo': return <span className="whitespace-nowrap"><Prazo item={item} agora={agora} /></span>
    case 'situacao': return <>{item.situacao ?? '—'}</>
    case 'fontes': return <>{item.fontes.join(', ')}</>
    case 'processo': return <>{[item.processo, item.numero_compra].filter(Boolean).join(' · ') || '—'}</>
  }
}

function Tabela({ itens, vista, filtro, favoritos, agora, minhas }: {
  itens: Oportunidade[]; vista: Vista; filtro: FiltroLicitacoes; favoritos: Set<string>; agora: number; minhas: Map<string, string>
}) {
  return <div className="overflow-x-auto rounded-xl border border-zinc-800">
    <table className="w-full min-w-[56rem] text-left text-xs">
      <thead className="bg-zinc-900 text-zinc-400">
        <tr>
          <th className="w-8 py-2.5 pl-3"><SelecionarPagina compacto /></th>
          <th className="w-8 px-3 py-2.5"><span className="sr-only">Favorito</span></th>
          <th className="px-3 py-2.5 font-medium">Objeto</th>
          {vista.colunas.map(c => {
            const ordem = COLUNAS[c].ordem
            return <th key={c} className="px-3 py-2.5 font-medium" aria-sort={ordem && ordem === vista.ordem ? (ORDENS[ordem].crescente ? 'ascending' : 'descending') : undefined}>
              {ordem ? <Link className={ordem === vista.ordem ? 'text-zinc-100' : 'hover:text-zinc-200'}
                href={linkOportunidades(filtro, { ...vista, ordem, pagina: 1 })} title={ORDENS[ordem].rotulo}>
                {COLUNAS[c].rotulo}{ordem === vista.ordem ? (ORDENS[ordem].crescente ? ' ↑' : ' ↓') : ''}</Link> : COLUNAS[c].rotulo}
            </th>
          })}
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-800">
        {itens.map(item => <tr key={item.chave} className="align-top hover:bg-zinc-900/60">
          <td className="py-2.5 pl-3"><CaixaSelecao chave={item.chave} rotulo={item.objeto ?? 'Objeto não informado'} /></td>
          <td className="px-3 py-2.5"><BotaoFavorito key={String(favoritos.has(item.chave))} chave={item.chave} inicial={favoritos.has(item.chave)} compacto /></td>
          <td className="max-w-md px-3 py-2.5">
            <Link href={paginaOportunidade(item.chave)} className="text-zinc-100 hover:underline">{item.objeto ?? 'Objeto não informado'}</Link>
            {minhas.has(item.chave) && <span className="ml-2 whitespace-nowrap text-[11px] text-[#FF8A5B]">em Minhas licitações</span>}
          </td>
          {vista.colunas.map(c => <td key={c} className="px-3 py-2.5 text-zinc-300"><Celula coluna={c} item={item} agora={agora} /></td>)}
        </tr>)}
      </tbody>
    </table>
  </div>
}

// 2.036 · Lista compacta: uma linha por oportunidade, para correr os olhos por muitas (100 por página) e funcionar
// no celular sem rolar para o lado. Mostra o que decide se vale abrir: objeto, órgão e município, valor e prazo.
function Lista({ itens, ultimos, favoritos, agora, minhas }: {
  itens: Oportunidade[]; ultimos: Map<string, Ultimo>; favoritos: Set<string>; agora: number; minhas: Map<string, string>
}) {
  // contain: o texto cortado com "…" não pode alargar o layout do admin no celular (ele mede o conteúdo inteiro).
  return <ul aria-label="Oportunidades" className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40 [contain:inline-size]">
    {itens.map(item => {
      const nova = agora - Date.parse(item.primeira_observacao) < 2 * 86_400_000
      const evento = ultimos.get(item.chave)
      const local = item.municipio_unidade ?? item.ente_informante
      const prazo = rotuloPrazo(diasAte(item.encerramento_em, agora))
      return <li key={item.chave} data-chave={item.chave} className="flex items-start gap-2 px-3 py-2 hover:bg-zinc-900">
        <span className="flex shrink-0 items-center pt-1"><CaixaSelecao chave={item.chave} rotulo={item.objeto ?? 'Objeto não informado'} /></span>
        <BotaoFavorito key={String(favoritos.has(item.chave))} chave={item.chave} inicial={favoritos.has(item.chave)} compacto />
        <div className="min-w-0 flex-1 sm:flex sm:items-start sm:gap-4">
          <div className="min-w-0 flex-1">
            <Link href={paginaOportunidade(item.chave)} title={item.objeto ?? undefined}
              className="line-clamp-2 text-sm leading-snug text-zinc-100 hover:underline sm:line-clamp-1">{item.objeto ?? 'Objeto não informado'}</Link>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-zinc-500">
              {nova && <span className="rounded border border-emerald-800 bg-emerald-950 px-1.5 font-medium text-emerald-200">Nova</span>}
              {evento && <span className="text-[11px] [&>span]:mr-0 [&>span]:px-1.5 [&>span]:py-0"><SeloEvento evento={evento} /></span>}
              {item.situacao_id != null && item.situacao_id !== 1 &&
                <span className="rounded bg-amber-950 px-1.5 font-medium text-amber-200">{item.situacao ?? 'Situação ' + item.situacao_id}</span>}
              {minhas.has(item.chave) && <Link href={`/admin/licitacao/minhas?id=${encodeURIComponent(minhas.get(item.chave)!)}`}
                className="text-[#FF8A5B] hover:underline">em Minhas licitações</Link>}
              <span className="min-w-0 truncate">{[item.orgao ?? 'Órgão não informado', local, item.modalidade].filter(Boolean).join(' · ')}</span>
            </p>
          </div>
          <dl className="mt-1 flex flex-wrap gap-x-4 text-xs sm:mt-0 sm:w-56 sm:shrink-0 sm:flex-col sm:items-end sm:text-right">
            <div><dt className="sr-only">Valor estimado</dt>
              <dd className={item.valor_estimado === null ? 'text-zinc-500' : 'font-medium text-emerald-300'}>
                {item.valor_estimado === null ? 'Valor não informado' : moeda.format(Number(item.valor_estimado))}</dd></div>
            <div><dt className="sr-only">Prazo da proposta</dt>
              <dd className="whitespace-nowrap">{item.encerramento_em
                ? <><span className="text-zinc-100">{quando(item.encerramento_em)}</span>
                  {prazo && <span className={`ml-1.5 sm:ml-0 sm:block ${prazo.cor}`}><span className="sm:hidden">· </span>{prazo.texto}</span>}</>
                : <span className="text-zinc-500">Sem prazo informado</span>}</dd></div>
          </dl>
        </div>
      </li>
    })}
  </ul>
}

export default async function Oportunidades({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const db = await createSupabaseServer()

  // Sem parâmetros: abre na última consulta da pessoa (ou no recorte inicial de engenharia).
  if (!Object.keys(params).length) {
    const { data } = await db.from('licitacao_preferencias').select('contexto,valor').in('contexto', [CONTEXTO_OPORTUNIDADES, 'monitor_pncp'])
    redirect(`${ROTA_OPORTUNIDADES}?${consultaInicial(data ?? [])}`)
  }
  const filtro = lerFiltro(params)
  const vista = lerVista(params, filtro)
  const canonica = paramsOportunidades(filtro, vista)
  // Formulário enviado com campos em branco: volta para a URL limpa, que é a guardada na conta.
  if (temVazio(params)) redirect(`${ROTA_OPORTUNIDADES}?${canonica}`)

  const tamanho = VISTAS[vista.vista].porPagina
  const ordem = ORDENS[vista.ordem]
  const momento = new Date()
  const agora = momento.getTime()
  const daqui7 = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(agora + 7 * 86_400_000)
  const p_filtro = filtroParaBanco(filtro)
  const [lista, vencendo, situacao, eventos, pesquisas] = await Promise.all([
    db.rpc('licitacao_oportunidades_filtradas', { p_filtro }, { count: 'exact' }).select(COLUNAS_LIDAS)
      .order(ordem.coluna, { ascending: ordem.crescente, nullsFirst: false }).order('chave')
      .range((vista.pagina - 1) * tamanho, vista.pagina * tamanho - 1),
    db.rpc('licitacao_oportunidades_filtradas', { p_filtro: filtroParaBanco({ ...filtro, abertas: true, prazoAte: daqui7 }) },
      { count: 'exact' }).select('chave').limit(1),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
    // 1.039: alteração mais recente de cada certame (30 dias), para o selo do cartão.
    db.rpc('licitacao_eventos_recentes', { p_filtro, p_dias: 30, p_limite: 500 }),
    // 2.051: pesquisas salvas de quem consulta.
    db.from('licitacao_preferencias').select('valor').eq('contexto', CONTEXTO_PESQUISAS).maybeSingle(),
  ])
  if (lista.error) console.error('Falha ao consultar as oportunidades', lista.error)
  const itens = (lista.data ?? []) as unknown as Oportunidade[]
  const chaves = itens.map(i => i.chave)
  // A comprovação do local só aparece nos cards; 2.088: lida junto com o município (antes, uma leitura a mais depois dele).
  const [favoritos, consulta, vinculos, evidenciasLidas] = chaves.length ? await Promise.all([
    db.from('licitacao_favoritos').select('chave').in('chave', chaves),
    db.from('licitacao_consulta').select('chave,municipios_execucao').in('chave', chaves),
    // 2.068; antes da 0044 a coluna não existe e nada aparece como vinculado.
    db.from('licitacoes').select('id,oportunidade_chave').in('oportunidade_chave', chaves),
    vista.vista === 'cards' ? db.from('licitacao_evidencias_execucao')
      .select('chave,fonte,identificador,codigo_ibge,municipio,documento,url_documento,trecho,pagina,item_documento,verificado_em')
      .in('chave', chaves).order('municipio').order('fonte') : { data: [] },
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }]
  const minhas = new Map(((vinculos.data ?? []) as { id: string; oportunidade_chave: string }[]).map(v => [v.oportunidade_chave, String(v.id)]))
  const execucao = new Map(((consulta.data ?? []) as { chave: string; municipios_execucao: string[] | null }[])
    .map(c => [c.chave, c.municipios_execucao ?? []]))
  // Só das que têm município de execução confirmado, como antes.
  const evidencias = { ...evidenciasLidas, data: ((evidenciasLidas.data ?? []) as { chave: string }[]).filter(e => execucao.get(e.chave)?.length) }
  const marcados = new Set(((favoritos.data ?? []) as { chave: string }[]).map(f => f.chave))
  const ultimos = new Map<string, Ultimo>()
  for (const e of (eventos.data ?? []) as EventoLicitacao[]) {
    const atual = ultimos.get(e.chave)
    if (!atual || atual.ocorrido_em < e.ocorrido_em) ultimos.set(e.chave, e)
  }

  // 2.087 · Partes da lista que não carregaram (com a lista em erro, vale o aviso principal).
  const falhas = lista.error ? [] : falhasDaTela('Oportunidades', [
    ['os prazos da semana', vencendo], ['as alterações recentes', eventos], ['as pesquisas salvas', pesquisas],
    ['as favoritas', favoritos], ['o município de execução', [consulta, evidencias]],
    ['a ligação com Minhas licitações', vinculos, true],
  ])
  const total = lista.count ?? 0
  const paginas = Math.max(1, Math.ceil(total / tamanho))
  const ativos = descreverFiltro(filtro)
  const maisFiltros = !!(filtro.modalidade || filtro.mes || filtro.localidade || filtro.ufs || filtro.numeros || filtro.execucao || filtro.plataformas
    || filtro.regioes || filtro.situacoes || filtro.esferas || filtro.novasDias || filtro.naoVistas || filtro.publicadaDe || filtro.publicadaAte
    || filtro.aberturaDe || filtro.aberturaAte || filtro.prazoDe || filtro.prazoAte || filtro.raioKm || filtro.alteracoes || filtro.alteracoesDias || filtro.interno)
  const semPagina = paramsOportunidades(filtro, { ...vista, pagina: 1 }).toString()
  const ehInicial = paramsOportunidades(filtro).toString() === paramsOportunidades(FILTRO_INICIAL).toString()
  // Atalhos e "Limpar" trocam o recorte: mantêm a vista e as colunas, e a ordem volta à padrão do recorte.
  const manter = { vista: vista.vista, colunas: vista.colunas }
  const botao = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors'
  const ativo = 'border-zinc-500 bg-zinc-800 text-zinc-100'
  const inativo = 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'

  return <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
    <LembrarConsulta consulta={semPagina} />
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Oportunidades</h1>
        <p className="mt-1 text-sm text-zinc-400">Tudo o que PNCP, Compras.gov.br e TCE-RJ trouxeram do Rio de Janeiro, com os filtros abaixo.
          {' '}<Link className={link} href={linkComFiltro('/admin/licitacao/monitoramento/dashboard', filtro)}>Indicadores {ativos.length ? 'com estes filtros' : ''} →</Link>
          {' '}<Link className={link} href={linkComFiltro('/admin/licitacao/monitoramento/relatorios', filtro)}>Relatórios →</Link></p>
      </div>
      <nav aria-label="Atalhos" className="flex flex-wrap gap-2">
        <Link className={`${botao} ${ehInicial ? ativo : inativo}`} href={linkOportunidades(FILTRO_INICIAL, manter)}>Abertas de engenharia</Link>
        <Link className={`${botao} ${filtro.favoritos && Object.keys(filtroParaBanco(filtro)).length === 1 ? ativo : inativo}`}
          href={linkOportunidades({ favoritos: true }, manter)}>Minhas favoritas</Link>
        <Link className={`${botao} ${!ativos.length ? ativo : inativo}`} href={linkOportunidades({}, manter)}>Tudo</Link>
      </nav>
    </header>

    <form action={ROTA_OPORTUNIDADES} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <Ocultos params={canonica} exceto={NO_FORMULARIO} />
      {/* Garante parâmetro mesmo com tudo em branco: sem ele a tela abriria na consulta guardada. */}
      {!canonica.has('vista') && <input type="hidden" name="vista" value="cards" />}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <label className={`${rotulo} md:col-span-2`}>Palavras no objeto (qualquer uma, separe por vírgulas)
          <input name="busca" defaultValue={filtro.termos?.join(', ')} maxLength={2000} className={campo} placeholder="Ex.: reforma, pavimentação" />
        </label>
        <label className={rotulo}>Município da unidade compradora
          <input name="municipio" defaultValue={filtro.municipios?.join(', ')} className={campo} placeholder="Separe por vírgulas" />
        </label>
        <label className={rotulo}>Órgão ou CNPJ
          <input name="orgao" defaultValue={filtro.orgaos?.join(', ')} className={campo} placeholder="Separe por vírgulas" />
        </label>
        <label className={rotulo}>Fonte
          <select name="fonte" defaultValue={filtro.fontes?.join(',') ?? ''} className={campo}>
            <option value="">Todas</option>{FONTES.map(f => <option key={f}>{f}</option>)}
            {(filtro.fontes?.length ?? 0) > 1 && <option value={filtro.fontes!.join(',')}>Em todas: {filtro.fontes!.join(' + ')}</option>}
          </select>
        </label>
        <label className={rotulo}>Valor estimado mínimo (R$)
          <input type="number" min="0" step="0.01" name="valorMin" defaultValue={filtro.valorMin} className={campo} />
        </label>
        <label className={rotulo}>Valor estimado máximo (R$)
          <input type="number" min="0" step="0.01" name="valorMax" defaultValue={filtro.valorMax} className={campo} />
        </label>
        <div className="flex flex-wrap items-end gap-4 pb-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="abertas" value="1" defaultChecked={filtro.abertas} />Só prazo aberto</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="favoritos" value="1" defaultChecked={filtro.favoritos} />Só favoritas</label>
        </div>
      </div>
      <details className="group" open={maisFiltros}>
        <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Mais filtros{maisFiltros ? ' (em uso)' : ''}</summary>
        <div className="mt-3 space-y-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className={rotulo}>Número do edital, processo ou compra
              <input name="numero" defaultValue={filtro.numeros?.join(', ')} className={campo} placeholder="Ex.: 90012/2026, SEI-330001" /></label>
            <label className={rotulo}>Município de execução confirmado
              <input name="execucao" defaultValue={filtro.execucao?.join(', ')} className={campo} placeholder="Separe por vírgulas" /></label>
            <label className={rotulo}>Plataforma de disputa (trecho do endereço)
              <input name="plataforma" defaultValue={filtro.plataformas?.join(', ')} className={campo} placeholder="Ex.: bll, licitanet, compras.gov" /></label>
            <label className={rotulo}>Novas nos últimos
              <select name="novas" defaultValue={filtro.novasDias ?? ''} className={campo}>
                <option value="">Qualquer data</option>
                {OPCOES_NOVAS.map(d => <option key={d} value={d}>{d === 1 ? '1 dia (24 horas)' : `${d} dias`}</option>)}
                {filtro.novasDias && !(OPCOES_NOVAS as readonly number[]).includes(filtro.novasDias) && <option value={filtro.novasDias}>{filtro.novasDias} dias</option>}
              </select></label>
            <label className={rotulo}>Distância da sede (linha reta até o centro do município)
              <select name="raio" defaultValue={filtro.raioKm ?? ''} className={campo}>
                <option value="">Qualquer distância</option>
                {OPCOES_RAIO.map(r => <option key={r} value={r}>Até {r} km</option>)}
                {filtro.raioKm && !(OPCOES_RAIO as readonly number[]).includes(filtro.raioKm) && <option value={filtro.raioKm}>Até {filtro.raioKm} km</option>}
              </select></label>
          </div>
          {/* 2.050: situação em Minhas licitações (ligação da 0044 e etapa do Kanban). */}
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-zinc-800 p-3">
            <legend className="px-1 text-xs text-zinc-400">Situação em Minhas licitações (vale qualquer uma das marcadas)</legend>
            {(Object.keys(SITUACOES_INTERNAS) as (keyof typeof SITUACOES_INTERNAS)[]).map(k => <label key={k} className={caixa}>
              <input type="checkbox" name="interno" value={k} defaultChecked={filtro.interno?.includes(k)} />{SITUACOES_INTERNAS[k].rotulo}</label>)}
          </fieldset>
          {/* 2.048: alteração publicada nas fontes (eventos da 0041). */}
          <fieldset className="flex flex-wrap items-end gap-x-4 gap-y-2 rounded-lg border border-zinc-800 p-3">
            <legend className="px-1 text-xs text-zinc-400">Alteração publicada no edital (marque os tipos; sem marcar, vale qualquer um)</legend>
            {(Object.keys(ALTERACOES) as (keyof typeof ALTERACOES)[]).map(k => <label key={k} className={caixa}>
              <input type="checkbox" name="alteracao" value={k} defaultChecked={filtro.alteracoes?.includes(k)} />
              {ALTERACOES[k][0].toUpperCase() + ALTERACOES[k].slice(1)}</label>)}
            <label className={`${rotulo} min-w-48`}>Publicada
              <select name="alteracaoDias" defaultValue={filtro.alteracoesDias ?? ''} className={campo}>
                <option value="">Em qualquer data</option>
                {OPCOES_ALTERACAO_DIAS.map(d => <option key={d} value={d}>{d === 1 ? 'Nas últimas 24 horas' : `Nos últimos ${d} dias`}</option>)}
                {filtro.alteracoesDias && !(OPCOES_ALTERACAO_DIAS as readonly number[]).includes(filtro.alteracoesDias) && <option value={filtro.alteracoesDias}>Nos últimos {filtro.alteracoesDias} dias</option>}
              </select></label>
          </fieldset>
          <div className="grid gap-4 md:grid-cols-3">
            <fieldset className="space-y-1.5"><legend className="mb-1 text-xs text-zinc-400">Região do IBGE (unidade ou execução)</legend>
              {Object.entries(REGIOES).map(([c, nome]) => <label key={c} className={caixa}>
                <input type="checkbox" name="regiao" value={c} defaultChecked={filtro.regioes?.includes(Number(c))} />{nome}</label>)}
            </fieldset>
            <fieldset className="space-y-1.5"><legend className="mb-1 text-xs text-zinc-400">Situação oficial (PNCP)</legend>
              {Object.entries(SITUACOES).map(([c, nome]) => <label key={c} className={caixa}>
                <input type="checkbox" name="situacao" value={c} defaultChecked={filtro.situacoes?.includes(Number(c))} />{nome}</label>)}
            </fieldset>
            <fieldset className="space-y-1.5"><legend className="mb-1 text-xs text-zinc-400">Esfera do órgão</legend>
              {ESFERAS.map(e => <label key={e} className={caixa}>
                <input type="checkbox" name="esfera" value={e} defaultChecked={filtro.esferas?.includes(e)} />{NOMES_ESFERAS[e]}</label>)}
            </fieldset>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {([['publicada', 'Publicação'], ['abertura', 'Início das propostas'], ['prazo', 'Fim do prazo de propostas']] as const).map(([k, nome]) =>
              <fieldset key={k} className="grid grid-cols-2 gap-2"><legend className="col-span-2 mb-1 text-xs text-zinc-400">{nome} (dias de Brasília)</legend>
                <label className={rotulo}>De<input type="date" name={`${k}De`} defaultValue={filtro[`${k}De`]} className={campo} /></label>
                <label className={rotulo}>Até<input type="date" name={`${k}Ate`} defaultValue={filtro[`${k}Ate`]} className={campo} /></label>
              </fieldset>)}
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className={rotulo}>Modalidade<input name="modalidade" defaultValue={filtro.modalidade} className={campo + ' uppercase'} /></label>
            <label className={rotulo}>Mês da publicação<input type="month" name="mes" defaultValue={filtro.mes} className={campo} /></label>
            <label className={rotulo}>Localidade informada pela fonte<input name="localidade" defaultValue={filtro.localidade} className={campo + ' uppercase'} /></label>
            <label className={rotulo}>UF da unidade<input name="uf" defaultValue={filtro.ufs?.join(', ')} maxLength={20} className={campo + ' uppercase'} placeholder="Ex.: RJ" /></label>
          </div>
          <label className={caixa}><input type="checkbox" name="naoVistas" value="1" defaultChecked={filtro.naoVistas} />Só as que ainda não abri</label>
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <button className="rounded-lg bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-white hover:bg-[#ff6d39]">Pesquisar</button>
        <Link href={linkOportunidades({}, manter)} className="text-sm text-zinc-400 hover:text-zinc-200">Limpar filtros</Link>
      </div>
    </form>

    <PesquisasSalvas iniciais={lerPesquisas(pesquisas.data?.valor)} consulta={semPagina} />
    <FavoritosDoNavegador />
    <AvisoColetas situacoes={(situacao.data ?? []) as unknown as SituacaoColeta[]} fontes={filtro.fontes ?? [...FONTES]} />
    <AvisoLeitura partes={falhas} />

    {lista.error ? /raioKm|alteracoes|interno/.test(lista.error.message ?? '')
      ? <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">
        Falta aplicar a migração {/interno/.test(lista.error.message ?? '') ? '0064 no banco para filtrar pela situação em Minhas licitações'
          : /alteracoes/.test(lista.error.message ?? '') ? '0063 no banco para filtrar por alteração publicada' : '0050 no banco para filtrar pela distância da sede'}.</p>
      : <p role="alert" className="rounded-lg border border-red-900 bg-red-950 p-4 text-sm text-red-200">Falha ao consultar as oportunidades.</p> : <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p role="status" className="text-sm text-zinc-200">
            <strong className="text-base">{total.toLocaleString('pt-BR')}</strong> {total === 1 ? 'oportunidade' : 'oportunidades'}
            {!!vencendo.count && <> · <Link className="text-amber-300 hover:underline"
              href={linkOportunidades({ ...filtro, abertas: true, prazoAte: daqui7 }, { ...vista, ordem: 'prazo', pagina: 1 })}>
              {vencendo.count.toLocaleString('pt-BR')} com prazo até 7 dias</Link></>}
          </p>
          {ativos.length > 0 && <p className="text-xs text-zinc-500">
            {ativos.map(a => a.startsWith('Objeto: ') && filtro.termos?.join('|') === TERMOS_ENGENHARIA.join('|') ? 'Objeto: termos de engenharia' : a).join(' · ')}
          </p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action={ROTA_OPORTUNIDADES} className="flex items-center gap-2">
            <Ocultos params={canonica} exceto={['ordem']} />
            {!canonica.has('vista') && <input type="hidden" name="vista" value="cards" />}
            <label className="text-xs text-zinc-400" htmlFor="ordem">Ordenar por</label>
            <select id="ordem" name="ordem" defaultValue={vista.ordem} className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs">
              {Object.entries(ORDENS).map(([k, o]) => <option key={k} value={k}>{o.rotulo}</option>)}
            </select>
            <button className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs hover:bg-zinc-800">Aplicar</button>
          </form>
          {(Object.keys(VISTAS) as FormaVista[]).map(f => {
            const Icone = { cards: LayoutGrid, tabela: Rows3, lista: List }[f]
            return <Link key={f} className={`${botao} ${vista.vista === f ? ativo : inativo}`} href={linkOportunidades(filtro, { ...vista, vista: f, pagina: 1 })}
              aria-current={vista.vista === f || undefined} title={`${VISTAS[f].porPagina} por página`}>
              <Icone className="h-3.5 w-3.5" /> {VISTAS[f].rotulo}</Link>
          })}
          {/* 2.038: o calendário com a mesma pesquisa. */}
          <Link className={`${botao} ${inativo}`} href={linkCalendario(filtro)}><CalendarDays className="h-3.5 w-3.5" /> Calendário</Link>
          <Link className={`${botao} ${inativo}`} href={linkMapa(filtro)}><Mapa className="h-3.5 w-3.5" /> Mapa</Link>
          <Link className={`${botao} ${inativo}`} href={linkKanban(filtro)}><Columns3 className="h-3.5 w-3.5" /> Kanban</Link>
          {/* 2.098: mesma lista, filtro e ordem, em planilha. */}
          {total > 0 && <a className={`${botao} ${inativo}`} href={`/api/licitacoes/exportar?${semPagina}`} download
            title={total > MAX_LINHAS_CSV ? `Exporta as primeiras ${MAX_LINHAS_CSV.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}, na ordem da tela` : `Exporta as ${total.toLocaleString('pt-BR')} da lista para planilha`}>
            <Download className="h-3.5 w-3.5" /> CSV{total > MAX_LINHAS_CSV ? ` (${MAX_LINHAS_CSV.toLocaleString('pt-BR')} primeiras)` : ''}</a>}
          {/* 2.099: a mesma lista em Excel, tipada, com as colunas escolhidas na tabela e uma aba com os filtros. */}
          {total > 0 && <a className={`${botao} ${inativo}`} href={`/api/licitacoes/exportar?formato=xlsx&${semPagina}`} download
            title={`Planilha do Excel com ${total > MAX_LINHAS_CSV ? `as primeiras ${MAX_LINHAS_CSV.toLocaleString('pt-BR')}` : `as ${total.toLocaleString('pt-BR')}`}, as colunas escolhidas na tabela e uma aba com os filtros`}>
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel</a>}
          {/* 2.100: relatório PDF paginado com período, filtros e fontes. */}
          {total > 0 && <ExportarPdf consulta={semPagina} className={`${botao} ${inativo}`}
            titulo={`Relatório em PDF com ${total > MAX_LINHAS_PDF ? `as primeiras ${MAX_LINHAS_PDF.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}` : `as ${total.toLocaleString('pt-BR')}`}, o período, os filtros e as fontes`} />}
        </div>
      </div>

      {vista.vista === 'tabela' && <details className="rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-xs">
        <summary className="cursor-pointer text-zinc-400 hover:text-zinc-200">Escolher colunas</summary>
        <form action={ROTA_OPORTUNIDADES} className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Ocultos params={canonica} exceto={['colunas']} />
          {(Object.keys(COLUNAS) as Coluna[]).map(c => <label key={c} className="flex items-center gap-1.5">
            <input type="checkbox" name="colunas" value={c} defaultChecked={vista.colunas.includes(c)} />{COLUNAS[c].rotulo}</label>)}
          <button className="rounded-lg border border-zinc-700 px-2.5 py-1 hover:bg-zinc-800">Aplicar</button>
        </form>
      </details>}

      {/* 2.053: seleção de várias para agir de uma vez; vale para esta pesquisa, em qualquer página e forma de ver. */}
      <SelecaoOportunidades consulta={paramsOportunidades(filtro).toString()} chavesDaPagina={chaves} total={total} filtroBanco={p_filtro}>
      {itens.length > 0 && vista.vista !== 'tabela' && <SelecionarPagina />}
      {!itens.length ? <p className="rounded-xl border border-zinc-800 p-6 text-sm text-zinc-400">
        Nenhuma oportunidade com estes filtros{vista.pagina > 1 ? ' nesta página' : ''}.</p>
        : vista.vista === 'tabela'
          ? <Tabela itens={itens} vista={vista} filtro={filtro} favoritos={marcados} agora={agora} minhas={minhas} />
          : vista.vista === 'lista'
          ? <Lista itens={itens} ultimos={ultimos} favoritos={marcados} agora={agora} minhas={minhas} />
          : <ul className="grid gap-3 lg:grid-cols-2">{itens.map(item => <Cartao key={item.chave} item={item} evento={ultimos.get(item.chave)}
            favorito={marcados.has(item.chave)} execucao={execucao.get(item.chave) ?? []} agora={agora} minhas={minhas.get(item.chave)}
            evidencias={((evidencias.data ?? []) as Evidencia[]).filter(e => e.chave === item.chave)} />)}</ul>}

      {paginas > 1 && <nav aria-label="Páginas" className="flex items-center justify-center gap-4 text-sm">
        {vista.pagina > 1 ? <Link className={link} href={linkOportunidades(filtro, { ...vista, pagina: vista.pagina - 1 })}>← Anterior</Link> : <span className="text-zinc-600">← Anterior</span>}
        <span className="text-zinc-400">Página {vista.pagina.toLocaleString('pt-BR')} de {paginas.toLocaleString('pt-BR')}</span>
        {vista.pagina < paginas ? <Link className={link} href={linkOportunidades(filtro, { ...vista, pagina: vista.pagina + 1 })}>Próxima →</Link> : <span className="text-zinc-600">Próxima →</span>}
      </nav>}
      </SelecaoOportunidades>
    </>}
  </div>
}
