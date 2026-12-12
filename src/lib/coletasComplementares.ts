import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { codigoIbge, paginaPncp, rejeitar, texto, type Rejeicoes } from './pncp'

export type Fonte = 'PNCP' | 'Compras.gov.br' | 'TCE-RJ'
type Cursor = { inicio?: number; modalidade?: number; pagina?: number }
type Registro = Record<string, string | number | boolean | null>

// Códigos do sistema Compras.gov.br. A descrição vem da própria contratação.
const modalidades = [0, 1, 2, 3, 4, 5, 6, 7, 12, 20, 22, 33, 50, 99]

async function obter(url: URL, signal: AbortSignal) {
  const resposta = await fetch(url, { signal, cache: 'no-store' })
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url.hostname}`)
  return resposta.json()
}

function registros(valor: unknown): Registro[] {
  if (!Array.isArray(valor) || valor.some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
    throw new Error('A fonte retornou uma página inválida.')
  }
  return valor
}

async function paginaTce(referencia: string, cursor: Cursor, signal: AbortSignal) {
  const inicio = cursor.inicio ?? 0
  const limite = 500
  const url = new URL('https://dados.tcerj.tc.br/api/v1/licitacoes')
  url.search = new URLSearchParams({ ano: referencia.slice(0, 4), inicio: String(inicio), limite: String(limite) }).toString()
  const dados = registros((await obter(url, signal)).Licitacoes)
  // Um registro sem identificação é descartado e contado; os demais da página seguem (1.026).
  const rejeicoes: Rejeicoes = {}
  const itens = dados.flatMap(r => {
    if (!r.Ente || !r.Unidade || !r.Objeto || !(r.ProcessoLicitatorio || r.NumeroEdital)) {
      rejeitar(rejeicoes, 'identificação insuficiente')
      return []
    }
    const chave = [r.Ente,r.Unidade,r.Ano,r.Modalidade,r.ProcessoLicitatorio,r.NumeroEdital]
    return [{ id: createHash('sha256').update(JSON.stringify(chave)).digest('hex'),
      orgao: r.Unidade, municipio: r.Ente, objeto: r.Objeto, modalidade: r.Modalidade,
      publicada: r.DataPublicacaoEdital, valor: r.ValorEstimado, original: r, link: url.href }]
  })
  return { itens, rejeicoes, proximo: dados.length < limite ? null : { inicio: inicio + dados.length } }
}

async function paginaCompras(referencia: string, cursor: Cursor, signal: AbortSignal) {
  const indice = cursor.modalidade ?? 0
  const pagina = cursor.pagina ?? 1
  const inicio = new Date(referencia + 'T12:00:00Z')
  inicio.setUTCDate(inicio.getUTCDate() - 6)
  const url = new URL('https://dadosabertos.compras.gov.br/modulo-contratacoes/1_consultarContratacoes_PNCP_14133')
  url.search = new URLSearchParams({ pagina: String(pagina), tamanhoPagina: '100',
    codigoModalidade: String(modalidades[indice]), unidadeOrgaoUfSigla: 'RJ',
    dataPublicacaoPncpInicial: inicio.toISOString().slice(0,10), dataPublicacaoPncpFinal: referencia }).toString()
  const resposta = await obter(url, signal)
  if (!Number.isInteger(resposta.totalPaginas) || resposta.totalPaginas < 0) throw new Error('Paginação inválida no Compras.gov.br.')
  const rejeicoes: Rejeicoes = {}
  const itens = registros(resposta.resultado).flatMap(r => {
    if (!r.idCompra) { rejeitar(rejeicoes, 'identificador ausente'); return [] }
    if (!r.objetoCompra) { rejeitar(rejeicoes, 'objeto ausente'); return [] }
    const controle = String(r.numeroControlePNCP ?? '')
    const partes = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(controle)
    const situacaoId = Number(r.situacaoCompraIdPncp)
    // Mesmos nomes de campo do normalizador PNCP (src/lib/pncp.ts).
    return [{ id: String(r.idCompra), controlePncp: partes ? controle : null, objeto: r.objetoCompra,
      municipio: r.unidadeOrgaoMunicipioNome, orgao: r.orgaoEntidadeRazaoSocial, modalidade: r.modalidadeNome,
      publicada: r.dataPublicacaoPncp, abertura: r.dataAberturaPropostaPncp, prazo: r.dataEncerramentoPropostaPncp,
      valor: r.valorTotalEstimado, cnpj: /^\d{14}$/.test(String(r.orgaoEntidadeCnpj ?? '')) ? r.orgaoEntidadeCnpj : null,
      situacaoId: Number.isInteger(situacaoId) && situacaoId > 0 ? situacaoId : null,
      situacao: texto(r.situacaoCompraNomePncp), esfera: texto(r.orgaoEntidadeEsferaId), poder: texto(r.orgaoEntidadePoderId),
      uf: texto(r.unidadeOrgaoUfSigla), codigoIbge: codigoIbge(r.unidadeOrgaoCodigoIbge), unidade: texto(r.unidadeOrgaoNomeUnidade),
      processo: texto(r.processo), numeroCompra: texto(r.numeroCompra), srp: typeof r.srp === 'boolean' ? r.srp : null,
      amparoLegal: texto(r.amparoLegalNome), modoDisputa: texto(r.modoDisputaNomePncp), instrumento: texto(r.tipoInstrumentoConvocatorioNome),
      plataforma: null, informacaoComplementar: texto(r.informacaoComplementar), atualizadaFonte: texto(r.dataAtualizacaoPncp),
      original: r, link: partes ? `https://pncp.gov.br/app/editais/${partes[1]}/${partes[3]}/${Number(partes[2])}` : url.href }]
  })
  const proximo = pagina < resposta.totalPaginas ? { modalidade: indice, pagina: pagina + 1 }
    : indice + 1 < modalidades.length ? { modalidade: indice + 1, pagina: 1 } : null
  return { itens, rejeicoes, proximo }
}

async function paginaPncpCursor(referencia: string, cursor: Cursor, signal: AbortSignal) {
  const pagina = cursor.pagina ?? 1
  const { itens, totalPaginas, rejeicoes } = await paginaPncp(referencia, pagina, signal)
  return { itens, rejeicoes, proximo: pagina < totalPaginas ? { pagina: pagina + 1 } : null }
}

export async function sincronizarFonte(db: SupabaseClient, fonte: Fonte, referencia: string) {
  const tabela = db.from('licitacao_coletas')
  const { data: pendente, error } = await tabela.select('*').eq('fonte', fonte).is('concluida', null).maybeSingle()
  if (error) throw error
  let execucao = pendente
  if (!execucao) {
    const nova = await tabela.insert({ fonte, referencia }).select('*').single()
    if (nova.error?.code === '23505') return { fonte, estado: 'já iniciada' }
    if (nova.error) throw nova.error
    execucao = nova.data
  }
  let cursor: Cursor = execucao.cursor
  const signal = AbortSignal.timeout(255_000)
  try {
    while (!signal.aborted) {
      const pagina = fonte === 'PNCP' ? await paginaPncpCursor(execucao.referencia, cursor, signal)
        : fonte === 'TCE-RJ' ? await paginaTce(execucao.referencia, cursor, signal)
        : await paginaCompras(execucao.referencia, cursor, signal)
      const salvo = await db.rpc('confirmar_pagina_licitacoes', {
        p_id: execucao.id, p_cursor: cursor, p_proximo: pagina.proximo, p_itens: pagina.itens,
        p_rejeicoes: pagina.rejeicoes,
      })
      if (salvo.error) throw salvo.error
      if (!salvo.data) return { fonte, estado: 'outra execução avançou' }
      if (!pagina.proximo) return { fonte, estado: 'concluída' }
      cursor = pagina.proximo
    }
    throw new Error('Tempo da coleta esgotado.')
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : 'Falha ao confirmar página no banco.'
    await tabela.update({ erro: mensagem, atualizada: new Date().toISOString() })
      .eq('id',execucao.id).eq('cursor',JSON.stringify(cursor)).is('concluida',null)
    throw e
  }
}

