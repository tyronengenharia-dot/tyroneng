import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { codigoIbge, paginaPncp, texto } from './pncp'
import { Validacao, conferirPagina, preenchido } from './licitacaoValidacao'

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
  // Um registro sem identificação é descartado e contado; os demais da página seguem (1.026/1.027).
  const v = new Validacao()
  const itens = dados.flatMap(r => {
    if (!preenchido(r.Ente) || !preenchido(r.Unidade) || !(preenchido(r.ProcessoLicitatorio) || preenchido(r.NumeroEdital))) {
      v.rejeitar('identificação insuficiente')
      return []
    }
    // O ano compõe o identificador: sem ele, edições diferentes poderiam se fundir.
    if (!Number.isInteger(r.Ano) || Number(r.Ano) < 1990 || Number(r.Ano) > 2100) { v.rejeitar('ano inválido'); return [] }
    if (!preenchido(r.Objeto)) { v.rejeitar('objeto ausente'); return [] }
    const chave = [r.Ente,r.Unidade,r.Ano,r.Modalidade,r.ProcessoLicitatorio,r.NumeroEdital]
    return [{ id: createHash('sha256').update(JSON.stringify(chave)).digest('hex'),
      orgao: r.Unidade, municipio: r.Ente, objeto: r.Objeto, modalidade: r.Modalidade,
      publicada: v.data(r.DataPublicacaoEdital, 'publicação'), valor: v.valor(r.ValorEstimado), original: r, link: url.href }]
  })
  return { itens, rejeicoes: v.rejeicoes, ajustes: v.ajustes, proximo: dados.length < limite ? null : { inicio: inicio + dados.length } }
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
  const v = new Validacao()
  const itens = registros(resposta.resultado).flatMap(r => {
    if (!/^\d{1,30}$/.test(String(r.idCompra ?? ''))) { v.rejeitar('identificador inválido'); return [] }
    if (!preenchido(r.objetoCompra)) { v.rejeitar('objeto ausente'); return [] }
    const controle = String(r.numeroControlePNCP ?? '')
    const partes = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(controle)
    const situacaoId = Number(r.situacaoCompraIdPncp)
    // Mesmos nomes de campo do normalizador PNCP (src/lib/pncp.ts).
    return [{ id: String(r.idCompra), controlePncp: partes ? controle : null, objeto: r.objetoCompra,
      municipio: r.unidadeOrgaoMunicipioNome, orgao: r.orgaoEntidadeRazaoSocial, modalidade: r.modalidadeNome,
      publicada: v.data(r.dataPublicacaoPncp, 'publicação'), abertura: v.data(r.dataAberturaPropostaPncp, 'abertura'),
      prazo: v.data(r.dataEncerramentoPropostaPncp, 'prazo'), valor: v.valor(r.valorTotalEstimado), cnpj: v.cnpj(r.orgaoEntidadeCnpj),
      situacaoId: Number.isInteger(situacaoId) && situacaoId > 0 ? situacaoId : null,
      situacao: texto(r.situacaoCompraNomePncp), esfera: texto(r.orgaoEntidadeEsferaId), poder: texto(r.orgaoEntidadePoderId),
      uf: texto(r.unidadeOrgaoUfSigla), codigoIbge: codigoIbge(r.unidadeOrgaoCodigoIbge), unidade: texto(r.unidadeOrgaoNomeUnidade),
      processo: texto(r.processo), numeroCompra: texto(r.numeroCompra), srp: typeof r.srp === 'boolean' ? r.srp : null,
      amparoLegal: texto(r.amparoLegalNome), modoDisputa: texto(r.modoDisputaNomePncp), instrumento: texto(r.tipoInstrumentoConvocatorioNome),
      plataforma: null, informacaoComplementar: texto(r.informacaoComplementar), atualizadaFonte: v.data(texto(r.dataAtualizacaoPncp), 'atualização'),
      original: r, link: partes ? `https://pncp.gov.br/app/editais/${partes[1]}/${partes[3]}/${Number(partes[2])}` : url.href }]
  })
  const proximo = pagina < resposta.totalPaginas ? { modalidade: indice, pagina: pagina + 1 }
    : indice + 1 < modalidades.length ? { modalidade: indice + 1, pagina: 1 } : null
  return { itens, rejeicoes: v.rejeicoes, ajustes: v.ajustes, proximo }
}

async function paginaPncpCursor(referencia: string, cursor: Cursor, signal: AbortSignal) {
  const pagina = cursor.pagina ?? 1
  const { itens, totalPaginas, rejeicoes, ajustes } = await paginaPncp(referencia, pagina, signal)
  return { itens, rejeicoes, ajustes, proximo: pagina < totalPaginas ? { pagina: pagina + 1 } : null }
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
      // 1.027: maioria rejeitada indica mudança de formato; a página não é aceita.
      conferirPagina(fonte, pagina.itens.length, pagina.rejeicoes)
      const salvo = await db.rpc('confirmar_pagina_licitacoes', {
        p_id: execucao.id, p_cursor: cursor, p_proximo: pagina.proximo, p_itens: pagina.itens,
        p_rejeicoes: pagina.rejeicoes, p_ajustes: pagina.ajustes,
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

