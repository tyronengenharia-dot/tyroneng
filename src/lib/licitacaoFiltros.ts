// 2.006 · Camada comum de filtros da Central de Licitações.
// O mesmo objeto é lido da URL, gravado em links e enviado ao banco, onde
// licitacao_aceita (migração 0035) aplica as regras. Catálogo, dashboard e
// monitor usam este módulo para devolver o mesmo conjunto com os mesmos filtros.

/** Termos padrão de engenharia: filtro inicial do monitor e recorte das oportunidades do Painel
 *  até a triagem por categoria (1.046–1.047) substituir. */
export const TERMOS_ENGENHARIA = ['obras', 'engenharia', 'reforma', 'construção', 'pavimentação', 'drenagem', 'saneamento',
  'urbanização', 'infraestrutura', 'manutenção predial', 'instalações elétricas', 'instalações hidráulicas']

export const FONTES = ['PNCP', 'Compras.gov.br', 'TCE-RJ'] as const
export const ESFERAS = ['F', 'E', 'M', 'D', 'N'] as const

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
}

type Parametros = URLSearchParams | Record<string, string | string[] | undefined>

// Nome do parâmetro na URL para cada campo. Listas usam vírgulas.
const NA_URL: Record<keyof FiltroLicitacoes, string> = {
  termos: 'busca', fontes: 'fonte', localidade: 'localidade', modalidade: 'modalidade', mes: 'mes',
  municipios: 'municipio', orgaos: 'orgao', valorMin: 'valorMin', valorMax: 'valorMax', abertas: 'abertas',
  situacoes: 'situacao', ufs: 'uf', esferas: 'esfera', favoritos: 'favoritos',
  publicadaDe: 'publicadaDe', publicadaAte: 'publicadaAte', prazoDe: 'prazoDe', prazoAte: 'prazoAte',
}

function valor(params: Parametros, nome: string): string {
  const bruto = params instanceof URLSearchParams ? params.get(nome) : params[nome]
  return (Array.isArray(bruto) ? bruto[0] : bruto ?? '').trim()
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
  const v = (campo: keyof FiltroLicitacoes) => valor(params, NA_URL[campo])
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
  for (const campo of ['publicadaDe', 'publicadaAte', 'prazoDe', 'prazoAte'] as const) {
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
  if (f.situacoes) r.push('Situação: ' + f.situacoes.join(', '))
  if (f.ufs) r.push('UF: ' + f.ufs.join(', '))
  if (f.esferas) r.push('Esfera: ' + f.esferas.join(', '))
  if (f.favoritos) r.push('Somente favoritos')
  if (f.publicadaDe || f.publicadaAte) r.push(`Publicação ${f.publicadaDe ? 'de ' + d(f.publicadaDe) : ''} ${f.publicadaAte ? 'até ' + d(f.publicadaAte) : ''}`.trim())
  if (f.prazoDe || f.prazoAte) r.push(`Prazo ${f.prazoDe ? 'de ' + d(f.prazoDe) : ''} ${f.prazoAte ? 'até ' + d(f.prazoAte) : ''}`.trim())
  return r
}
