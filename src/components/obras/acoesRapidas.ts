import type { ObraTab } from './areasObra'

// Ações rápidas do topo da obra (OB1.07 do PLANO.obras.md, A4): o botão "+ Novo" abre o
// formulário que já existe (RDO, pagamento, boletim de medição, decisão para o cliente) sem
// trocar de subaba, e a subaba aberta recarrega se mostra o que foi gravado.
// Tudo aqui é puro e testado em scripts/testes-obras/teste-acoes.ts. O menu é o MenuNovo.tsx;
// os formulários ficam em FormulariosRapidos.tsx.

export type AcaoRapida = 'diario' | 'pagamento' | 'medicao' | 'decisao'

export type DefinicaoAcao = {
  id: AcaoRapida
  nome: string
  /** O que a ação abre (a linha de baixo no menu). */
  detalhe: string
  /** Mostra dinheiro ou fala com o cliente: só o admin (D3; a OB1.08 faz o mesmo na obra toda). */
  soAdmin: boolean
}

export const ACOES_RAPIDAS: readonly DefinicaoAcao[] = [
  { id: 'diario', nome: 'Diário de hoje', detalhe: 'O RDO de hoje: abre o que já existe ou cria um novo', soAdmin: false },
  { id: 'pagamento', nome: 'Pagamento', detalhe: 'Escolha o item do Custo Real', soAdmin: true },
  { id: 'medicao', nome: 'Medição', detalhe: 'Novo boletim de medição', soAdmin: true },
  { id: 'decisao', nome: 'Decisão para o cliente', detalhe: 'Vai para o painel do cliente', soAdmin: true },
]

/** As ações que o papel vê. Papel ainda não lido (null): só as que não mostram valores. */
export function acoesDoPapel(papel: string | null): DefinicaoAcao[] {
  return ACOES_RAPIDAS.filter(a => !a.soAdmin || papel === 'admin')
}

export type ContextoDasAcoes = {
  /** Planilha de Venda fechada (libera as medições). null = ainda lendo. */
  vendaFechada: boolean | null
  /** Custo Real liberado para lançar pagamentos. null = ainda lendo. */
  custoRealLiberado: boolean | null
}

/**
 * As duas condições, pelos cabeçalhos das planilhas (getPlanilhasStatus, uma consulta leve):
 * a Venda fechada, como no getContratoMedicao, e o Custo Real liberado, como no CustoRealTab.
 * Sem o cabeçalho do Custo Real (obra de antes da 0001), ele fica aberto, como lá.
 */
export function contextoDasPlanilhas(
  planilhas: readonly { tipo: string; status: string }[],
): { vendaFechada: boolean; custoRealLiberado: boolean } {
  const venda = planilhas.find(p => p.tipo === 'venda')
  const real = planilhas.find(p => p.tipo === 'custo_real')
  return { vendaFechada: venda?.status === 'fechada', custoRealLiberado: real ? real.status === 'liberada' : true }
}

/** Por que a ação está desligada agora (texto do menu), ou null se ela pode ser usada. */
export function motivoParaDesligar(acao: AcaoRapida, c: ContextoDasAcoes): string | null {
  if (acao === 'medicao') {
    if (c.vendaFechada === null) return 'Conferindo a Planilha de Venda…'
    if (!c.vendaFechada) return 'Feche a Planilha de Venda (Orçamento › Venda) para medir'
  }
  if (acao === 'pagamento') {
    if (c.custoRealLiberado === null) return 'Conferindo o Custo Real…'
    if (!c.custoRealLiberado) return 'O Custo Real abre quando o Custo Planejado é aprovado'
  }
  return null
}

/**
 * Subabas que mostram o que cada ação grava. Se a subaba aberta está na lista, ela recarrega
 * quando o formulário fecha. A Obra Aberta lista os diários e as decisões e mostra os avisos ao
 * cliente, que o banco cria ao gravar diário, medição e decisão (gatilhos da 0055); pagamento
 * não aparece nela.
 */
export const ABAS_AFETADAS: Readonly<Record<AcaoRapida, readonly ObraTab[]>> = {
  diario: ['diario', 'obra-aberta'],
  pagamento: ['custo-real', 'financeiro', 'painel'],
  medicao: ['medicoes', 'financeiro', 'painel', 'obra-aberta'],
  decisao: ['obra-aberta'],
}

export function recarregaAba(acao: AcaoRapida, aba: ObraTab): boolean {
  return ABAS_AFETADAS[acao].includes(aba)
}

/**
 * "Diário de hoje": se a obra já tem RDO com a data de hoje, abre esse para editar (um RDO por
 * dia); senão, um novo com o número seguinte ao maior que existe.
 */
export function escolherDiario<T>(ultimoNumero: number | null, deHoje: T | null): { inicial: T | null; numero: number } {
  return { inicial: deHoje, numero: (ultimoNumero ?? 0) + 1 }
}

// ── Abrir pelo endereço ──────────────────────────────────────────────────────────
// A busca rápida (A2) leva a "/admin/obras/<id>?aba=diario&abrir=diario": a página abre o
// formulário e tira o `abrir` do endereço, para o F5 e o "voltar" não abrirem de novo.

export const PARAM_ABRIR = 'abrir'

/** Subaba onde cada ação mora (o link da busca leva para ela). */
export const ABA_DA_ACAO: Readonly<Record<AcaoRapida, ObraTab>> = {
  diario: 'diario',
  pagamento: 'custo-real',
  medicao: 'medicoes',
  decisao: 'obra-aberta',
}

const IDS = new Set<string>(ACOES_RAPIDAS.map(a => a.id))

export function acaoDaUrl(valor: string | null): AcaoRapida | null {
  return valor !== null && IDS.has(valor) ? (valor as AcaoRapida) : null
}

/** O mesmo `search` sem o `abrir` ("" se não sobra nada), com os outros parâmetros na ordem. */
export function semAbrir(search: string): string {
  const p = new URLSearchParams(search)
  p.delete(PARAM_ABRIR)
  const resto = p.toString()
  return resto ? `?${resto}` : ''
}

export function linkDaAcao(obraId: string, acao: AcaoRapida): string {
  return `/admin/obras/${encodeURIComponent(obraId)}?aba=${ABA_DA_ACAO[acao]}&${PARAM_ABRIR}=${acao}`
}
