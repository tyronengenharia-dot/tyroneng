// Texto da notificação no celular (item 5.06). Os dados vêm de
// painel_push_pendentes (migration 0060). Mostra só o assunto, sem valores: a
// tela bloqueada pode ser vista por outras pessoas.

export type PendenciaPush = {
  obra_id: string
  obra_nome: string
  avisos: string[]
  decisoes: string[]
  diarios: number
  fotos: number
  medicoes: number
  pagamentos: number
  aparelhos: { id: string; endpoint: string; p256dh: string; auth: string }[]
}

/** O que vai dentro do push. O service worker (public/painel/sw.js) lê t, b, u e tag. */
export type DadosPush = { t: string; b: string; u: string; tag: string }

const corta = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios.replace('#', String(n)))

export function montarPush(p: PendenciaPush): { dados: DadosPush; urgente: boolean } | null {
  const obra = `/painel/obra/${p.obra_id}`
  const linhas: string[] = []
  let destino: string | null = null

  if (p.decisoes.length) {
    linhas.push(p.decisoes.length === 1 ? `Decisão aguardando você: ${corta(p.decisoes[0], 70)}` : `${p.decisoes.length} decisões aguardando você`)
    destino = `${obra}/decisoes`
  }
  if (p.diarios > 0) {
    const fotos = p.fotos > 0 ? ` com ${plural(p.fotos, '1 foto', '# fotos')}` : ''
    linhas.push(`${plural(p.diarios, 'Novo registro no diário', '# registros novos no diário')}${fotos}`)
    destino ??= `${obra}/diario`
  }
  if (p.medicoes > 0) {
    linhas.push(plural(p.medicoes, 'Medição aprovada', '# medições aprovadas'))
    destino ??= `${obra}/financeiro`
  }
  if (p.pagamentos > 0) {
    linhas.push(plural(p.pagamentos, 'Pagamento registrado', '# pagamentos registrados'))
    destino ??= `${obra}/financeiro`
  }
  if (!linhas.length || !destino) return null

  return {
    // Etiqueta única por lote: uma notificação nova não apaga a anterior ainda não lida
    // (uma decisão não some porque chegou um diário depois).
    dados: { t: corta(p.obra_nome || 'Sua obra', 60), b: linhas.join('\n'), u: destino, tag: `obra-${p.obra_id}-${p.avisos[0] ?? ''}` },
    urgente: p.decisoes.length > 0,
  }
}

export const PUSH_TESTE: Omit<DadosPush, 'u'> = {
  t: 'Obra Aberta',
  b: 'Tudo certo: os avisos da sua obra vão chegar neste aparelho.',
  tag: 'obra-aberta-teste',
}

/** Push automático só das 8h às 21h em Brasília (UTC−3, sem horário de verão desde 2019). */
export function horarioDeAvisar(agora = new Date()): boolean {
  const hora = (agora.getUTCHours() + 21) % 24
  return hora >= 8 && hora < 21
}
