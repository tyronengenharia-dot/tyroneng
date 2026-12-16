// 1.041 · Guarda de documentos sob pedido (decisão da Tyron em 14/12/2026). Só as licitações com pedido
// em licitacao_guardas têm cópia: ao pedir, a Central baixa do PNCP os documentos em vigor; depois, a
// coleta diária guarda os novos e marca os substituídos (a cópia fica, o PNCP apaga o dele).
// Cada versão é uma linha em licitacao_documentos_guardados e um objeto no bucket privado `licitacoes`.
import type { SupabaseClient } from '@supabase/supabase-js'
import { setTimeout as aguardar } from 'node:timers/promises'
import { controlePncp } from './licitacaoAtos'
import { BUCKET_LICITACOES } from './licitacaoArmazenamento'
import {
  buscarDocumentosPncp, cabecalhosArquivo, enderecoArquivoPncp, extensao, nomeDoCabecalho, nomeSeguro,
  type DocumentoOficial, type DocumentosPncp,
} from './licitacaoDocumentos'
import { buscarPncp } from './pncp'

export { BUCKET_LICITACOES }
export const MAX_BYTES_ARQUIVO = 50 * 1024 * 1024

export interface CopiaGuardada {
  id: number; chave: string; identificador: string; sequencial: number; titulo: string; tipo: string | null
  nome_arquivo: string; tipo_conteudo: string; bytes: number; sha256: string; caminho: string
  publicado_em: string | null; retirado_em: string | null; guardado_em: string
}
export const COLUNAS_COPIA = 'id,chave,identificador,sequencial,titulo,tipo,nome_arquivo,tipo_conteudo,bytes,sha256,caminho,publicado_em,retirado_em,guardado_em'

/** Caminho no bucket: só ASCII, sem o título (que pode ter qualquer caractere). */
export function caminhoGuardado(identificador: string, sequencial: number, sha256: string, nome: string) {
  const c = controlePncp(identificador)
  if (!c || !/^[0-9a-f]{64}$/.test(sha256) || !Number.isInteger(sequencial) || sequencial < 1 || sequencial > 99999) return null
  const ext = extensao(nome)
  return `pncp/${c.cnpj}-${c.ano}-${c.sequencial}/${sequencial}-${sha256.slice(0, 12)}${ext ? '.' + ext : ''}`
}

/** Data do PNCP (Brasília, sem fuso) como instante. */
export const instantePncp = (t: string | null) => t ? `${t.slice(0, 19)}-03:00` : null

/**
 * O que fazer numa verificação: baixar os documentos em vigor sem cópia (ou cujos dados foram corrigidos
 * depois da última cópia) e marcar como retiradas as cópias de documentos que saíram de vigor.
 */
export function planejarGuarda(docs: DocumentosPncp, copias: Pick<CopiaGuardada, 'id' | 'sequencial' | 'retirado_em' | 'guardado_em'>[], agora: string) {
  const ultimaCopia = new Map<number, string>()
  for (const c of copias) if (!c.retirado_em && (ultimaCopia.get(c.sequencial) ?? '') < c.guardado_em) ultimaCopia.set(c.sequencial, c.guardado_em)
  const baixar = docs.emVigor.filter(d => {
    const ultima = ultimaCopia.get(d.sequencial)
    if (!ultima) return true
    const corrigido = instantePncp(d.retificadoEm)
    return !!corrigido && Date.parse(corrigido) > Date.parse(ultima)
  })
  const emVigor = new Set(docs.emVigor.map(d => d.sequencial))
  const saida = new Map(docs.retirados.map(d => [d.sequencial, instantePncp(d.excluidoEm)]))
  const retirar = copias.filter(c => !c.retirado_em && !emVigor.has(c.sequencial))
    .map(c => ({ id: c.id, quando: saida.get(c.sequencial) ?? agora }))
  return { baixar, retirar }
}

export async function sha256Hex(dados: ArrayBuffer) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', dados))].map(b => b.toString(16).padStart(2, '0')).join('')
}

export interface ResultadoGuarda { novos: number; bytes: number; iguais: number; retirados: number; erros: string[] }

const texto = (e: unknown) => e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)

/** Espaço livre do projeto (limite menos todos os buckets), pela função da 0047. */
export async function espacoLivre(db: SupabaseClient) {
  const { data, error } = await db.rpc('licitacao_uso_armazenamento')
  if (error) throw error
  const uso = data as { limite: number; buckets: { bytes: number }[] }
  return Number(uso.limite) - uso.buckets.reduce((s, b) => s + Number(b.bytes), 0)
}

/** Baixa e guarda um documento. Devolve a cópia nova, null se já havia uma idêntica, ou lança o motivo. */
async function guardarUm(db: SupabaseClient, chave: string, identificador: string, d: DocumentoOficial, livre: { bytes: number }, signal: AbortSignal) {
  const url = enderecoArquivoPncp(identificador, d.sequencial)
  if (!url) throw new Error('Identificador do PNCP inválido.')
  const resposta = await buscarPncp(url, signal)
  if (!resposta.ok) { await resposta.body?.cancel(); throw new Error(`o PNCP retornou HTTP ${resposta.status}`) }
  const declarado = Number(resposta.headers.get('content-length'))
  if (declarado > MAX_BYTES_ARQUIVO) { await resposta.body?.cancel(); throw new Error('arquivo maior que 50 MB') }
  if (declarado > livre.bytes) { await resposta.body?.cancel(); throw new Error('sem espaço livre no limite definido') }
  const dados = await resposta.arrayBuffer()
  if (dados.byteLength > MAX_BYTES_ARQUIVO) throw new Error('arquivo maior que 50 MB')
  if (dados.byteLength > livre.bytes) throw new Error('sem espaço livre no limite definido')
  const nome = nomeSeguro(nomeDoCabecalho(resposta.headers.get('content-disposition')) ?? d.titulo, d.sequencial)
  const sha = await sha256Hex(dados)
  const existente = await db.from('licitacao_documentos_guardados').select('id')
    .eq('identificador', identificador).eq('sequencial', d.sequencial).eq('sha256', sha).maybeSingle()
  if (existente.error) throw existente.error
  if (existente.data) return null
  const caminho = caminhoGuardado(identificador, d.sequencial, sha, nome)
  if (!caminho) throw new Error('caminho inválido')
  const tipoConteudo = cabecalhosArquivo(nome, true, null).get('content-type')!
  const enviado = await db.storage.from(BUCKET_LICITACOES).upload(caminho, dados, { contentType: tipoConteudo, upsert: false })
  // Já no bucket (tentativa anterior que caiu antes do registro): aproveita o arquivo.
  if (enviado.error && !/exist|duplicate/i.test(enviado.error.message)) throw new Error(`falha ao guardar: ${enviado.error.message}`)
  const registro = await db.from('licitacao_documentos_guardados').insert({
    chave, identificador, sequencial: d.sequencial, titulo: d.titulo, tipo: d.tipo, nome_arquivo: nome,
    tipo_conteudo: tipoConteudo, bytes: dados.byteLength, sha256: sha, caminho, publicado_em: instantePncp(d.incluidoEm),
  }).select('id').single()
  if (registro.error) {
    if (!enviado.error) await db.storage.from(BUCKET_LICITACOES).remove([caminho])
    throw registro.error
  }
  // Versão nova do mesmo documento: as cópias anteriores passam a substituídas.
  await db.from('licitacao_documentos_guardados').update({ retirado_em: new Date().toISOString() })
    .eq('identificador', identificador).eq('sequencial', d.sequencial).neq('id', registro.data.id).is('retirado_em', null)
  livre.bytes -= dados.byteLength
  return dados.byteLength
}

/**
 * Verifica uma licitação guardada: guarda os documentos novos e marca os retirados. Erros de um
 * documento não impedem os outros; o resumo vai para licitacao_guardas (verificada_em, erro).
 */
export async function verificarGuarda(db: SupabaseClient, chave: string, signal: AbortSignal): Promise<ResultadoGuarda> {
  const r: ResultadoGuarda = { novos: 0, bytes: 0, iguais: 0, retirados: 0, erros: [] }
  try {
    const registro = await db.from('licitacao_fonte_atual').select('identificador').eq('chave', chave).eq('fonte', 'PNCP').maybeSingle()
    if (registro.error) throw registro.error
    if (!registro.data) throw new Error('A licitação não está no PNCP; só os documentos do PNCP podem ser guardados.')
    const identificador = registro.data.identificador as string
    const [docs, copias, livre] = await Promise.all([
      buscarDocumentosPncp(identificador, signal),
      db.from('licitacao_documentos_guardados').select('id,sequencial,retirado_em,guardado_em').eq('identificador', identificador),
      espacoLivre(db),
    ])
    if (copias.error) throw copias.error
    const plano = planejarGuarda(docs, (copias.data ?? []) as CopiaGuardada[], new Date().toISOString())
    const espaco = { bytes: livre }
    for (const [i, d] of plano.baixar.entries()) {
      if (signal.aborted) { r.erros.push('tempo esgotado; o restante fica para a próxima verificação'); break }
      if (i) await aguardar(1100, undefined, { signal }).catch(() => {})
      try {
        const bytes = await guardarUm(db, chave, identificador, d, espaco, signal)
        if (bytes === null) r.iguais++
        else { r.novos++; r.bytes += bytes }
      } catch (e) { r.erros.push(`${d.titulo}: ${texto(e)}`) }
    }
    for (const x of plano.retirar) {
      const feito = await db.from('licitacao_documentos_guardados').update({ retirado_em: x.quando }).eq('id', x.id)
      if (feito.error) r.erros.push(`marcar retirado: ${feito.error.message}`)
      else r.retirados++
    }
  } catch (e) { r.erros.push(texto(e)) }
  await db.from('licitacao_guardas').update({ verificada_em: new Date().toISOString(), erro: r.erros.length ? r.erros.join('; ').slice(0, 500) : null }).eq('chave', chave)
  return r
}

/**
 * Coleta diária: verifica as licitações guardadas há mais de 20 h sem verificação, as mais antigas
 * primeiro, até `limite` ou o fim do tempo. Antes da 0047 não há guardas: retorna sem fazer nada.
 */
export async function atualizarGuardas(db: SupabaseClient, signal: AbortSignal, limite = 15) {
  const resultado = { verificadas: 0, novos: 0, bytes: 0, falhas: 0 }
  const corte = new Date(Date.now() - 20 * 3600_000).toISOString()
  const { data, error } = await db.from('licitacao_guardas').select('chave')
    .or(`verificada_em.is.null,verificada_em.lt.${corte}`).order('verificada_em', { ascending: true, nullsFirst: true }).limit(limite)
  if (error) {
    if (['42P01', 'PGRST205'].includes(error.code ?? '')) return resultado
    throw error
  }
  for (const { chave } of data ?? []) {
    if (signal.aborted) break
    const r = await verificarGuarda(db, chave as string, signal)
    resultado.verificadas++; resultado.novos += r.novos; resultado.bytes += r.bytes
    if (r.erros.length) resultado.falhas++
  }
  return resultado
}
