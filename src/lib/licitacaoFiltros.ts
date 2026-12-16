// 2.006 · Camada comum de filtros da Central de Licitações.
// O mesmo objeto é lido da URL, gravado em links e enviado ao banco, onde
// licitacao_aceita (migração 0035) aplica as regras. Catálogo, dashboard e
// monitor usam este módulo para devolver o mesmo conjunto com os mesmos filtros.
import MUNICIPIOS_RJ from './municipiosRj.json'

/** Termos padrão de engenharia: filtro inicial do monitor e recorte das oportunidades do Painel
 *  até a triagem por categoria (1.046–1.047) substituir. */
export const TERMOS_ENGENHARIA = ['obras', 'engenharia', 'reforma', 'construção', 'pavimentação', 'drenagem', 'saneamento',
  'urbanização', 'infraestrutura', 'manutenção predial', 'instalações elétricas', 'instalações hidráulicas']

export const FONTES = ['PNCP', 'Compras.gov.br', 'TCE-RJ'] as const
export const ESFERAS = ['F', 'E', 'M', 'D', 'N'] as const
export const NOMES_ESFERAS: Record<string, string> = { F: 'Federal', E: 'Estadual', M: 'Municipal', D: 'Distrital', N: 'Não se aplica' }
/** Situações oficiais do PNCP (situacaoCompraId) presentes na base. */
export const SITUACOES: Record<number, string> = { 1: 'Divulgada no PNCP', 2: 'Revogada', 3: 'Anulada', 4: 'Suspensa' }
/** Regiões geográficas intermediárias do IBGE no RJ (divisão de 2017, migração 0023). */
export const REGIOES: Record<number, string> = {
  3301: 'Rio de Janeiro', 3302: 'Volta Redonda - Barra Mansa', 3303: 'Petrópolis', 3304: 'Campos dos Goytacazes', 3305: 'Macaé - Rio das Ostras - Cabo Frio',
}

export interface FiltroLicitacoes {
  /** Qualquer um dos termos no objeto, sem diferenciar acentos e maiúsculas. */
  termos?: string[]
  /** Certames presentes em todas as fontes indicadas. */
  fontes?: string[]
  /** Localidade informada pela fonte, exata e em maiúsculas (dashboard). */
  localidade?: string
  modalidade?: string
  /** Mês de publicação, AAAA-MM. */
  mes?: string
  /** Qualquer um dos trechos no município da unidade compradora. */
  municipios?: string[]
  /** Qualquer um dos trechos no nome do órgão, ou CNPJ com 14 dígitos. */
  orgaos?: string[]
  valorMin?: number
  valorMax?: number
  /** Só com prazo de proposta ainda aberto. */
  abertas?: boolean
  situacoes?: number[]
  ufs?: string[]
  esferas?: string[]
  /** Só os favoritos de quem consulta. */
  favoritos?: boolean
  /** Datas em Brasília, AAAA-MM-DD, inclusivas. */
  publicadaDe?: string
  publicadaAte?: string
  prazoDe?: string
  prazoAte?: string
  /** Início do recebimento de propostas, AAAA-MM-DD inclusivas (migração 0046). */
  aberturaDe?: string
  aberturaAte?: string
  /** Trechos do número do edital, do processo ou da compra. */
  numeros?: string[]
  /** Trechos do endereço da plataforma de disputa. */
  plataformas?: string[]
  /** Trechos do nome do município de execução confirmado. */
  execucao?: string[]
  /** Regiões intermediárias do IBGE, pela unidade compradora ou pela execução. */
  regioes?: number[]
  /** Vistas pela primeira vez pela coleta nos últimos N dias. */
  novasDias?: number
  /** Ainda não abertas na página da oportunidade por quem consulta. */
  naoVistas?: boolean
  /** Municípios do mapa (códigos do IBGE): execução confirmada; sem ela, unidade compradora ou ente do TCE-RJ (0049). */
  locais?: number[]
  /** Até N km da sede, em linha reta até o centro do município da oportunidade (0050). */
  raioKm?: number
  /** 2.048 · Com alteração publicada de qualquer um destes tipos (eventos da 0041; migração 0063). */
  alteracoes?: TipoAlteracao[]
  /** Alteração publicada nos últimos N dias; sem `alteracoes`, de qualquer tipo. */
  alteracoesDias?: number
  /** 2.050 · Situação em Minhas licitações: fora, fase da etapa ou resultado (migração 0064). Qualquer uma. */
  interno?: SituacaoInterna[]
}

/** 2.050 · Opções da situação interna, na ordem do fluxo. A etapa de cada uma está em licitacaoKanban.ts. */
export const SITUACOES_INTERNAS = {
  fora: { rotulo: 'Ainda não levadas', frase: 'ainda não levadas para Minhas licitações' },
  entrada: { rotulo: 'Na entrada', frase: 'na entrada' },
  analise: { rotulo: 'Em análise', frase: 'em análise' },
  preparacao: { rotulo: 'Preparando proposta', frase: 'preparando proposta' },
  disputa: { rotulo: 'Em disputa', frase: 'em disputa' },
  vencida: { rotulo: 'Vencidas', frase: 'vencidas' },
  perdida: { rotulo: 'Perdidas', frase: 'perdidas' },
  descartada: { rotulo: 'Descartadas', frase: 'descartadas' },
} as const
export type SituacaoInterna = keyof typeof SITUACOES_INTERNAS

/** 2.048 · Tipos de alteração publicada (chave sem acento, como na URL e no banco). */
export const ALTERACOES = {
  retificacao: 'retificação', suspensao: 'suspensão', revogacao: 'revogação', anulacao: 'anulação', reabertura: 'reabertura',
} as const
export type TipoAlteracao = keyof typeof ALTERACOES
/** Opções de "Alteração publicada nos últimos" (dias). */
export const OPCOES_ALTERACAO_DIAS = [1, 7, 30, 90] as const

/** Opções de distância da sede (km), em Oportunidades e no Mapa. */
export const OPCOES_RAIO = [25, 50, 100, 200] as const

/** Nome do município do RJ pelo código do IBGE (malha do IBGE, scripts/gerar-malha-rj.mjs). */
export const nomeMunicipioRj = (codigo: number): string | undefined => (MUNICIPIOS_RJ as Record<string, string>)[codigo]

type Parametros = URLSearchParams | Record<string, string | string[] | undefined>

// Nome do parâmetro na URL para cada campo. Listas usam vírgulas.
const NA_URL: Record<keyof FiltroLicitacoes, string> = {
  termos: 'busca', fontes: 'fonte', localidade: 'localidade', modalidade: 'modalidade', mes: 'mes',
  municipios: 'municipio', orgaos: 'orgao', valorMin: 'valorMin', valorMax: 'valorMax', abertas: 'abertas',
  situacoes: 'situacao', ufs: 'uf', esferas: 'esfera', favoritos: 'favoritos',
  publicadaDe: 'publicadaDe', publicadaAte: 'publicadaAte', prazoDe: 'prazoDe', prazoAte: 'prazoAte',
  aberturaDe: 'aberturaDe', aberturaAte: 'aberturaAte', numeros: 'numero', plataformas: 'plataforma', execucao: 'execucao',
  regioes: 'regiao', novasDias: 'novas', naoVistas: 'naoVistas', locais: 'local', raioKm: 'raio',
  alteracoes: 'alteracao', alteracoesDias: 'alteracaoDias', interno: 'interno',
}
/** Campos em lista: na URL, vírgulas ou o parâmetro repetido (caixas de marcar do formulário). */
const LISTAS = new Set<keyof FiltroLicitacoes>(['termos', 'fontes', 'municipios', 'orgaos', 'situacoes', 'ufs', 'esferas', 'numeros', 'plataformas', 'execucao', 'regioes', 'locais', 'alteracoes', 'interno'])
/** Opções de "Novas nos últimos" (dias). */
export const OPCOES_NOVAS = [1, 3, 7, 30] as const

function valor(params: Parametros, nome: string, todos = false): string {
  const bruto = params instanceof URLSearchParams ? (todos ? params.getAll(nome) : params.get(nome)) : params[nome]
  return (Array.isArray(bruto) ? (todos ? bruto.join(',') : bruto[0]) : bruto ?? '').trim()
}

/** Separa por vírgulas, apara, remove vazios e repetidos; até 50 itens de 200 caracteres. */
export function lista(texto: string): string[] {
  return [...new Set(texto.split(',').map(t => t.trim().slice(0, 200)).filter(Boolean))].slice(0, 50)
}

function data(texto: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return undefined
  const d = new Date(texto + 'T12:00:00Z')
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== texto ? undefined : texto
}

function numero(texto: string): number | undefined {
  const n = Number(texto.replace(',', '.'))
  return texto && Number.isFinite(n) && n > 0 ? n : undefined
}

/** Lê e valida o filtro da URL. Valores inválidos são ignorados. */
export function lerFiltro(params: Parametros): FiltroLicitacoes {
  const f: FiltroLicitacoes = {}
  const v = (campo: keyof FiltroLicitacoes) => valor(params, NA_URL[campo], LISTAS.has(campo))
  const termos = lista(v('termos')); if (termos.length) f.termos = termos
  const fontes = lista(v('fontes')).filter(x => (FONTES as readonly string[]).includes(x)); if (fontes.length) f.fontes = fontes
  const localidade = v('localidade').toLocaleUpperCase('pt-BR').slice(0, 160); if (localidade) f.localidade = localidade
  const modalidade = v('modalidade').toLocaleUpperCase('pt-BR').slice(0, 160); if (modalidade) f.modalidade = modalidade
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(v('mes'))) f.mes = v('mes')
  const municipios = lista(v('municipios')); if (municipios.length) f.municipios = municipios
  const orgaos = lista(v('orgaos')); if (orgaos.length) f.orgaos = orgaos
  const valorMin = numero(v('valorMin')); if (valorMin) f.valorMin = valorMin
  const valorMax = numero(v('valorMax')); if (valorMax) f.valorMax = valorMax
  if (v('abertas') === '1') f.abertas = true
  const situacoes = lista(v('situacoes')).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 9)
  if (situacoes.length) f.situacoes = [...new Set(situacoes)]
  const ufs = lista(v('ufs')).map(u => u.toUpperCase()).filter(u => /^[A-Z]{2}$/.test(u)); if (ufs.length) f.ufs = ufs
  const esferas = lista(v('esferas')).map(e => e.toUpperCase()).filter(e => (ESFERAS as readonly string[]).includes(e))
  if (esferas.length) f.esferas = esferas
  if (v('favoritos') === '1') f.favoritos = true
  for (const campo of ['numeros', 'plataformas', 'execucao'] as const) { const l = lista(v(campo)); if (l.length) f[campo] = l }
  const regioes = lista(v('regioes')).map(Number).filter(n => n in REGIOES); if (regioes.length) f.regioes = [...new Set(regioes)]
  const novas = Number(v('novasDias')); if (Number.isInteger(novas) && novas >= 1 && novas <= 365) f.novasDias = novas
  if (v('naoVistas') === '1') f.naoVistas = true
  const locais = lista(v('locais')).filter(c => /^\d{7}$/.test(c)).map(Number).filter(n => n >= 1100000 && n <= 5399999)
  if (locais.length) f.locais = [...new Set(locais)]
  const raio = Number(v('raioKm')); if (Number.isInteger(raio) && raio >= 1 && raio <= 1000) f.raioKm = raio
  const alteracoes = lista(v('alteracoes')).filter((a): a is TipoAlteracao => Object.hasOwn(ALTERACOES, a))
  if (alteracoes.length) f.alteracoes = alteracoes
  const interno = lista(v('interno')).filter((s): s is SituacaoInterna => Object.hasOwn(SITUACOES_INTERNAS, s))
  if (interno.length) f.interno = interno
  const altDias = Number(v('alteracoesDias')); if (Number.isInteger(altDias) && altDias >= 1 && altDias <= 365) f.alteracoesDias = altDias
  for (const campo of ['publicadaDe', 'publicadaAte', 'prazoDe', 'prazoAte', 'aberturaDe', 'aberturaAte'] as const) {
    const d = data(v(campo)); if (d) f[campo] = d
  }
  return f
}

/** Parâmetros de URL em ordem estável; campos vazios são omitidos. */
export function filtroParaParams(f: FiltroLicitacoes, extras: Record<string, string> = {}): URLSearchParams {
  const p = new URLSearchParams()
  for (const campo of Object.keys(NA_URL) as (keyof FiltroLicitacoes)[]) {
    const v = f[campo]
    if (v === undefined || v === false || (Array.isArray(v) && !v.length)) continue
    p.set(NA_URL[campo], Array.isArray(v) ? v.join(',') : v === true ? '1' : String(v))
  }
  for (const [k, v] of Object.entries(extras)) if (v) p.set(k, v)
  return p
}

/** Link para `caminho` com o filtro atual alterado por `mudancas`. */
export function linkComFiltro(caminho: string, f: FiltroLicitacoes, mudancas: Partial<FiltroLicitacoes> = {}) {
  const p = filtroParaParams({ ...f, ...mudancas }).toString()
  return p ? `${caminho}?${p}` : caminho
}

/** Objeto enviado ao banco (p_filtro). Mesmas chaves validadas por licitacao_validar_filtro. */
export function filtroParaBanco(f: FiltroLicitacoes): Record<string, unknown> {
  return Object.fromEntries(Object.entries(f).filter(([, v]) =>
    v !== undefined && v !== false && !(Array.isArray(v) && !v.length)))
}

/** Rótulos legíveis dos filtros ativos, para mostrar ao usuário. */
export function descreverFiltro(f: FiltroLicitacoes): string[] {
  const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
  const d = (s: string) => s.split('-').reverse().join('/')
  const r: string[] = []
  if (f.termos) r.push('Objeto: ' + f.termos.join(', '))
  if (f.fontes) r.push('Fonte: ' + f.fontes.join(', '))
  if (f.localidade) r.push('Localidade: ' + f.localidade)
  if (f.modalidade) r.push('Modalidade: ' + f.modalidade)
  if (f.mes) r.push('Publicação em ' + f.mes.split('-').reverse().join('/'))
  if (f.municipios) r.push('Município da unidade: ' + f.municipios.join(', '))
  if (f.orgaos) r.push('Órgão: ' + f.orgaos.join(', '))
  if (f.valorMin) r.push('Valor a partir de ' + moeda.format(f.valorMin))
  if (f.valorMax) r.push('Valor até ' + moeda.format(f.valorMax))
  if (f.abertas) r.push('Prazo aberto')
  if (f.numeros) r.push('Número ou processo: ' + f.numeros.join(', '))
  if (f.situacoes) r.push('Situação: ' + f.situacoes.map(s => SITUACOES[s] ?? s).join(', '))
  if (f.plataformas) r.push('Plataforma: ' + f.plataformas.join(', '))
  if (f.execucao) r.push('Execução em: ' + f.execucao.join(', '))
  if (f.regioes) r.push('Região: ' + f.regioes.map(c => REGIOES[c] ?? c).join(', '))
  if (f.ufs) r.push('UF: ' + f.ufs.join(', '))
  if (f.esferas) r.push('Esfera: ' + f.esferas.map(e => NOMES_ESFERAS[e] ?? e).join(', '))
  if (f.favoritos) r.push('Somente favoritos')
  if (f.novasDias) r.push(f.novasDias === 1 ? 'Novas nas últimas 24 horas' : `Novas nos últimos ${f.novasDias} dias`)
  if (f.naoVistas) r.push('Ainda não abertas por mim')
  if (f.raioKm) r.push(`Até ${f.raioKm} km da sede`)
  if (f.alteracoes || f.alteracoesDias) r.push(descreverAlteracao(f))
  if (f.interno) r.push(descreverInterno(f.interno))
  if (f.locais) r.push('Município no mapa: ' + f.locais.map(c => nomeMunicipioRj(c) ?? `código ${c}`).join(', '))
  if (f.publicadaDe || f.publicadaAte) r.push(`Publicação ${f.publicadaDe ? 'de ' + d(f.publicadaDe) : ''} ${f.publicadaAte ? 'até ' + d(f.publicadaAte) : ''}`.trim())
  if (f.aberturaDe || f.aberturaAte) r.push(`Abertura ${f.aberturaDe ? 'de ' + d(f.aberturaDe) : ''} ${f.aberturaAte ? 'até ' + d(f.aberturaAte) : ''}`.trim())
  if (f.prazoDe || f.prazoAte) r.push(`Prazo ${f.prazoDe ? 'de ' + d(f.prazoDe) : ''} ${f.prazoAte ? 'até ' + d(f.prazoAte) : ''}`.trim())
  return r
}

/** "Com retificação", "Com suspensão ou revogação nos últimos 7 dias", "Com alteração nas últimas 24 horas". */
function descreverAlteracao(f: FiltroLicitacoes): string {
  const tipos = f.alteracoes && f.alteracoes.length < Object.keys(ALTERACOES).length ? f.alteracoes.map(a => ALTERACOES[a]) : null
  const oque = tipos ? tipos.length > 1 ? `${tipos.slice(0, -1).join(', ')} ou ${tipos.at(-1)}` : tipos[0] : 'alteração'
  const quando = !f.alteracoesDias ? '' : f.alteracoesDias === 1 ? ' nas últimas 24 horas' : ` nos últimos ${f.alteracoesDias} dias`
  return `Com ${oque}${quando}`
}

const ouLista = (itens: string[]) => itens.length > 1 ? `${itens.slice(0, -1).join(', ')} ou ${itens.at(-1)}` : itens[0]

/** "Ainda não levadas para Minhas licitações", "Em Minhas licitações: em análise ou em disputa". */
function descreverInterno(interno: SituacaoInterna[]): string {
  const dentro = interno.filter(s => s !== 'fora').map(s => SITUACOES_INTERNAS[s].frase)
  if (!interno.includes('fora')) return `Em Minhas licitações: ${ouLista(dentro)}`
  return `Ainda não levadas para Minhas licitações${dentro.length ? ' ou ' + ouLista(dentro) : ''}`
}
