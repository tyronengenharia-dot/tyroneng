// 2.101 · Relatórios das oportunidades por período, cidade, órgão e categoria, com o mesmo filtro comum
// (2.006) de Oportunidades e Indicadores. O banco agrupa (licitacao_relatorio, migração 0074); aqui ficam
// as opções lidas da URL, os rótulos, o link de cada linha para Oportunidades e as exportações (CSV e
// Excel na rota; os dados do PDF, que o navegador desenha). Sem acesso a banco.
import { TERMOS_ENGENHARIA, filtroParaParams, descreverFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import { gerarXlsx, type ColunaXlsx, type CelulaXlsx } from '@/lib/xlsx'

export const ROTA_RELATORIOS = '/admin/licitacao/monitoramento/relatorios'

export const AGRUPAMENTOS = {
  periodo: { rotulo: 'Período', titulo: 'Por período de publicação', coluna: 'Período' },
  cidade: { rotulo: 'Cidade', titulo: 'Por cidade', coluna: 'Cidade' },
  orgao: { rotulo: 'Órgão', titulo: 'Por órgão', coluna: 'Órgão' },
  categoria: { rotulo: 'Categoria', titulo: 'Por categoria', coluna: 'Categoria (termo no objeto)' },
} as const
export type Agrupamento = keyof typeof AGRUPAMENTOS
export const ESCALAS = { dia: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano' } as const
export type Escala = keyof typeof ESCALAS

export interface OpcoesRelatorio { agrupar: Agrupamento; escala: Escala }
type Parametros = URLSearchParams | Record<string, string | string[] | undefined>
const ler = (p: Parametros, chave: string) => {
  const v = p instanceof URLSearchParams ? p.get(chave) : p[chave]
  return Array.isArray(v) ? v[0] : v ?? undefined
}
export function lerOpcoesRelatorio(p: Parametros): OpcoesRelatorio {
  const agrupar = ler(p, 'agrupar'), escala = ler(p, 'escala')
  return {
    agrupar: agrupar && Object.hasOwn(AGRUPAMENTOS, agrupar) ? agrupar as Agrupamento : 'periodo',
    escala: escala && Object.hasOwn(ESCALAS, escala) ? escala as Escala : 'mes',
  }
}

/** Categorias provisórias: os termos da pesquisa ou, sem termos, os de engenharia (até a triagem 1.045–1.047). */
export const termosDoRelatorio = (filtro: FiltroLicitacoes) => filtro.termos?.length ? filtro.termos : TERMOS_ENGENHARIA

/** Parâmetros do relatório: o filtro comum mais o agrupamento e a escala (só quando não são o padrão). */
export function paramsRelatorio(filtro: FiltroLicitacoes, o: OpcoesRelatorio): URLSearchParams {
  const extras: Record<string, string> = {}
  if (o.agrupar !== 'periodo') extras.agrupar = o.agrupar
  if (o.agrupar === 'periodo' && o.escala !== 'mes') extras.escala = o.escala
  return filtroParaParams(filtro, extras)
}
export function linkRelatorio(filtro: FiltroLicitacoes, o: OpcoesRelatorio) {
  const q = paramsRelatorio(filtro, o).toString()
  return q ? `${ROTA_RELATORIOS}?${q}` : ROTA_RELATORIOS
}

/** Linha devolvida por licitacao_relatorio. */
export interface LinhaRelatorioBanco {
  grupo: string; rotulo: string; quantidade: number | string; abertas: number | string; sem_valor: number | string
  valor: number | string; de: string | null; ate: string | null
}
export interface LinhaRelatorio {
  grupo: string; rotulo: string; quantidade: number; abertas: number; semValor: number; valor: number
  /** Média sobre as que têm valor; null quando nenhuma tem. */
  media: number | null
  /** Parte do total, de 0 a 1 (na categoria, uma oportunidade pode contar em mais de uma linha). */
  parte: number
  /** Oportunidades com este recorte; null quando não há como filtrar (sem data, sem cidade, "Nenhum dos termos"). */
  link: string | null
}
export interface Relatorio { total: LinhaRelatorio; linhas: LinhaRelatorio[] }

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const dma = (iso: string) => iso.split('-').reverse().join('/')
/** Nome do período: "16/12/2026", "30/11 a 06/12/2026", "dezembro de 2026", "2026". */
export function nomePeriodo(escala: Escala, de: string | null, ate: string | null, rotulo: string): string {
  if (!de || !ate) return rotulo
  const [a, m] = de.split('-')
  if (escala === 'ano') return a
  if (escala === 'mes') return `${MESES[Number(m) - 1]} de ${a}`
  if (escala === 'dia') return dma(de)
  return de.slice(0, 4) === ate.slice(0, 4) ? `${dma(de).slice(0, 5)} a ${dma(ate)}` : `${dma(de)} a ${dma(ate)}`
}

const maior = (a: string | undefined, b: string) => (a && a > b ? a : b)
const menor = (a: string | undefined, b: string) => (a && a < b ? a : b)
/** Filtro de Oportunidades que reproduz a linha: o filtro do relatório mais o recorte do grupo. */
export function recorteDaLinha(filtro: FiltroLicitacoes, agrupar: Agrupamento, l: Pick<LinhaRelatorioBanco, 'grupo' | 'rotulo' | 'de' | 'ate'>): FiltroLicitacoes | null {
  if (l.grupo === 'total') return filtro
  if (agrupar === 'periodo') {
    if (!l.de || !l.ate) return null
    return { ...filtro, publicadaDe: maior(filtro.publicadaDe, l.de), publicadaAte: menor(filtro.publicadaAte, l.ate) }
  }
  if (agrupar === 'cidade') return l.grupo ? { ...filtro, localidade: l.grupo } : null
  // Órgão pelo CNPJ (exato); sem CNPJ, pelo nome (o filtro procura o nome dentro do nome do órgão).
  if (agrupar === 'orgao') return l.grupo ? { ...filtro, orgaos: [/^\d{14}$/.test(l.grupo) ? l.grupo : l.rotulo] } : null
  return l.grupo.startsWith('termo:') ? { ...filtro, termos: [l.grupo.slice(6)] } : null
}

const numero = (v: number | string | null | undefined) => (v === null || v === undefined || v === '' ? 0 : Number(v))
export function montarRelatorio(banco: LinhaRelatorioBanco[], filtro: FiltroLicitacoes, o: OpcoesRelatorio): Relatorio {
  const conv = (l: LinhaRelatorioBanco, total: number): LinhaRelatorio => {
    const quantidade = numero(l.quantidade), semValor = numero(l.sem_valor), valor = numero(l.valor)
    const recorte = recorteDaLinha(filtro, o.agrupar, l)
    return {
      grupo: l.grupo,
      rotulo: l.grupo === 'total' ? 'Total' : o.agrupar === 'periodo' ? nomePeriodo(o.escala, l.de, l.ate, l.rotulo) : l.rotulo,
      quantidade, abertas: numero(l.abertas), semValor, valor,
      media: quantidade > semValor ? valor / (quantidade - semValor) : null,
      parte: total ? quantidade / total : 0,
      link: recorte && quantidade ? linkOportunidades(recorte) : null,
    }
  }
  const bruto = banco.find(l => l.grupo === 'total')
  const totalN = numero(bruto?.quantidade)
  const total = conv(bruto ?? { grupo: 'total', rotulo: 'Total', quantidade: 0, abertas: 0, sem_valor: 0, valor: 0, de: null, ate: null }, totalN)
  return { total, linhas: banco.filter(l => l.grupo !== 'total').map(l => conv(l, totalN)) }
}

/** Observações que acompanham o relatório na tela e nas exportações. */
export function notasRelatorio(o: OpcoesRelatorio, filtro: FiltroLicitacoes): string[] {
  const n: string[] = []
  if (o.agrupar === 'periodo') n.push('Período pela data de publicação, no calendário de Brasília; a semana vai de segunda a domingo.')
  if (o.agrupar === 'cidade') n.push('Cidade informada pela fonte (unidade compradora ou ente informado pelo TCE-RJ); o local da obra depende do edital.')
  if (o.agrupar === 'orgao') n.push('Órgão pelo CNPJ; sem CNPJ (TCE-RJ), pelo nome.')
  if (o.agrupar === 'categoria') n.push(`Categorias provisórias: ${filtro.termos?.length ? 'os termos da pesquisa' : 'os termos de engenharia'} procurados no objeto. Uma oportunidade com mais de um termo conta em cada um, por isso a soma das linhas pode passar do total.`)
  n.push('Valor estimado informado pela fonte; o valor médio considera só as oportunidades com valor.')
  return n
}

export function tituloRelatorio(o: OpcoesRelatorio) {
  return o.agrupar === 'periodo' ? `Oportunidades por ${ESCALAS[o.escala].toLowerCase()} de publicação` : `Oportunidades ${AGRUPAMENTOS[o.agrupar].titulo.toLowerCase()}`
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
export const formatarMoeda = (v: number | null) => (v === null ? '' : moeda.format(v))
export const formatarParte = (v: number) => pct.format(v)

// ── Exportações ─────────────────────────────────────────────────────────────
export const CABECALHO_RELATORIO = ['Oportunidades', 'Abertas', 'Valor estimado (R$)', 'Valor médio (R$)', 'Sem valor', 'Parte do total']
const celulaCsv = (v: string) => (/[";\n\r]/.test(v) || /^[=+\-@\t\r]/.test(v) ? `"${(/^[=+\-@\t\r]/.test(v) ? "'" : '') + v.replace(/"/g, '""')}"` : v)
const decimal = (v: number | null) => (v === null ? '' : v.toFixed(2).replace('.', ','))

/** CSV com ";" e vírgula decimal (Excel em português), BOM e as linhas mais o total no fim. */
export function gerarCsvRelatorio(r: Relatorio, o: OpcoesRelatorio, origem: string): string {
  const cab = [AGRUPAMENTOS[o.agrupar].coluna, ...CABECALHO_RELATORIO, 'Página na Central']
  const linha = (l: LinhaRelatorio) => [l.rotulo, String(l.quantidade), String(l.abertas), decimal(l.valor), decimal(l.media), String(l.semValor),
    (100 * l.parte).toFixed(1).replace('.', ',') + '%', l.link ? origem + l.link : ''].map(celulaCsv).join(';')
  return '﻿' + [cab.map(celulaCsv).join(';'), ...r.linhas.map(linha), linha(r.total)].join('\r\n') + '\r\n'
}

export interface ContextoExportacao { filtro: FiltroLicitacoes; opcoes: OpcoesRelatorio; origem: string; agora: Date }
const brasilia = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Excel: aba do relatório (números como números, links clicáveis, total no fim) e aba Filtros. */
export function gerarExcelRelatorio(r: Relatorio, c: ContextoExportacao): Uint8Array {
  const colunas: ColunaXlsx[] = [
    { titulo: AGRUPAMENTOS[c.opcoes.agrupar].coluna, tipo: 'texto', largura: 42 },
    { titulo: 'Oportunidades', tipo: 'numero', largura: 14 }, { titulo: 'Abertas', tipo: 'numero', largura: 10 },
    { titulo: 'Valor estimado (R$)', tipo: 'moeda', largura: 20 }, { titulo: 'Valor médio (R$)', tipo: 'moeda', largura: 18 },
    { titulo: 'Sem valor', tipo: 'numero', largura: 10 }, { titulo: 'Parte do total (%)', tipo: 'numero', largura: 16 },
    { titulo: 'Página na Central', tipo: 'link', largura: 18 },
  ]
  const linha = (l: LinhaRelatorio): CelulaXlsx[] => [l.rotulo, l.quantidade, l.abertas, l.valor, l.media, l.semValor,
    Math.round(1000 * l.parte) / 10, l.link ? { texto: 'Abrir na Central', url: c.origem + l.link } : null]
  const filtros = descreverFiltro(c.filtro)
  return gerarXlsx([
    { nome: 'Relatório', colunas, linhas: [...r.linhas.map(linha), linha(r.total)] },
    {
      nome: 'Filtros', tabela: false,
      colunas: [{ titulo: 'Item', tipo: 'texto', largura: 24 }, { titulo: 'Valor', tipo: 'texto', largura: 110 }],
      linhas: [
        ['Relatório', tituloRelatorio(c.opcoes)],
        ['Exportado em', brasilia.format(c.agora).replace(',', '')],
        ...(filtros.length ? filtros.map((f, i) => [i ? '' : 'Filtros', f]) : [['Filtros', 'Nenhum: todas as oportunidades']]),
        ...notasRelatorio(c.opcoes, c.filtro).map((n, i) => [i ? '' : 'Observações', n]),
        ['Relatório na Central', { texto: 'Abrir o mesmo relatório', url: c.origem + linkRelatorio(c.filtro, c.opcoes) }],
      ],
    },
  ])
}

/** Data de Brasília (AAAA-MM-DD) para o nome dos arquivos. */
export const nomeArquivoRelatorio = (o: OpcoesRelatorio, hoje: string, extensao: 'csv' | 'xlsx' | 'pdf') =>
  `relatorio-oportunidades-${o.agrupar === 'periodo' ? `por-${o.escala}` : `por-${o.agrupar}`}-${hoje}.${extensao}`

/** Dados que a rota devolve para o navegador desenhar o PDF. */
export interface DadosRelatorioPdf {
  titulo: string; filtros: string[]; notas: string[]; coluna: string; relatorio: Relatorio; geradoEm: string; origem: string; endereco: string
  nomeArquivo: string
}
