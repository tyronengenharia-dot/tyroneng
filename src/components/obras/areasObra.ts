import type { LucideIcon } from 'lucide-react'
import { Calculator, CalendarRange, Handshake, HardHat, LayoutDashboard, Wallet } from 'lucide-react'

// A obra em 6 áreas com subabas (OB1.05 do PLANO.obras.md, proposta A3, aprovada na D1).
// O id da subaba é o que vai no endereço (?aba=custo-real) e não muda: os links do e-mail de
// briefing, do painel do cliente, do aviso de chamado e da busca rápida dependem dele. Só o
// antigo `dashboard` virou `painel`, e o endereço antigo continua valendo (APELIDOS).
// Tudo aqui é puro e testado em scripts/testes-obras/teste-areas.ts.

export const IDS_DAS_ABAS = [
  'painel', 'financeiro', 'planejamento', 'medicoes', 'venda', 'custo-planejado', 'custo-real',
  'lista-compras', 'aditivos', 'memoria', 'equipe', 'documentos', 'diario', 'riscos', 'briefing',
  'obra-aberta', 'chamados', 'entrega',
] as const

export type ObraTab = (typeof IDS_DAS_ABAS)[number]

export type SubabaObra = {
  id: ObraTab
  nome: string
  /** Nome na barra antiga, quando era outro (a busca rápida também acha por ele). */
  antes?: string
  /** Nome na busca rápida, quando o da barra só faz sentido dentro da área. */
  nomeNaBusca?: string
}

export type AreaObra = { id: string; nome: string; icone: LucideIcon; abas: readonly SubabaObra[] }

export const AREAS_DA_OBRA = [
  { id: 'resumo', nome: 'Resumo', icone: LayoutDashboard, abas: [
    { id: 'painel', nome: 'Painel', antes: 'Dashboard' },
  ] },
  { id: 'orcamento', nome: 'Orçamento', icone: Calculator, abas: [
    { id: 'venda', nome: 'Venda', antes: 'Plan. Venda' },
    { id: 'custo-planejado', nome: 'Custo Planejado' },
    { id: 'memoria', nome: 'Memória de Cálculo' },
  ] },
  { id: 'planejamento', nome: 'Planejamento', icone: CalendarRange, abas: [
    { id: 'planejamento', nome: 'Cronograma', antes: 'Planejamento' },
    { id: 'lista-compras', nome: 'Lista de Compras' },
  ] },
  { id: 'execucao', nome: 'Execução', icone: HardHat, abas: [
    { id: 'diario', nome: 'Diário', antes: 'Diário de Obra' },
    { id: 'equipe', nome: 'Equipe' },
    { id: 'riscos', nome: 'Riscos' },
    { id: 'documentos', nome: 'Documentos', antes: 'Docs & Contratos' },
  ] },
  { id: 'financeiro', nome: 'Financeiro', icone: Wallet, abas: [
    { id: 'financeiro', nome: 'Resumo', antes: 'Financeiro', nomeNaBusca: 'Resumo financeiro' },
    { id: 'custo-real', nome: 'Custo Real' },
    { id: 'medicoes', nome: 'Medições' },
    { id: 'aditivos', nome: 'Aditivos' },
  ] },
  // Chamados (5.09 do Obra Aberta) chegou depois do estudo: é conversa com o cliente.
  { id: 'cliente', nome: 'Cliente', icone: Handshake, abas: [
    { id: 'briefing', nome: 'Briefing' },
    { id: 'obra-aberta', nome: 'Obra Aberta' },
    { id: 'chamados', nome: 'Chamados' },
    { id: 'entrega', nome: 'Entrega' },
  ] },
] as const satisfies readonly AreaObra[]

export type AreaId = (typeof AREAS_DA_OBRA)[number]['id']

/** Endereços antigos que continuam abrindo a subaba certa. */
export const APELIDOS: Readonly<Record<string, ObraTab>> = { dashboard: 'painel' }

const temChave = (objeto: object, chave: string) => Object.prototype.hasOwnProperty.call(objeto, chave)

/** A subaba pedida de fora (endereço, busca, lembrança), se existir; senão, null. */
export function abaDaObra(valor: string | null | undefined): ObraTab | null {
  if (!valor) return null
  if (temChave(APELIDOS, valor)) return APELIDOS[valor]
  return (IDS_DAS_ABAS as readonly string[]).includes(valor) ? (valor as ObraTab) : null
}

export function areaDaAba(aba: ObraTab): (typeof AREAS_DA_OBRA)[number] {
  return AREAS_DA_OBRA.find(a => a.abas.some(s => s.id === aba)) ?? AREAS_DA_OBRA[0]
}

/** O endereço atual com outra subaba, mantendo os outros parâmetros. */
export function comAba(search: string, aba: ObraTab): string {
  const p = new URLSearchParams(search)
  p.set('aba', aba)
  return `?${p}`
}

// ── Última subaba de cada obra (menu novo) ───────────────────────────────────────
// Fica no navegador (preferência de tela, não dado da empresa), numa chave só:
// { "<id da obra>": { "ultima": "custo-real", "porArea": { "financeiro": "custo-real" } } }.
// Guarda as obras abertas por último; a mais antiga sai quando passa do limite.

export const CHAVE_ABAS_DA_OBRA = 'tyron:obra-abas'
export const LIMITE_DE_OBRAS_LEMBRADAS = 30

export type Lembranca = { ultima: ObraTab | null; porArea: Partial<Record<AreaId, ObraTab>> }

type Guardado = Record<string, { ultima?: unknown; porArea?: Record<string, unknown> }>

function lerGuardado(json: string | null): Guardado {
  if (!json) return {}
  try {
    const v: unknown = JSON.parse(json)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Guardado) : {}
  } catch {
    return {}
  }
}

/** O que ficou guardado desta obra, só com subabas que existem e nas áreas certas. */
export function lerLembranca(json: string | null, obraId: string): Lembranca {
  const guardado = lerGuardado(json)
  const item = temChave(guardado, obraId) ? guardado[obraId] : undefined
  const porArea: Lembranca['porArea'] = {}
  if (item?.porArea && typeof item.porArea === 'object')
    for (const area of AREAS_DA_OBRA) {
      const aba = abaDaObra(typeof item.porArea[area.id] === 'string' ? (item.porArea[area.id] as string) : null)
      if (aba && areaDaAba(aba).id === area.id) porArea[area.id] = aba
    }
  return { ultima: abaDaObra(typeof item?.ultima === 'string' ? item.ultima : null), porArea }
}

/** O guardado com esta obra na subaba `aba` (e a obra passa a ser a mais recente). */
export function gravarLembranca(json: string | null, obraId: string, aba: ObraTab): string {
  const guardado = lerGuardado(json)
  const atual = lerLembranca(json, obraId)
  delete guardado[obraId]
  guardado[obraId] = { ultima: aba, porArea: { ...atual.porArea, [areaDaAba(aba).id]: aba } }
  const ids = Object.keys(guardado)
  for (const velho of ids.slice(0, Math.max(0, ids.length - LIMITE_DE_OBRAS_LEMBRADAS))) delete guardado[velho]
  return JSON.stringify(guardado)
}

/** Ao clicar numa área: a subaba usada por último nela, nesta obra; senão, a primeira. */
export function abaDaArea(areaId: AreaId, lembranca: Lembranca): ObraTab {
  const area = AREAS_DA_OBRA.find(a => a.id === areaId) ?? AREAS_DA_OBRA[0]
  return lembranca.porArea[area.id] ?? area.abas[0].id
}

/**
 * A subaba aberta: a do endereço; sem ela, no menu novo, a última usada nesta obra (A3); na
 * primeira vez, e na barra antiga, o Painel.
 */
export function abaAberta(daUrl: ObraTab | null, navV2: boolean, lembranca: Lembranca): ObraTab {
  return daUrl ?? (navV2 ? lembranca.ultima : null) ?? 'painel'
}

/**
 * O endereço precisa ser reescrito para mostrar a subaba aberta? Sim quando veio um nome antigo
 * ou estranho (?aba=dashboard) e, no menu novo, quando veio sem aba: assim "voltar", depois de
 * trocar de subaba, volta para a que estava aberta, e não para a lembrança já atualizada.
 */
export function precisaReescrever(bruta: string | null, navV2: boolean): boolean {
  if (bruta === null) return navV2
  return abaDaObra(bruta) !== bruta
}
