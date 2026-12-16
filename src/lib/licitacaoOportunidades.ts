// 2.037 · Tela única de oportunidades: no lugar de "Oportunidades abertas" (só PNCP aberto, no navegador)
// e do "Catálogo" (todas as fontes, servidor). Mesmo filtro comum (2.006) e a mesma base
// (licitacao_oportunidades_filtradas); aqui ficam a vista (cards, tabela ou lista compacta), a ordem, as colunas e a página.
import { TERMOS_ENGENHARIA, filtroParaParams, lerFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'

export const ROTA_OPORTUNIDADES = '/admin/licitacao/monitoramento'
export const CONTEXTO_OPORTUNIDADES = 'oportunidades'

/** 2.062 · Endereço estável da página de uma oportunidade (a chave do PNCP tem "/", por isso vai na consulta). */
export const paginaOportunidade = (chave: string, aba?: 'documentos' | 'prazos' | 'historico') =>
  `${ROTA_OPORTUNIDADES}/oportunidade?${new URLSearchParams(aba ? { chave, aba } : { chave })}`

type Parametros = URLSearchParams | Record<string, string | string[] | undefined>

export const ORDENS = {
  prazo: { rotulo: 'Prazo mais próximo', coluna: 'encerramento_em', crescente: true },
  novas: { rotulo: 'Encontradas mais recentemente', coluna: 'primeira_observacao', crescente: false },
  publicacao: { rotulo: 'Publicação mais recente', coluna: 'publicada_em', crescente: false },
  valor: { rotulo: 'Maior valor estimado', coluna: 'valor_estimado', crescente: false },
  atualizada: { rotulo: 'Atualizadas mais recentemente', coluna: 'atualizada', crescente: false },
} as const
export type Ordem = keyof typeof ORDENS

/** Colunas opcionais da tabela (2.035). O objeto é sempre exibido. */
export const COLUNAS = {
  orgao: { rotulo: 'Órgão', ordem: null },
  municipio: { rotulo: 'Município da unidade', ordem: null },
  modalidade: { rotulo: 'Modalidade', ordem: null },
  valor: { rotulo: 'Valor estimado', ordem: 'valor' },
  publicacao: { rotulo: 'Publicação', ordem: 'publicacao' },
  abertura: { rotulo: 'Abertura', ordem: null },
  prazo: { rotulo: 'Prazo da proposta', ordem: 'prazo' },
  situacao: { rotulo: 'Situação', ordem: null },
  fontes: { rotulo: 'Fontes', ordem: null },
  processo: { rotulo: 'Processo / compra', ordem: null },
} as const satisfies Record<string, { rotulo: string; ordem: Ordem | null }>
export type Coluna = keyof typeof COLUNAS
export const COLUNAS_PADRAO: Coluna[] = ['orgao', 'municipio', 'valor', 'prazo', 'fontes']

/** 2.036 · Formas de ver a mesma pesquisa e quantas por página: cards (detalhe), tabela (colunas), lista (uma linha cada). */
export const VISTAS = {
  cards: { rotulo: 'Cards', porPagina: 24 },
  tabela: { rotulo: 'Tabela', porPagina: 50 },
  lista: { rotulo: 'Lista', porPagina: 100 },
} as const
export type FormaVista = keyof typeof VISTAS

export interface Vista {
  vista: FormaVista
  ordem: Ordem
  colunas: Coluna[]
  pagina: number
  /** Pedido explícito de ver tudo, sem filtro (o "Limpar filtros"). */
  todas: boolean
}

function bruto(params: Parametros, nome: string): string[] {
  const v = params instanceof URLSearchParams ? params.getAll(nome) : params[nome]
  return (Array.isArray(v) ? v : v === undefined ? [] : [v]).flatMap(t => t.split(','))
    .map(t => t.trim()).filter(Boolean)
}

/** Ordem padrão: prazo quando só abertas; senão, as atualizadas mais recentemente. */
export const ordemPadrao = (f: FiltroLicitacoes): Ordem => f.abertas ? 'prazo' : 'atualizada'

export function lerVista(params: Parametros, filtro: FiltroLicitacoes): Vista {
  const ordem = bruto(params, 'ordem')[0]
  const forma = bruto(params, 'vista')[0]
  const colunas = [...new Set(bruto(params, 'colunas'))].filter((c): c is Coluna => c in COLUNAS)
  const pagina = Number.parseInt(bruto(params, 'pagina')[0] ?? '1')
  return {
    vista: forma && Object.hasOwn(VISTAS, forma) ? forma as FormaVista : 'cards',
    ordem: ordem && ordem in ORDENS ? ordem as Ordem : ordemPadrao(filtro),
    colunas: colunas.length ? colunas : COLUNAS_PADRAO,
    pagina: Number.isFinite(pagina) ? Math.min(100000, Math.max(1, pagina)) : 1,
    todas: bruto(params, 'todas')[0] === '1',
  }
}

const mesmasColunas = (a: Coluna[], b: Coluna[]) => a.length === b.length && a.every((c, i) => c === b[i])

/** URL canônica: filtro comum + vista, sem valores padrão; sem filtro, `todas=1` (ver tudo). */
export function paramsOportunidades(filtro: FiltroLicitacoes, vista: Partial<Vista> = {}): URLSearchParams {
  const extras: Record<string, string> = {}
  if (vista.vista && vista.vista !== 'cards') extras.vista = vista.vista
  if (vista.ordem && vista.ordem !== ordemPadrao(filtro)) extras.ordem = vista.ordem
  if (vista.colunas && !mesmasColunas(vista.colunas, COLUNAS_PADRAO)) extras.colunas = vista.colunas.join(',')
  if (vista.pagina && vista.pagina > 1) extras.pagina = String(vista.pagina)
  const p = filtroParaParams(filtro, extras)
  const temFiltro = [...filtroParaParams(filtro).keys()].length > 0
  if (!temFiltro) p.set('todas', '1')
  return p
}

export function linkOportunidades(filtro: FiltroLicitacoes, vista: Partial<Vista> = {}) {
  return `${ROTA_OPORTUNIDADES}?${paramsOportunidades(filtro, vista)}`
}

/** Recorte inicial de quem nunca filtrou: prazo aberto e termos de engenharia (o mesmo do Painel). */
export const FILTRO_INICIAL: FiltroLicitacoes = { abertas: true, termos: [...TERMOS_ENGENHARIA] }

/**
 * Consulta a abrir quando a tela é aberta sem parâmetros: a última usada (preferência da conta),
 * a do monitor antigo convertida, ou o recorte inicial. Sempre revalidada pelo filtro comum.
 */
export function consultaInicial(salvas: { contexto: string; valor: unknown }[]): string {
  const atual = salvas.find(s => s.contexto === CONTEXTO_OPORTUNIDADES)?.valor as { consulta?: unknown } | undefined
  if (typeof atual?.consulta === 'string') {
    const params = new URLSearchParams(atual.consulta.slice(0, 4000))
    const filtro = lerFiltro(params)
    return paramsOportunidades(filtro, lerVista(params, filtro)).toString()
  }
  const antigo = salvas.find(s => s.contexto === 'monitor_pncp')?.valor as Record<string, unknown> | undefined
  if (antigo && typeof antigo === 'object') {
    const texto = (k: string) => typeof antigo[k] === 'string' ? (antigo[k] as string).slice(0, 2000) : ''
    const filtro = lerFiltro({ busca: texto('termos'), municipio: texto('cidade'), orgao: texto('orgao'), valorMin: texto('minimo'), abertas: '1' })
    return paramsOportunidades(filtro).toString()
  }
  return paramsOportunidades(FILTRO_INICIAL).toString()
}

/** Há parâmetro vazio (formulário enviado com campos em branco)? Então redireciona para a URL limpa. */
export function temVazio(params: Record<string, string | string[] | undefined>) {
  return Object.values(params).some(v => (Array.isArray(v) ? v : [v]).some(t => t !== undefined && t.trim() === ''))
}

const UM_DIA = 86_400_000
/** Períodos de 24 h inteiros até o prazo (0 = vence em menos de 24 h; negativo = encerrado). */
export function diasAte(prazo: string | null, agora: number): number | null {
  if (!prazo) return null
  const t = Date.parse(prazo)
  return Number.isFinite(t) ? Math.floor((t - agora) / UM_DIA) : null
}

export function rotuloPrazo(dias: number | null): { texto: string; cor: string } | null {
  if (dias === null) return null
  if (dias < 0) return { texto: 'prazo encerrado', cor: 'text-zinc-500' }
  if (dias <= 2) return { texto: dias === 0 ? 'vence em menos de 24 h' : dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`, cor: 'text-red-300' }
  if (dias <= 7) return { texto: `faltam ${dias} dias`, cor: 'text-amber-300' }
  return { texto: `faltam ${dias} dias`, cor: 'text-zinc-400' }
}

// Rótulos dos campos que as fontes gravam em cada versão (histórico).
const CAMPO_VERSAO: Record<string, string> = {
  objeto: 'Objeto', orgao: 'Órgão', valor: 'Valor estimado', publicada: 'Publicação', abertura: 'Abertura', prazo: 'Prazo da proposta',
  situacao: 'Situação', situacaoId: 'Situação', modalidade: 'Modalidade', link: 'Link', plataforma: 'Sistema da disputa',
  processo: 'Processo', numeroCompra: 'Número da compra', municipio: 'Município', informacaoComplementar: 'Informação complementar',
  amparoLegal: 'Amparo legal', modoDisputa: 'Modo de disputa', srp: 'Registro de preços', unidade: 'Unidade',
  uf: 'UF', esfera: 'Esfera', poder: 'Poder', codigoIbge: 'Código IBGE', instrumento: 'Instrumento', cnpj: 'CNPJ',
}
const IGNORAR_VERSAO = new Set(['atualizadaFonte', 'atualizada', 'coletadaEm'])

/** Entre duas versões: campos com valor alterado e campos que a fonte (ou a coleta) passou a trazer. */
export function compararVersoes(antes: Record<string, unknown>, depois: Record<string, unknown>) {
  const vazio = (v: unknown) => v === undefined || v === null || v === ''
  const chaves = [...new Set([...Object.keys(antes), ...Object.keys(depois)])].filter(k => !IGNORAR_VERSAO.has(k))
  const rotulos = (lista: string[]) => [...new Set(lista.map(k => CAMPO_VERSAO[k] ?? k))]
  return {
    mudou: rotulos(chaves.filter(k => !vazio(antes[k]) && JSON.stringify(antes[k]) !== JSON.stringify(depois[k] ?? null))),
    novos: rotulos(chaves.filter(k => vazio(antes[k]) && !vazio(depois[k]))),
  }
}

// ── 2.051 · Pesquisas salvas com nome, por pessoa (preferência `pesquisas`, tabela da 0034) ─────────
export const CONTEXTO_PESQUISAS = 'pesquisas'
export const MAX_PESQUISAS = 20
/** A preferência aceita até 16 KB; folga para o restante do objeto. */
const MAX_BYTES_PESQUISAS = 15000
export interface PesquisaSalva { nome: string; consulta: string; criada: string }

/** Consulta revalidada pelo filtro comum e sem página, como a tela gravaria. */
export function canonizarConsulta(consulta: string): string {
  const params = new URLSearchParams(consulta.slice(0, 4000))
  const filtro = lerFiltro(params)
  return paramsOportunidades(filtro, { ...lerVista(params, filtro), pagina: 1 }).toString()
}

const limparNome = (nome: string) => nome.replace(/\s+/g, ' ').trim().slice(0, 60)
const mesmoNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0

/** Lista guardada, revalidada: ignora itens malformados, repetidos ou além do limite. */
export function lerPesquisas(valor: unknown): PesquisaSalva[] {
  const lista = (valor as { lista?: unknown } | null)?.lista
  if (!Array.isArray(lista)) return []
  const r: PesquisaSalva[] = []
  for (const item of lista) {
    const p = item as Partial<PesquisaSalva>
    if (typeof p?.nome !== 'string' || typeof p.consulta !== 'string') continue
    const nome = limparNome(p.nome)
    if (!nome || r.some(x => mesmoNome(x.nome, nome))) continue
    r.push({ nome, consulta: canonizarConsulta(p.consulta), criada: typeof p.criada === 'string' ? p.criada : '' })
    if (r.length === MAX_PESQUISAS) break
  }
  return r
}

/** Guarda no topo. Mesmo nome substitui; a mesma consulta com outro nome é renomeada. */
export function guardarPesquisa(lista: PesquisaSalva[], nome: string, consulta: string, agora: Date):
  { lista: PesquisaSalva[] } | { erro: string } {
  const limpo = limparNome(nome)
  if (!limpo) return { erro: 'Dê um nome à pesquisa.' }
  const canonica = canonizarConsulta(consulta)
  const resto = lista.filter(p => !mesmoNome(p.nome, limpo) && p.consulta !== canonica)
  if (resto.length >= MAX_PESQUISAS) return { erro: `Limite de ${MAX_PESQUISAS} pesquisas salvas; apague alguma antes.` }
  const nova = [{ nome: limpo, consulta: canonica, criada: agora.toISOString() }, ...resto]
  if (new TextEncoder().encode(JSON.stringify({ lista: nova })).length > MAX_BYTES_PESQUISAS)
    return { erro: 'As pesquisas salvas chegaram ao limite de espaço; apague alguma antes.' }
  return { lista: nova }
}

export const removerPesquisa = (lista: PesquisaSalva[], nome: string) => lista.filter(p => !mesmoNome(p.nome, nome))
