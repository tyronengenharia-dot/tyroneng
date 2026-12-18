import { dia } from '@/lib/painel/calculos'
import { fmtDate, fmtDateShort } from '@/lib/utils'
import type { ObraStatus } from '@/types'

// Prazo do topo da obra em dias (OB1.06 do PLANO.obras.md, A4): "faltam 42 dias", "atrasada 9 dias".
// Conta pelo prazo do cadastro (end_date), em dias de calendário. "hoje" vem de fora, como
// 'AAAA-MM-DD' no fuso do Rio (hojeISO, de src/lib/painel/calculos.ts), para a conta ser pura.
// Teste: scripts/testes-obras/teste-prazo.ts.

export type TomDoPrazo = 'neutro' | 'alerta' | 'atraso'
export type PrazoDaObra = { texto: string; tom: TomDoPrazo; detalhe: string }

/** A partir de quantos dias antes do fim o prazo passa a chamar atenção. */
export const DIAS_DE_ALERTA = 7

type ObraComDatas = { status: ObraStatus; start_date: string | null; end_date?: string | null }

const UM_DIA = 86_400_000
const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`

/** Dias de "hoje" até a data (negativo: já passou). null se alguma data não for 'AAAA-MM-DD'. */
function diasAte(hoje: string, data: string | null | undefined): number | null {
  const a = dia(hoje)
  const b = dia(data)
  return a == null || b == null ? null : Math.round((b - a) / UM_DIA)
}

/**
 * O que o topo mostra sobre o prazo, conforme a situação:
 * - concluída ou cancelada: nada (o selo da situação já diz);
 * - em orçamento: só o início previsto, sem contagem (as datas ainda não valem);
 * - a iniciar, com início: quantos dias faltam para começar, ou o atraso no começo;
 * - nos outros casos: quantos dias faltam para o prazo, ou quantos de atraso.
 */
export function prazoDaObra(obra: ObraComDatas, hoje: string): PrazoDaObra | null {
  const inicio = obra.start_date
  const fim = obra.end_date ?? null
  const detalhe = [dia(fim) != null && `Prazo: ${fmtDate(fim!)}`, dia(inicio) != null && `Início: ${fmtDate(inicio!)}`]
    .filter(Boolean)
    .join(' · ')

  if (obra.status === 'concluida' || obra.status === 'cancelada') return null

  if (obra.status === 'orcamento') {
    return dia(inicio) != null ? { texto: `início previsto ${fmtDateShort(inicio!)}`, tom: 'neutro', detalhe } : null
  }

  const paraComecar = obra.status === 'a_iniciar' ? diasAte(hoje, inicio) : null
  if (paraComecar != null) {
    if (paraComecar > 1) return { texto: `começa em ${paraComecar} dias`, tom: 'neutro', detalhe }
    if (paraComecar === 1) return { texto: 'começa amanhã', tom: 'neutro', detalhe }
    if (paraComecar === 0) return { texto: 'começa hoje', tom: 'neutro', detalhe }
    return { texto: `início atrasado ${dias(-paraComecar)}`, tom: 'alerta', detalhe }
  }

  const resta = diasAte(hoje, fim)
  if (resta == null) return { texto: 'sem prazo', tom: 'neutro', detalhe: detalhe || 'Sem prazo no cadastro da obra' }
  if (resta > 1) return { texto: `faltam ${resta} dias`, tom: resta <= DIAS_DE_ALERTA ? 'alerta' : 'neutro', detalhe }
  if (resta === 1) return { texto: 'falta 1 dia', tom: 'alerta', detalhe }
  if (resta === 0) return { texto: 'termina hoje', tom: 'alerta', detalhe }
  return { texto: `atrasada ${dias(-resta)}`, tom: 'atraso', detalhe }
}
