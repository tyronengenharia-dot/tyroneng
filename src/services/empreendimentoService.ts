// Empreendimentos próprios e estudo de viabilidade (item 7.03, migration 0065).
// Só admin lê e grava (RLS). O cálculo fica em src/lib/viabilidade.ts.
import { supabase } from '@/lib/supabaseClient'
import { lerTudo } from '@/lib/lerTudo'
import { curvaDoCronograma, type Premissas, type Resultado } from '@/lib/viabilidade'
import { getResumoFinanceiroObra } from '@/services/financeiroObraService'

export type TipoEmpreendimento = 'casas' | 'apartamentos' | 'salas' | 'lotes' | 'outro'
export type StatusEmpreendimento = 'estudo' | 'aprovado' | 'em_obra' | 'vendendo' | 'concluido' | 'descartado'

export const TIPOS_EMPREENDIMENTO: { value: TipoEmpreendimento; label: string }[] = [
  { value: 'casas', label: 'Casas' },
  { value: 'apartamentos', label: 'Apartamentos' },
  { value: 'salas', label: 'Salas comerciais' },
  { value: 'lotes', label: 'Lotes' },
  { value: 'outro', label: 'Outro' },
]
export const STATUS_EMPREENDIMENTO: { value: StatusEmpreendimento; label: string; cor: string }[] = [
  { value: 'estudo', label: 'Em estudo', cor: 'bg-white/10 text-white/70' },
  { value: 'aprovado', label: 'Aprovado', cor: 'bg-blue-500/15 text-blue-300' },
  { value: 'em_obra', label: 'Em obra', cor: 'bg-amber-500/15 text-amber-300' },
  { value: 'vendendo', label: 'Vendendo', cor: 'bg-violet-500/15 text-violet-300' },
  { value: 'concluido', label: 'Concluído', cor: 'bg-green-500/15 text-green-300' },
  { value: 'descartado', label: 'Descartado', cor: 'bg-red-500/10 text-red-300/80' },
]

/** Resumo congelado na aprovação (sem o fluxo mês a mês). */
export type ResultadoAprovado = Pick<
  Resultado,
  'vgv' | 'custoObra' | 'totais' | 'lucro' | 'margemVgv' | 'tirAnual' | 'vpl' | 'exposicaoMax' | 'mesExposicaoMax' | 'payback' | 'mesEntrega' | 'mesFim'
>

export type Empreendimento = {
  id: string
  nome: string
  local: string | null
  tipo: TipoEmpreendimento
  unidades: number | null
  status: StatusEmpreendimento
  obra_id: string | null
  premissas: Partial<Premissas>
  premissas_aprovadas: Partial<Premissas> | null
  resultado_aprovado: ResultadoAprovado | null
  aprovado_em: string | null
  observacoes: string | null
  criado_em: string
  atualizado_em: string
}

export type Leitura<T> = { ok: true; dados: T } | { ok: false; semMigracao: boolean; erro: string }

const semTabela = (code?: string) => code === '42P01' || code === 'PGRST205'

export async function listarEmpreendimentos(): Promise<Leitura<Empreendimento[]>> {
  const { data, error } = await supabase.from('empreendimentos').select('*').order('atualizado_em', { ascending: false })
  if (error) return { ok: false, semMigracao: semTabela(error.code), erro: error.message }
  return { ok: true, dados: (data ?? []) as Empreendimento[] }
}

export async function lerEmpreendimento(id: string): Promise<Leitura<Empreendimento | null>> {
  const { data, error } = await supabase.from('empreendimentos').select('*').eq('id', id).maybeSingle()
  if (error) return { ok: false, semMigracao: semTabela(error.code), erro: error.message }
  return { ok: true, dados: (data as Empreendimento) ?? null }
}

export async function criarEmpreendimento(dados: {
  nome: string
  tipo: TipoEmpreendimento
  local?: string | null
  unidades?: number | null
  premissas: Premissas
}): Promise<{ id: string } | { erro: string }> {
  const { data, error } = await supabase.from('empreendimentos').insert(dados).select('id').single()
  if (error || !data) return { erro: semTabela(error?.code) ? 'Falta aplicar a migration 0065.' : (error?.message ?? 'Erro ao criar') }
  return { id: data.id }
}

export async function salvarEmpreendimento(
  id: string,
  dados: Partial<Omit<Empreendimento, 'id' | 'criado_em' | 'atualizado_em' | 'aprovado_em'>>,
): Promise<string | null> {
  const { error } = await supabase.from('empreendimentos').update(dados).eq('id', id)
  return error ? error.message : null
}

export async function apagarEmpreendimento(id: string): Promise<string | null> {
  const { error } = await supabase.from('empreendimentos').delete().eq('id', id)
  return error ? error.message : null
}

export type DadosDaObra = {
  /** Soma do Custo Planejado (quantidade × valor unitário) */
  orcamento: number
  /** Pesos mensais do cronograma (etapas) e quantos meses ocupa */
  curva: { pesos: number[]; meses: number; inicio: string } | null
  /** Do financeiro da obra (Custo Real + medições + rateios) */
  gastoPago: number
  aPagar: number
}

/** Orçamento, curva e realizado de várias obras de uma vez (lista e estudo). */
export async function dadosDasObras(ids: string[], comRealizado = false): Promise<Map<string, DadosDaObra>> {
  const mapa = new Map<string, DadosDaObra>()
  if (!ids.length) return mapa
  const [itens, etapas] = await Promise.all([
    // Várias obras juntas passam fácil de 1000 itens: lê em páginas (OB0.09).
    lerTudo((de, ate) =>
      supabase.from('planilha_itens').select('obra_id, quantidade, valor_unitario', { count: 'exact' })
        .in('obra_id', ids).eq('tipo', 'custo_planejado').order('id', { ascending: true }).range(de, ate)),
    lerTudo((de, ate) =>
      supabase.from('etapas').select('obra_id, data_inicio, data_fim, valor', { count: 'exact' })
        .in('obra_id', ids).order('id', { ascending: true }).range(de, ate)),
  ])
  for (const id of ids) {
    const orcamento = (itens.data ?? [])
      .filter(i => i.obra_id === id)
      .reduce((a, i) => a + (Number(i.quantidade) || 0) * (Number(i.valor_unitario) || 0), 0)
    const das = (etapas.data ?? []).filter(e => e.obra_id === id)
    const c = curvaDoCronograma(das)
    const inicio = das.map(e => e.data_inicio).filter(Boolean).sort()[0] ?? ''
    mapa.set(id, { orcamento, curva: c ? { ...c, inicio: inicio.slice(0, 7) } : null, gastoPago: 0, aPagar: 0 })
  }
  if (comRealizado) {
    await Promise.all(
      ids.map(async id => {
        const r = await getResumoFinanceiroObra(id)
        const d = mapa.get(id)!
        d.gastoPago = r.despesaRealizada
        d.aPagar = r.aPagar
      }),
    )
  }
  return mapa
}

export async function listarObrasParaVinculo(): Promise<{ id: string; name: string }[]> {
  const { data } = await supabase.from('obras').select('id, name').order('name')
  return (data ?? []) as { id: string; name: string }[]
}
