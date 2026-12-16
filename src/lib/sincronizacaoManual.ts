import type { SupabaseClient } from '@supabase/supabase-js'
import { sincronizarFonte, type Fonte } from './coletasComplementares'

// 1.033 · Sincronização manual de uma fonte, pedida por admin ou gestor.
// Usa o mesmo executor com cursor do cron: retoma a execução pendente, se houver.
// O pedido fica registrado em licitacao_sincronizacoes (migração 0039).

export const FONTES_SINCRONIZAVEIS: readonly Fonte[] = ['PNCP', 'Compras.gov.br', 'TCE-RJ']

export type ResultadoSincronizacao = 'concluída' | 'já concluída hoje' | 'outra execução avançou' | 'recusada' | 'erro'

export interface RespostaSincronizacao {
  resultado: ResultadoSincronizacao
  mensagem: string
}

const MENSAGENS: Record<string, string> = {
  'concluída': 'Coleta concluída.',
  'já concluída hoje': 'A coleta de hoje desta fonte já foi concluída. A próxima roda no cron de amanhã.',
  'outra execução avançou': 'Outra execução avançou a coleta ao mesmo tempo. Confira a situação atualizada.',
}

/**
 * `db` precisa da chave de serviço. `usuarioId` é quem pediu, já conferido como admin ou gestor.
 * `referencia` é a data de hoje em Brasília (AAAA-MM-DD), a mesma usada pelo cron.
 */
export async function sincronizarManual(db: SupabaseClient, fonte: Fonte, usuarioId: string, referencia: string): Promise<RespostaSincronizacao> {
  const aberto = await db.rpc('licitacao_abrir_sincronizacao', { p_fonte: fonte, p_usuario: usuarioId })
  if (aberto.error) {
    if (aberto.error.code === '55P03') return { resultado: 'recusada', mensagem: aberto.error.message }
    throw new Error('Não foi possível registrar o pedido de sincronização.')
  }
  const id = aberto.data as number
  const fechar = (resultado: string, erro?: string) =>
    db.rpc('licitacao_fechar_sincronizacao', { p_id: id, p_resultado: resultado, p_erro: erro ?? null })

  try {
    const { estado } = await sincronizarFonte(db, fonte, referencia)
    // O executor responde "já iniciada" quando a execução do dia já existe e foi concluída.
    const resultado = estado === 'já iniciada' ? 'já concluída hoje' : estado
    await fechar(resultado)
    return { resultado: resultado as ResultadoSincronizacao, mensagem: MENSAGENS[resultado] ?? resultado }
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : 'Falha desconhecida.'
    await fechar('erro', mensagem)
    return { resultado: 'erro', mensagem: `A coleta parou: ${mensagem} O que já foi confirmado está salvo; uma nova tentativa continua de onde parou.` }
  }
}
