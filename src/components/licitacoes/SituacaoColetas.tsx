// 1.034 · Situação das coletas por fonte, lida de licitacao_coletas_situacao (migração 0038).
// Sem estado nem efeitos: serve a componentes de servidor (catálogo, dashboard) e ao monitor.
import type { ReactNode } from 'react'

export type EstadoColeta = 'em_dia' | 'em_andamento' | 'atrasada' | 'erro' | 'parada' | 'sem_coleta'

export interface SituacaoColeta {
  fonte: string
  estado: EstadoColeta
  ultima_conclusao: string | null
  ultima_referencia: string | null
  duracao_segundos: number | null
  defasagem_segundos: number | null
  ultima_paginas: number | null
  ultima_lidos: number | null
  ultima_inseridos: number | null
  ultima_alterados: number | null
  ultima_repetidos: number | null
  ultima_rejeitados: number | null
  ultima_ajustes: Record<string, number> | null
  pendente_referencia: string | null
  pendente_desde: string | null
  pendente_atualizada: string | null
  pendente_paginas: number | null
  pendente_lidos: number | null
  pendente_erro: string | null
  limite_horas: number
}

export const COLUNAS_SITUACAO = 'fonte,estado,ultima_conclusao,ultima_referencia,duracao_segundos,defasagem_segundos,' +
  'ultima_paginas,ultima_lidos,ultima_inseridos,ultima_alterados,ultima_repetidos,ultima_rejeitados,ultima_ajustes,' +
  'pendente_referencia,pendente_desde,pendente_atualizada,pendente_paginas,pendente_lidos,pendente_erro,limite_horas'

const ESTADOS: Record<EstadoColeta, { rotulo: string; cor: string }> = {
  em_dia: { rotulo: 'Em dia', cor: 'border-emerald-700 bg-emerald-950/40 text-emerald-200' },
  em_andamento: { rotulo: 'Em andamento', cor: 'border-blue-700 bg-blue-950/40 text-blue-200' },
  atrasada: { rotulo: 'Atrasada', cor: 'border-amber-700 bg-amber-950/40 text-amber-200' },
  parada: { rotulo: 'Parada', cor: 'border-red-700 bg-red-950/40 text-red-200' },
  erro: { rotulo: 'Com erro', cor: 'border-red-700 bg-red-950/40 text-red-200' },
  sem_coleta: { rotulo: 'Sem coleta', cor: 'border-zinc-700 bg-zinc-900 text-zinc-300' },
}

const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })

/** Duração legível: "45 s", "3 min", "2 h 10 min", "3 d 4 h". */
export function duracao(segundos: number | null) {
  if (segundos === null || !Number.isFinite(segundos)) return '—'
  const s = Math.max(0, Math.round(segundos))
  if (s < 60) return `${s} s`
  const min = Math.floor(s / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`
  const d = Math.floor(h / 24)
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`
}

function quando(instante: string | null) {
  return instante ? dataHora.format(new Date(instante)) : '—'
}

function resumo(s: SituacaoColeta) {
  if (s.estado === 'erro') return `Erro na execução de ${s.pendente_referencia}: ${s.pendente_erro?.replace(/\.$/, '')}`
  if (s.estado === 'parada') return `Execução de ${s.pendente_referencia} sem avanço desde ${quando(s.pendente_atualizada)}`
  if (s.estado === 'sem_coleta') return 'Nenhuma execução concluída'
  if (s.estado === 'em_andamento' && !s.ultima_conclusao) return `Primeira execução em andamento: ${s.pendente_paginas ?? 0} páginas`
  return `Atualizada há ${duracao(s.defasagem_segundos)}`
}

/** Quadro completo por fonte (catálogo). `acao` acrescenta um controle a cada cartão (o botão do 1.033). */
export function QuadroColetas({ situacoes, acao }: { situacoes: SituacaoColeta[]; acao?: (fonte: string) => ReactNode }) {
  return <div className="grid gap-3 md:grid-cols-3">{situacoes.map(s => {
    const estado = ESTADOS[s.estado] ?? ESTADOS.sem_coleta
    return <section key={s.fonte} aria-label={`Coleta ${s.fonte}`} className={`space-y-1 rounded-lg border p-4 text-sm ${estado.cor}`}>
      <p className="flex items-center justify-between gap-2"><strong>{s.fonte}</strong><span>{estado.rotulo}</span></p>
      <p>{resumo(s)}</p>
      {s.ultima_conclusao && <dl className="grid grid-cols-2 gap-x-3 text-xs text-zinc-300">
        <dt>Última conclusão</dt><dd>{quando(s.ultima_conclusao)}</dd>
        <dt>Duração</dt><dd>{duracao(s.duracao_segundos)}</dd>
        <dt>Registros lidos</dt><dd>{s.ultima_lidos?.toLocaleString('pt-BR') ?? '—'} em {s.ultima_paginas ?? '—'} páginas</dd>
        {s.ultima_inseridos !== null && <><dt>Novos · alterados</dt><dd>{s.ultima_inseridos} · {s.ultima_alterados}</dd></>}
      </dl>}
      {s.pendente_desde && s.estado !== 'erro' && s.estado !== 'parada' &&
        <p className="text-xs text-zinc-300">Execução de {s.pendente_referencia} em andamento: {s.pendente_paginas} páginas desde {quando(s.pendente_desde)}</p>}
      {acao?.(s.fonte)}
    </section>
  })}</div>
}

/** Aviso compacto quando alguma fonte não está em dia (dashboard e monitor). Nada aparece se todas estão. */
export function AvisoColetas({ situacoes, fontes }: { situacoes: SituacaoColeta[]; fontes?: string[] }) {
  const problemas = situacoes.filter(s => (!fontes || fontes.includes(s.fonte)) && s.estado !== 'em_dia' && s.estado !== 'em_andamento')
  if (!problemas.length) return null
  return <div role="alert" className="space-y-1 rounded-lg border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100">
    {problemas.map(s => <p key={s.fonte}><strong>{s.fonte}</strong> · {ESTADOS[s.estado]?.rotulo ?? s.estado}: {resumo(s)}.</p>)}
    <p className="text-xs text-amber-200/80">Os dados podem estar desatualizados. Detalhes em Catálogo → Situação das coletas.</p>
  </div>
}
