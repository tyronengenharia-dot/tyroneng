// 2.102 · Relatório de participação, vitórias, perdas e desempenho de Minhas licitações. Turma = as
// licitações cadastradas no período (dia de Brasília do cadastro): todas as contas têm o mesmo
// denominador, explícito. O alcance no funil segue o Painel (2.028, licitacaoFunil.ts) e a taxa de
// sucesso o 2.020 (ganhas ÷ decididas; descartada não entra). Tudo vira tabelas (título, colunas tipadas
// e linhas) que a tela, o Excel e o PDF desenham igual. Sem acesso a banco.
import { alcanceDaLicitacao, movimentacoesPorLicitacao, type MovimentacaoFunil } from '@/lib/licitacaoFunil'
import { rotuloEtapa } from '@/lib/licitacaoKanban'
import { gerarXlsx, type ColunaXlsx, type CelulaXlsx } from '@/lib/xlsx'

export interface LicitacaoDesempenho {
  id: string; titulo: string; orgao: string | null; modalidade: string | null
  valor_estimado: number | string | null; valor_proposta?: number | string | null; valor_contratado?: number | string | null
  resultado_em?: string | null; created_at: string; etapa?: string | null; status?: string | null
}
export interface MovimentacaoDesempenho extends MovimentacaoFunil { motivo?: string | null; em?: string | null }
export interface CustoDesempenho { licitacao_id: string; categoria: string; valor: number | string; devolvida_em: string | null }

// ── Período ─────────────────────────────────────────────────────────────────
export type Periodo = '12m' | 'tudo' | `${number}`
export interface IntervaloPeriodo { periodo: Periodo; de: string | null; ate: string; rotulo: string }
/** "12m" (padrão: os últimos 12 meses até hoje), "tudo" ou um ano ("2026"). */
export function lerPeriodo(valor: string | string[] | null | undefined, hoje: string): IntervaloPeriodo {
  const v = Array.isArray(valor) ? valor[0] : valor
  if (v === 'tudo') return { periodo: 'tudo', de: null, ate: hoje, rotulo: 'Desde o início' }
  if (v && /^20\d{2}$/.test(v) && v <= hoje.slice(0, 4)) {
    return { periodo: v as Periodo, de: `${v}-01-01`, ate: v === hoje.slice(0, 4) ? hoje : `${v}-12-31`, rotulo: `Ano de ${v}` }
  }
  const [a, m, d] = hoje.split('-').map(Number)
  const de = new Date(Date.UTC(a, m - 1 - 12, d + 1)).toISOString().slice(0, 10)
  return { periodo: '12m', de, ate: hoje, rotulo: 'Últimos 12 meses' }
}
const dma = (iso: string) => iso.split('-').reverse().join('/')
export const descreverPeriodo = (p: IntervaloPeriodo) =>
  `${p.rotulo}: licitações cadastradas ${p.de ? `de ${dma(p.de)} a ${dma(p.ate)}` : `até ${dma(p.ate)}`}`
const diaBrasilia = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })
export const diaDoCadastro = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? null : diaBrasilia.format(t) }

// ── Tabelas ─────────────────────────────────────────────────────────────────
export type TipoCelula = 'texto' | 'numero' | 'moeda' | 'pct' | 'link'
export type Celula = string | number | null | { texto: string; url: string }
export interface TabelaRelatorio { id: string; titulo: string; colunas: { titulo: string; tipo: TipoCelula }[]; linhas: Celula[][]; nota?: string; vazio: string }

const num = (v: unknown) => { const n = Number(v); return v === null || v === undefined || v === '' || !Number.isFinite(n) ? null : n }
const positivo = (v: unknown) => { const n = num(v); return n !== null && n > 0 ? n : null }
const taxa = (a: number, b: number) => (b ? a / b : null)
const media = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null)

interface Linha {
  l: LicitacaoDesempenho; dia: string; etapa: string; preparacao: boolean; disputa: boolean
  resultado: 'ganhou' | 'perdeu' | 'descartada' | null; emAndamento: boolean; parada: string | null
  movs: MovimentacaoDesempenho[]
}
interface Contagem { cadastradas: number; enviadas: number; ganhas: number; perdidas: number; descartadas: number; contratado: number }
const vazia = (): Contagem => ({ cadastradas: 0, enviadas: 0, ganhas: 0, perdidas: 0, descartadas: 0, contratado: 0 })
function somar(c: Contagem, x: Linha) {
  c.cadastradas++
  if (x.disputa) c.enviadas++
  if (x.resultado === 'ganhou') { c.ganhas++; c.contratado += num(x.l.valor_contratado) ?? 0 }
  if (x.resultado === 'perdeu') c.perdidas++
  if (x.resultado === 'descartada') c.descartadas++
}

export interface ResumoDesempenho {
  cadastradas: number; decidiuParticipar: number; enviadas: number; ganhas: number; perdidas: number; descartadas: number; emAndamento: number
  decididas: number; taxaSucesso: number | null; taxaEnvio: number | null
  valorProposto: number; enviadasSemProposta: number; valorContratado: number; ganhasSemContrato: number
  custo: number; garantiasADevolver: number; custoPorVitoria: number | null
  diasAteResultado: number | null; comDiasAteResultado: number
  descontoGanhas: number | null; nDescontoGanhas: number; descontoPerdidas: number | null; nDescontoPerdidas: number
}
export interface Desempenho { periodo: IntervaloPeriodo; resumo: ResumoDesempenho; tabelas: TabelaRelatorio[] }

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const nomeMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`

export function montarDesempenho(licitacoes: LicitacaoDesempenho[], movimentacoes: MovimentacaoDesempenho[], custos: CustoDesempenho[], periodo: IntervaloPeriodo): Desempenho {
  const porLicitacao = movimentacoesPorLicitacao(movimentacoes) as Map<string, MovimentacaoDesempenho[]>
  const linhas: Linha[] = []
  for (const l of licitacoes) {
    const dia = diaDoCadastro(l.created_at)
    if (!dia || (periodo.de && dia < periodo.de) || dia > periodo.ate) continue
    const movs = porLicitacao.get(String(l.id)) ?? []
    const a = alcanceDaLicitacao(l, movs)
    const resultado = a.etapa === 'vencida' ? 'ganhou' : a.etapa === 'perdida' ? 'perdeu' : a.etapa === 'descartada' ? 'descartada' : null
    linhas.push({ l, dia, etapa: a.etapa, preparacao: a.preparacao, disputa: a.disputa, resultado, emAndamento: a.emAndamento, parada: a.parada, movs })
  }
  const ids = new Set(linhas.map(x => String(x.l.id)))
  const custosDaTurma = custos.filter(c => ids.has(String(c.licitacao_id)))

  // ── Resumo
  const ganhas = linhas.filter(x => x.resultado === 'ganhou'), perdidas = linhas.filter(x => x.resultado === 'perdeu')
  const enviadas = linhas.filter(x => x.disputa)
  const custo = custosDaTurma.filter(c => c.categoria !== 'garantia').reduce((s, c) => s + (num(c.valor) ?? 0), 0)
  const dias = [...ganhas, ...perdidas].flatMap(x => {
    const r = /^\d{4}-\d{2}-\d{2}/.test(x.l.resultado_em ?? '') ? x.l.resultado_em!.slice(0, 10) : null
    return r && r >= x.dia ? [(Date.parse(r) - Date.parse(x.dia)) / 864e5] : []
  })
  const desconto = (xs: Linha[]) => xs.flatMap(x => {
    const p = positivo(x.l.valor_proposta), e = positivo(x.l.valor_estimado)
    return p !== null && e !== null ? [1 - p / e] : []
  })
  const dG = desconto(ganhas), dP = desconto(perdidas)
  const resumo: ResumoDesempenho = {
    cadastradas: linhas.length, decidiuParticipar: linhas.filter(x => x.preparacao).length, enviadas: enviadas.length,
    ganhas: ganhas.length, perdidas: perdidas.length, descartadas: linhas.filter(x => x.resultado === 'descartada').length,
    emAndamento: linhas.filter(x => x.emAndamento).length,
    decididas: ganhas.length + perdidas.length, taxaSucesso: taxa(ganhas.length, ganhas.length + perdidas.length), taxaEnvio: taxa(enviadas.length, linhas.length),
    valorProposto: enviadas.reduce((s, x) => s + (positivo(x.l.valor_proposta) ?? 0), 0), enviadasSemProposta: enviadas.filter(x => positivo(x.l.valor_proposta) === null).length,
    valorContratado: ganhas.reduce((s, x) => s + (positivo(x.l.valor_contratado) ?? 0), 0), ganhasSemContrato: ganhas.filter(x => positivo(x.l.valor_contratado) === null).length,
    custo: Math.round(custo * 100) / 100,
    garantiasADevolver: Math.round(custosDaTurma.filter(c => c.categoria === 'garantia' && !c.devolvida_em).reduce((s, c) => s + (num(c.valor) ?? 0), 0) * 100) / 100,
    custoPorVitoria: ganhas.length ? Math.round((custo / ganhas.length) * 100) / 100 : null,
    diasAteResultado: media(dias), comDiasAteResultado: dias.length,
    descontoGanhas: media(dG), nDescontoGanhas: dG.length, descontoPerdidas: media(dP), nDescontoPerdidas: dP.length,
  }

  // ── Por mês do cadastro, por órgão e por modalidade
  const colunasGrupo = (primeira: string) => [
    { titulo: primeira, tipo: 'texto' as const }, { titulo: 'Cadastradas', tipo: 'numero' as const }, { titulo: 'Propostas enviadas', tipo: 'numero' as const },
    { titulo: 'Ganhas', tipo: 'numero' as const }, { titulo: 'Perdidas', tipo: 'numero' as const }, { titulo: 'Descartadas', tipo: 'numero' as const },
    { titulo: 'Taxa de sucesso', tipo: 'pct' as const }, { titulo: 'Valor contratado', tipo: 'moeda' as const },
  ]
  const linhaGrupo = (rotulo: string, c: Contagem): Celula[] =>
    [rotulo, c.cadastradas, c.enviadas, c.ganhas, c.perdidas, c.descartadas, taxa(c.ganhas, c.ganhas + c.perdidas), c.contratado]
  const agrupar = (chave: (x: Linha) => string, nome: (x: Linha) => string, vazio: string) => {
    const m = new Map<string, { c: Contagem; nomes: Map<string, number> }>()
    for (const x of linhas) {
      const k = chave(x)
      const g = m.get(k) ?? { c: vazia(), nomes: new Map() }
      somar(g.c, x); const n = nome(x); g.nomes.set(n, (g.nomes.get(n) ?? 0) + 1); m.set(k, g)
    }
    return [...m.entries()].map(([k, g]) => ({
      k, c: g.c, rotulo: k ? [...g.nomes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0] : vazio,
    })).sort((a, b) => (a.k === '') !== (b.k === '') ? (a.k === '' ? 1 : -1) : b.c.cadastradas - a.c.cadastradas || b.c.ganhas - a.c.ganhas || a.rotulo.localeCompare(b.rotulo))
  }
  const total = vazia(); for (const x of linhas) somar(total, x)
  const meses = agrupar(x => x.dia.slice(0, 7), x => x.dia.slice(0, 7), '').sort((a, b) => b.k.localeCompare(a.k))
  const orgaos = agrupar(x => (x.l.orgao ?? '').trim().toUpperCase(), x => (x.l.orgao ?? '').trim(), 'Órgão não informado')
  const modalidades = agrupar(x => (x.l.modalidade ?? '').trim().toUpperCase(), x => (x.l.modalidade ?? '').trim(), 'Modalidade não informada')

  // ── Perdas e descartes, com o motivo registrado ao mover no Kanban
  const fimDe = (x: Linha) => {
    const ultima = [...x.movs].reverse().find(m => m.para === x.etapa || m.para === (x.resultado === 'perdeu' ? 'perdida' : 'descartada'))
    const quando = (x.resultado === 'perdeu' && x.l.resultado_em ? x.l.resultado_em.slice(0, 10) : null) ?? (ultima?.em ? diaDoCadastro(ultima.em) : null)
    return { quando, motivo: ultima?.motivo?.trim() || null }
  }
  const perdas = linhas.filter(x => x.resultado === 'perdeu' || x.resultado === 'descartada').map(x => ({ x, ...fimDe(x) }))
    .sort((a, b) => (b.quando ?? '').localeCompare(a.quando ?? '') || a.x.l.titulo.localeCompare(b.x.l.titulo))
  const ROTULO_PARADA: Record<string, string> = { entrada: 'Entrada', analise: 'Análise', preparacao: 'Preparação', disputa: 'Disputa' }

  const tabelas: TabelaRelatorio[] = [
    {
      id: 'meses', titulo: 'Por mês do cadastro', colunas: colunasGrupo('Mês'), vazio: 'Nenhuma licitação cadastrada no período.',
      linhas: [...meses.map(g => linhaGrupo(nomeMes(g.k), g.c)), ...(meses.length ? [linhaGrupo('Total', total)] : [])],
      nota: 'Cada licitação conta no mês em que foi cadastrada, mesmo que o resultado tenha saído depois.',
    },
    {
      id: 'orgaos', titulo: 'Por órgão', colunas: colunasGrupo('Órgão'), vazio: 'Nenhuma licitação cadastrada no período.',
      linhas: [...orgaos.map(g => linhaGrupo(g.rotulo, g.c)), ...(orgaos.length ? [linhaGrupo('Total', total)] : [])],
    },
    {
      id: 'modalidades', titulo: 'Por modalidade', colunas: colunasGrupo('Modalidade'), vazio: 'Nenhuma licitação cadastrada no período.',
      linhas: [...modalidades.map(g => linhaGrupo(g.rotulo, g.c)), ...(modalidades.length ? [linhaGrupo('Total', total)] : [])],
    },
    {
      id: 'perdas', titulo: 'Perdas e descartes', vazio: 'Nenhuma licitação perdida ou descartada no período.',
      colunas: [{ titulo: 'Licitação', tipo: 'link' }, { titulo: 'Órgão', tipo: 'texto' }, { titulo: 'Resultado', tipo: 'texto' }, { titulo: 'Em', tipo: 'texto' },
        { titulo: 'Parou em', tipo: 'texto' }, { titulo: 'Proposta', tipo: 'moeda' }, { titulo: 'Motivo registrado', tipo: 'texto' }],
      linhas: perdas.map(({ x, quando, motivo }) => [
        { texto: x.l.titulo, url: `/admin/licitacao/${x.l.id}` }, x.l.orgao?.trim() || null, x.resultado === 'perdeu' ? 'Perdida' : 'Descartada',
        quando ? dma(quando) : null, x.resultado === 'descartada' ? ROTULO_PARADA[x.parada ?? 'analise'] : 'Disputa', positivo(x.l.valor_proposta), motivo ?? 'Sem motivo registrado',
      ]),
      nota: 'O motivo é o escrito ao mover a licitação para Perdida ou Descartada no Kanban.',
    },
    {
      id: 'licitacoes', titulo: 'Licitações do período', vazio: 'Nenhuma licitação cadastrada no período.',
      colunas: [{ titulo: 'Licitação', tipo: 'link' }, { titulo: 'Órgão', tipo: 'texto' }, { titulo: 'Cadastro', tipo: 'texto' }, { titulo: 'Etapa', tipo: 'texto' },
        { titulo: 'Estimado', tipo: 'moeda' }, { titulo: 'Proposta', tipo: 'moeda' }, { titulo: 'Contratado', tipo: 'moeda' }],
      linhas: [...linhas].sort((a, b) => b.dia.localeCompare(a.dia) || a.l.titulo.localeCompare(b.l.titulo)).map(x => [
        { texto: x.l.titulo, url: `/admin/licitacao/${x.l.id}` }, x.l.orgao?.trim() || null, dma(x.dia), rotuloEtapa(x.etapa),
        positivo(x.l.valor_estimado), positivo(x.l.valor_proposta), positivo(x.l.valor_contratado),
      ]),
    },
  ]
  return { periodo, resumo, tabelas }
}

// ── Textos ──────────────────────────────────────────────────────────────────
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
export const formatarCelula = (v: Celula, tipo: TipoCelula): string => {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'object') return v.texto
  if (tipo === 'moeda' && typeof v === 'number') return moeda.format(v)
  if (tipo === 'pct' && typeof v === 'number') return pct.format(v)
  if (tipo === 'numero' && typeof v === 'number') return v.toLocaleString('pt-BR')
  return String(v)
}

/** Indicadores do resumo, na ordem da tela; cada um com a explicação do denominador. */
export function indicadoresResumo(r: ResumoDesempenho): { rotulo: string; valor: string; explica: string }[] {
  const n = (x: number) => x.toLocaleString('pt-BR')
  const desconto = (d: number | null, q: number) => (d === null ? '—' : pct.format(d)) + (q ? ` (${n(q)})` : '')
  return [
    { rotulo: 'Cadastradas', valor: n(r.cadastradas), explica: 'Licitações cadastradas no período' },
    { rotulo: 'Decidiu participar', valor: n(r.decidiuParticipar), explica: 'Chegaram à preparação da proposta' },
    { rotulo: 'Propostas enviadas', valor: n(r.enviadas), explica: `${r.taxaEnvio === null ? '—' : pct.format(r.taxaEnvio)} das cadastradas` },
    { rotulo: 'Ganhas', valor: n(r.ganhas), explica: `Perdidas: ${n(r.perdidas)} · descartadas: ${n(r.descartadas)} · em andamento: ${n(r.emAndamento)}` },
    { rotulo: 'Taxa de sucesso', valor: r.taxaSucesso === null ? '—' : pct.format(r.taxaSucesso), explica: `${n(r.ganhas)} ganhas de ${n(r.decididas)} decididas (descartadas não entram)` },
    { rotulo: 'Valor proposto', valor: moeda.format(r.valorProposto), explica: r.enviadasSemProposta ? `${n(r.enviadasSemProposta)} enviadas sem valor da proposta` : 'Soma das propostas enviadas' },
    { rotulo: 'Valor contratado', valor: moeda.format(r.valorContratado), explica: r.ganhasSemContrato ? `${n(r.ganhasSemContrato)} ganhas sem valor contratado` : 'Soma das ganhas' },
    { rotulo: 'Custo de participação', valor: moeda.format(r.custo), explica: `Sem garantias${r.custoPorVitoria === null ? '' : ` · ${moeda.format(r.custoPorVitoria)} por vitória`}${r.garantiasADevolver ? ` · garantias a devolver: ${moeda.format(r.garantiasADevolver)}` : ''}` },
    { rotulo: 'Do cadastro ao resultado', valor: r.diasAteResultado === null ? '—' : `${Math.round(r.diasAteResultado).toLocaleString('pt-BR')} dias`, explica: `Média de ${n(r.comDiasAteResultado)} decididas com data do resultado` },
    { rotulo: 'Desconto nas ganhas', valor: r.descontoGanhas === null ? '—' : pct.format(r.descontoGanhas),
      explica: `Proposta abaixo do estimado, média de ${n(r.nDescontoGanhas)} com os dois valores · nas perdidas: ${desconto(r.descontoPerdidas, r.nDescontoPerdidas)}` },
  ]
}

export const ROTA_DESEMPENHO = '/admin/licitacao/monitoramento/relatorios/desempenho'
export const linkDesempenho = (p: Periodo) => (p === '12m' ? ROTA_DESEMPENHO : `${ROTA_DESEMPENHO}?periodo=${p}`)
export const nomeArquivoDesempenho = (p: Periodo, hoje: string, ext: 'xlsx' | 'pdf') => `relatorio-desempenho-${p === '12m' ? 'ultimos-12-meses' : p}-${hoje}.${ext}`

// ── Excel ───────────────────────────────────────────────────────────────────
const TIPO_XLSX: Record<TipoCelula, ColunaXlsx['tipo']> = { texto: 'texto', numero: 'numero', moeda: 'moeda', pct: 'numero', link: 'link' }
const brasilia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** Abas: Resumo (indicadores, período e data), uma por tabela (números tipados; taxa em %; links completos). */
export function gerarExcelDesempenho(d: Desempenho, origem: string, agora: Date): Uint8Array {
  const celula = (v: Celula, tipo: TipoCelula): CelulaXlsx =>
    v === null ? null : typeof v === 'object' ? { texto: v.texto, url: origem + v.url } : tipo === 'pct' && typeof v === 'number' ? Math.round(v * 1000) / 10 : v
  return gerarXlsx([
    {
      nome: 'Resumo', tabela: false,
      colunas: [{ titulo: 'Indicador', tipo: 'texto', largura: 28 }, { titulo: 'Valor', tipo: 'texto', largura: 30 }, { titulo: 'Como se conta', tipo: 'texto', largura: 90 }],
      linhas: [
        ['Período', descreverPeriodo(d.periodo), 'Turma: as licitações cadastradas no período; todas as contas usam essa turma'],
        ['Exportado em', brasilia.format(agora).replace(',', ''), 'Horário de Brasília'],
        ...indicadoresResumo(d.resumo).map(i => [i.rotulo, i.valor, i.explica]),
        ['Relatório na Central', { texto: 'Abrir o mesmo relatório', url: origem + linkDesempenho(d.periodo.periodo) }, ''],
      ],
    },
    ...d.tabelas.map(t => ({
      nome: t.titulo.slice(0, 31),
      colunas: t.colunas.map(c => ({ titulo: c.tipo === 'pct' ? `${c.titulo} (%)` : c.tipo === 'moeda' ? `${c.titulo} (R$)` : c.titulo, tipo: TIPO_XLSX[c.tipo],
        largura: c.tipo === 'link' ? 50 : c.tipo === 'texto' ? 30 : 16 })),
      linhas: t.linhas.map(l => l.map((v, i) => celula(v, t.colunas[i].tipo))),
    })),
  ])
}

// ── Dados do PDF (texto já formatado; o navegador só desenha) ───────────────
export interface DadosPdfDesempenho {
  periodo: string; geradoEm: string; origem: string; endereco: string; nomeArquivo: string
  indicadores: { rotulo: string; valor: string; explica: string }[]
  tabelas: { titulo: string; colunas: string[]; direita: boolean[]; linhas: { texto: string; url?: string }[][]; nota?: string; vazio: string }[]
}
export function dadosPdfDesempenho(d: Desempenho, origem: string, agora: Date, nomeArquivo: string): DadosPdfDesempenho {
  return {
    periodo: descreverPeriodo(d.periodo), geradoEm: agora.toISOString(), origem, endereco: linkDesempenho(d.periodo.periodo), nomeArquivo,
    indicadores: indicadoresResumo(d.resumo),
    tabelas: d.tabelas.map(t => ({
      titulo: t.titulo, colunas: t.colunas.map(c => c.titulo), direita: t.colunas.map(c => c.tipo === 'numero' || c.tipo === 'moeda' || c.tipo === 'pct'),
      linhas: t.linhas.map(l => l.map((v, i) => (v !== null && typeof v === 'object' ? { texto: v.texto, url: origem + v.url } : { texto: formatarCelula(v, t.colunas[i].tipo) }))),
      nota: t.nota, vazio: t.vazio,
    })),
  }
}
