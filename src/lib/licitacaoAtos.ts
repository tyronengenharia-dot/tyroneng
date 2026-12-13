// 1.039 · Ato oficial de cada evento de alteração, lido do histórico do PNCP.
// O banco gera os eventos ao gravar versões (0041); aqui, ao fim da coleta do PNCP, cada evento
// recente sem ato consulta /orgaos/{cnpj}/compras/{ano}/{sequencial}/historico e guarda a
// retificação da contratação (data, justificativa, sistema) e os documentos incluídos ou
// excluídos na janela entre a versão anterior e a nova.
import type { SupabaseClient } from '@supabase/supabase-js'
import { setTimeout as aguardar } from 'node:timers/promises'
import { buscarPncp } from './pncp'

export interface DocumentoAto { acao: string; tipo: string | null; titulo: string | null; url: string | null }
export interface AtoOficial {
  data: string
  tipo: string
  justificativa: string | null
  sistema: string | null
  documentos: DocumentoAto[]
}

/** Controle PNCP: CNPJ-1-SEQUENCIAL/ANO. */
const CONTROLE = /^(\d{14})-\d-(\d{1,6})\/(\d{4})$/
const DOIS_MINUTOS = 2 * 60_000

export function controlePncp(identificador: string) {
  const m = CONTROLE.exec(identificador)
  return m ? { cnpj: m[1], sequencial: Number(m[2]), ano: Number(m[3]) } : null
}

/** Instante de um texto do PNCP (horário de Brasília sem fuso) ou do banco (com fuso). */
function instante(texto: unknown) {
  if (typeof texto !== 'string') return null
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}(?::?\d{2})?)?$/.exec(texto)
  if (!m) return null
  const fuso = !m[3] ? '-03:00' : m[3] === 'Z' ? 'Z' : /^[+-]\d{2}$/.test(m[3]) ? m[3] + ':00' : m[3]
  const t = Date.parse(`${m[1]}T${m[2]}${fuso}`)
  return Number.isNaN(t) ? null : t
}
const textoCurto = (valor: unknown, limite: number) =>
  typeof valor === 'string' && valor.trim() ? valor.trim().slice(0, limite) : null

/**
 * Escolhe, no histórico, o ato publicado entre a atualização anterior e a nova (com 2 min de folga).
 * Sem a anterior (versão gravada antes de 1.055, sem data da fonte), olha 15 dias antes da nova.
 * Documentos entram se publicados até 1 dia antes do ato escolhido: a troca de edital acompanha a
 * retificação, e a janela larga não traz os documentos originais do certame.
 * Devolve {} quando o histórico não tem ato na janela.
 */
export function escolherAto(historico: unknown[], antes: string | null, depois: string | null,
  compra: { cnpj: string; ano: number; sequencial: number }): AtoOficial | Record<string, never> {
  const fim = (instante(depois) ?? Date.now()) + DOIS_MINUTOS
  const inicio = instante(antes) ?? fim - 15 * 24 * 3600_000 - DOIS_MINUTOS
  const eventos = historico.flatMap(e => {
    if (!e || typeof e !== 'object') return []
    const r = e as Record<string, unknown>
    const quando = instante(r.logManutencaoDataInclusao)
    return quando !== null && quando > inicio && quando <= fim ? [{ r, quando }] : []
  }).sort((a, b) => a.quando - b.quando)
  // Categoria 1: a contratação; tipo 0 é a inclusão original, que não é ato de alteração.
  const contratacao = eventos.filter(e => e.r.categoriaLogManutencao === 1 && e.r.tipoLogManutencao !== 0).at(-1)
  const docs = eventos.filter(e => e.r.categoriaLogManutencao === 6)
  const ancora = (contratacao ?? docs.at(-1))?.quando ?? fim
  const documentos: DocumentoAto[] = docs.filter(e => e.quando >= ancora - 24 * 3600_000).slice(-20).map(e => ({
    acao: textoCurto(e.r.tipoLogManutencaoNome, 40) ?? 'Alteração',
    tipo: textoCurto(e.r.documentoTipo, 120),
    titulo: textoCurto(e.r.documentoTitulo, 300),
    url: e.r.tipoLogManutencao === 0 && Number.isInteger(e.r.documentoSequencial)
      ? `https://pncp.gov.br/pncp-api/v1/orgaos/${compra.cnpj}/compras/${compra.ano}/${compra.sequencial}/arquivos/${e.r.documentoSequencial}`
      : null,
  }))
  const principal = contratacao ?? docs.at(-1)
  if (!principal) return {}
  return {
    data: String(principal.r.logManutencaoDataInclusao),
    tipo: contratacao ? textoCurto(contratacao.r.tipoLogManutencaoNome, 40) ?? 'Retificação' : 'Documento',
    justificativa: textoCurto(principal.r.justificativa, 2000)
      ?? textoCurto(eventos.findLast(e => textoCurto(e.r.justificativa, 1))?.r.justificativa, 2000),
    sistema: textoCurto(principal.r.usuarioNome, 200),
    documentos,
  }
}

/**
 * Busca o ato dos eventos recentes do PNCP ainda sem ato, até `limite` ou o fim do tempo da coleta.
 * Antes da migração 0041 não há eventos: retorna sem fazer nada. Uma falha num certame fica
 * registrada nele (até 3 tentativas) e não interrompe os outros nem a coleta.
 */
export async function completarAtosPncp(db: SupabaseClient, signal: AbortSignal, limite = 40) {
  const resultado = { consultados: 0, comAto: 0, falhas: 0 }
  const { data, error } = await db.rpc('licitacao_eventos_sem_ato', { p_limite: limite })
  if (error) {
    if (['42883', 'PGRST202'].includes(error.code ?? '')) return resultado
    throw error
  }
  const pendentes = (data ?? []) as { id: number; identificador: string; atualizada_antes: string | null; atualizada_fonte: string | null }[]
  // Versão sem data da fonte (gravada antes de 1.055): a janela termina quando a mudança foi observada.
  const semData = pendentes.filter(e => !e.atualizada_fonte).map(e => e.id)
  const observados = new Map<number, string>()
  if (semData.length) {
    const lidos = await db.from('licitacao_eventos').select('id,ocorrido_em').in('id', semData)
    if (lidos.error) throw lidos.error
    for (const l of lidos.data ?? []) observados.set(Number(l.id), String(l.ocorrido_em))
  }
  const historicos = new Map<string, unknown[]>()
  for (const evento of pendentes) {
    if (signal.aborted) break
    const compra = controlePncp(evento.identificador)
    try {
      let historico = historicos.get(evento.identificador)
      if (compra && !historico) {
        await aguardar(2100, undefined, { signal })
        const resposta = await buscarPncp(
          `https://pncp.gov.br/api/pncp/v1/orgaos/${compra.cnpj}/compras/${compra.ano}/${compra.sequencial}/historico`, signal)
        if (resposta.status === 204) historico = []
        else if (!resposta.ok) throw new Error(`O PNCP retornou HTTP ${resposta.status} no histórico.`)
        else {
          const json: unknown = await resposta.json()
          if (!Array.isArray(json)) throw new Error('Formato inesperado do histórico do PNCP.')
          historico = json
        }
        historicos.set(evento.identificador, historico)
      }
      const ato = compra ? escolherAto(historico ?? [], evento.atualizada_antes,
        evento.atualizada_fonte ?? observados.get(Number(evento.id)) ?? null, compra) : {}
      const salvo = await db.rpc('licitacao_registrar_ato', { p_id: evento.id, p_ato: ato })
      if (salvo.error) throw salvo.error
      resultado.consultados++
      if ('data' in ato) resultado.comAto++
    } catch (e) {
      if (signal.aborted) break
      resultado.falhas++
      const mensagem = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
      await db.rpc('licitacao_registrar_ato', { p_id: evento.id, p_ato: null, p_erro: mensagem })
    }
  }
  return resultado
}
