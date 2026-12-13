import { setTimeout as aguardar } from 'node:timers/promises'
import { Validacao, cnpjValido, preenchido } from './licitacaoValidacao'

// Campos comuns ao PNCP e ao Compras.gov.br (src/lib/coletasComplementares.ts).
// Mudar um nome aqui exige ajustar o recálculo em licitacao_recalcular_oportunidades.
export interface Oportunidade {
  id: string
  objeto: string
  orgao: string
  cnpj: string
  municipio: string
  modalidade: string
  valor: number | null
  // Nulos quando a fonte envia data impossível (1.027); o banco já tratava esse caso como nulo.
  publicada: string | null
  abertura: string | null
  prazo: string | null
  link: string
  /** Situação oficial: 1 divulgada, 2 revogada, 3 anulada, 4 suspensa. Nula em registros anteriores a 1.055. */
  situacaoId: number | null
  situacao: string | null
  /** F federal, E estadual, M municipal, D distrital, N não informada. */
  esfera: string | null
  poder: string | null
  uf: string | null
  codigoIbge: number | null
  unidade: string | null
  processo: string | null
  numeroCompra: string | null
  srp: boolean | null
  amparoLegal: string | null
  modoDisputa: string | null
  instrumento: string | null
  /** Sistema onde ocorre a disputa, quando informado pelo órgão. */
  plataforma: string | null
  informacaoComplementar: string | null
  atualizadaFonte: string | null
}

export interface ColetaPncp {
  atualizada: string
  oportunidades: Oportunidade[]
}

interface Contratacao {
  numeroControlePNCP: string
  objetoCompra: string
  orgaoEntidade: { cnpj: string; razaoSocial: string; esferaId?: string | null; poderId?: string | null }
  unidadeOrgao: { municipioNome: string; codigoIbge?: string | number | null; ufSigla?: string | null; nomeUnidade?: string | null }
  modalidadeNome: string
  valorTotalEstimado: number | null
  dataPublicacaoPncp: string
  dataAberturaProposta: string
  dataEncerramentoProposta: string
  situacaoCompraId: number
  situacaoCompraNome?: string | null
  processo?: string | null
  numeroCompra?: string | null
  srp?: boolean | null
  amparoLegal?: { nome?: string | null } | null
  modoDisputaNome?: string | null
  tipoInstrumentoConvocatorioNome?: string | null
  linkSistemaOrigem?: string | null
  informacaoComplementar?: string | null
  dataAtualizacao?: string | null
  dataAtualizacaoGlobal?: string | null
}

export function texto(valor: unknown): string | null {
  if (typeof valor !== 'string' && typeof valor !== 'number') return null
  const limpo = String(valor).trim()
  return limpo || null
}

export function codigoIbge(valor: unknown): number | null {
  const numero = Number(valor)
  return Number.isInteger(numero) && numero >= 1000000 && numero <= 9999999 ? numero : null
}

export function endereco(valor: unknown): string | null {
  const limpo = texto(valor)
  return limpo && /^https?:\/\/\S+$/i.test(limpo) ? limpo : null
}

// Rejeições e ajustes por motivo (1.026/1.027): src/lib/licitacaoValidacao.ts.
function normalizar(registro: Contratacao, v: Validacao): Oportunidade | null {
  const id = registro.numeroControlePNCP
  const partes = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(String(id ?? ''))
  // A situação oficial é guardada: suspensas, revogadas e anuladas não são descartadas.
  if (!partes) { v.rejeitar('identificador inválido'); return null }
  if (!cnpjValido(partes[1])) { v.rejeitar('CNPJ inválido no identificador'); return null }
  if (!Number.isInteger(registro.situacaoCompraId)) { v.rejeitar('situação ausente'); return null }
  if (!preenchido(registro.objetoCompra)) { v.rejeitar('objeto ausente'); return null }
  if (!registro.orgaoEntidade || typeof registro.orgaoEntidade !== 'object'
    || !registro.unidadeOrgao || typeof registro.unidadeOrgao !== 'object') { v.rejeitar('órgão ausente'); return null }
  const valor = v.valor(registro.valorTotalEstimado)

  const [, cnpj, sequencial, ano] = partes
  return {
    id,
    objeto: registro.objetoCompra,
    orgao: registro.orgaoEntidade.razaoSocial,
    cnpj,
    municipio: registro.unidadeOrgao.municipioNome,
    modalidade: registro.modalidadeNome,
    valor: valor && valor > 0 ? valor : null,
    publicada: v.data(registro.dataPublicacaoPncp, 'publicação'),
    abertura: v.data(registro.dataAberturaProposta, 'abertura'),
    prazo: v.data(registro.dataEncerramentoProposta, 'prazo'),
    link: `https://pncp.gov.br/app/editais/${cnpj}/${ano}/${Number(sequencial)}`,
    situacaoId: registro.situacaoCompraId,
    situacao: texto(registro.situacaoCompraNome),
    esfera: texto(registro.orgaoEntidade.esferaId),
    poder: texto(registro.orgaoEntidade.poderId),
    uf: texto(registro.unidadeOrgao.ufSigla),
    codigoIbge: codigoIbge(registro.unidadeOrgao.codigoIbge),
    unidade: texto(registro.unidadeOrgao.nomeUnidade),
    processo: texto(registro.processo),
    numeroCompra: texto(registro.numeroCompra),
    srp: typeof registro.srp === 'boolean' ? registro.srp : null,
    amparoLegal: texto(registro.amparoLegal?.nome),
    modoDisputa: texto(registro.modoDisputaNome),
    instrumento: texto(registro.tipoInstrumentoConvocatorioNome),
    plataforma: endereco(registro.linkSistemaOrigem),
    informacaoComplementar: texto(registro.informacaoComplementar),
    atualizadaFonte: v.data(texto(registro.dataAtualizacaoGlobal) ?? texto(registro.dataAtualizacao), 'atualização'),
  }
}

/** GET no PNCP refazendo 429/502/503/504 até 3 vezes, respeitando Retry-After. */
export async function buscarPncp(url: string, signal: AbortSignal) {
  const buscar = () => fetch(url, { cache: 'no-store', signal })
  let resposta = await buscar()
  for (let tentativa = 0; tentativa < 3 && [429, 502, 503, 504].includes(resposta.status); tentativa++) {
    const retryAfter = resposta.headers.get('retry-after')
    const espera = retryAfter
      ? (/^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now())
      : 1500 * 2 ** tentativa
    await resposta.body?.cancel()
    await aguardar(Math.max(1500, espera || 0), undefined, { signal })
    resposta = await buscar()
  }
  return resposta
}

async function consultarPagina(servico: 'proposta' | 'atualizacao', filtros: Record<string, string>, pagina: number, signal: AbortSignal) {
  // 50 é o maior tamanho de página aceito pela API de consulta (100 responde 400).
  const params = new URLSearchParams({ ...filtros, uf: 'RJ', pagina: String(pagina), tamanhoPagina: '50' })
  const resposta = await buscarPncp(`https://pncp.gov.br/api/consulta/v1/contratacoes/${servico}?${params}`, signal)
  if (resposta.status === 204) return { data: [], totalPaginas: 0 }
  if (!resposta.ok) throw new Error(`O PNCP retornou HTTP ${resposta.status}.`)
  const resultado = await resposta.json() as { data: Contratacao[]; totalPaginas: number }
  if (!Array.isArray(resultado.data) || !Number.isInteger(resultado.totalPaginas) || resultado.totalPaginas < 0) {
    throw new Error('Formato de resposta inesperado do PNCP.')
  }
  return resultado
}

/**
 * Uma página de propostas abertas no RJ com encerramento até 90 dias depois da
 * data de referência (AAAA-MM-DD, Brasília). Usada pelo executor com cursor de
 * src/lib/coletasComplementares.ts; a referência fixa mantém a mesma consulta
 * quando uma execução é retomada.
 */
export async function paginaPncp(referencia: string, pagina: number, signal: AbortSignal) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(referencia)) throw new Error('Referência inválida para o PNCP.')
  const limite = new Date(referencia + 'T12:00:00Z')
  limite.setUTCDate(limite.getUTCDate() + 90)
  const dataFinal = limite.toISOString().slice(0, 10).replaceAll('-', '')
  // Espaçamento entre páginas exigido pelo limite de taxa do PNCP (H1).
  if (pagina > 1) await aguardar(2100, undefined, { signal })
  return normalizarPagina(await consultarPagina('proposta', { dataFinal }, pagina, signal))
}

/**
 * 1.038 · Uma página de contratações do RJ atualizadas entre `desde` e `ate` (AAAA-MM-DD),
 * numa modalidade (a API exige o código). Mesmo formato e normalização de `paginaPncp`.
 */
export async function paginaAtualizacoesPncp(desde: string, ate: string, modalidade: number, pagina: number, signal: AbortSignal) {
  if (![desde, ate].every(d => /^\d{4}-\d{2}-\d{2}$/.test(d))) throw new Error('Período inválido para o PNCP.')
  await aguardar(2100, undefined, { signal })
  return normalizarPagina(await consultarPagina('atualizacao', {
    dataInicial: desde.replaceAll('-', ''), dataFinal: ate.replaceAll('-', ''), codigoModalidadeContratacao: String(modalidade),
  }, pagina, signal))
}

function normalizarPagina(resultado: { data: Contratacao[]; totalPaginas: number }) {
  const validacao = new Validacao()
  const itens: Oportunidade[] = []
  for (const registro of resultado.data) {
    const item = registro && typeof registro === 'object' ? normalizar(registro, validacao) : (validacao.rejeitar('registro não é objeto'), null)
    if (item) itens.push(item)
  }
  return { itens, totalPaginas: resultado.totalPaginas, rejeicoes: validacao.rejeicoes, ajustes: validacao.ajustes }
}

