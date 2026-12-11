import { setTimeout as aguardar } from 'node:timers/promises'

export interface Oportunidade {
  id: string
  objeto: string
  orgao: string
  cnpj: string
  municipio: string
  modalidade: string
  valor: number | null
  publicada: string
  abertura: string
  prazo: string
  link: string
}

export interface ColetaPncp {
  atualizada: string
  oportunidades: Oportunidade[]
}

interface Contratacao {
  numeroControlePNCP: string
  objetoCompra: string
  orgaoEntidade: { cnpj: string; razaoSocial: string }
  unidadeOrgao: { municipioNome: string }
  modalidadeNome: string
  valorTotalEstimado: number | null
  dataPublicacaoPncp: string
  dataAberturaProposta: string
  dataEncerramentoProposta: string
  situacaoCompraId: number
}

function normalizar(registro: Contratacao): Oportunidade | null {
  const id = registro.numeroControlePNCP
  const partes = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(id)
  if (!partes || registro.situacaoCompraId !== 1 || !registro.objetoCompra) return null

  const [, cnpj, sequencial, ano] = partes
  return {
    id,
    objeto: registro.objetoCompra,
    orgao: registro.orgaoEntidade.razaoSocial,
    cnpj,
    municipio: registro.unidadeOrgao.municipioNome,
    modalidade: registro.modalidadeNome,
    valor: (registro.valorTotalEstimado ?? 0) > 0 ? registro.valorTotalEstimado : null,
    publicada: registro.dataPublicacaoPncp,
    abertura: registro.dataAberturaProposta,
    prazo: registro.dataEncerramentoProposta,
    link: `https://pncp.gov.br/app/editais/${cnpj}/${ano}/${Number(sequencial)}`,
  }
}

async function consultarPagina(dataFinal: string, pagina: number, signal: AbortSignal) {
  const params = new URLSearchParams({ dataFinal, uf: 'RJ', pagina: String(pagina), tamanhoPagina: '50' })
  const buscar = () => fetch(`https://pncp.gov.br/api/consulta/v1/contratacoes/proposta?${params}`, {
    cache: 'no-store',
    signal,
  })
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
  if (resposta.status === 204) return { data: [], totalPaginas: 0 }
  if (!resposta.ok) throw new Error(`O PNCP retornou HTTP ${resposta.status}.`)
  const resultado = await resposta.json() as { data: Contratacao[]; totalPaginas: number }
  if (!Array.isArray(resultado.data) || !Number.isInteger(resultado.totalPaginas) || resultado.totalPaginas < 0) {
    throw new Error('Formato de resposta inesperado do PNCP.')
  }
  return resultado
}

export async function coletarPncp(agora = new Date()): Promise<ColetaPncp> {
  const dataLimite = new Date(agora.getTime() + 90 * 86_400_000)
  const dataFinal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })
    .format(dataLimite).replaceAll('-', '')
  const signal = AbortSignal.timeout(275_000)
  const primeira = await consultarPagina(dataFinal, 1, signal)
  const oportunidades = new Map<string, Oportunidade>()

  function adicionar(registros: Contratacao[]) {
    for (const registro of registros) {
      const oportunidade = normalizar(registro)
      if (oportunidade) oportunidades.set(oportunidade.id, oportunidade)
    }
  }

  adicionar(primeira.data)
  for (let pagina = 2; pagina <= primeira.totalPaginas; pagina++) {
    await aguardar(2100, undefined, { signal })
    const resultado = await consultarPagina(dataFinal, pagina, signal)
    adicionar(resultado.data)
  }

  return {
    atualizada: agora.toISOString(),
    oportunidades: [...oportunidades.values()].sort((a, b) => (a.prazo ?? '').localeCompare(b.prazo ?? '')),
  }
}

