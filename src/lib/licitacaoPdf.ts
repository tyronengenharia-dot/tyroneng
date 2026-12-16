// 2.100 · Relatório PDF da lista de Oportunidades: as mesmas linhas, filtro e ordem do CSV e do Excel, em
// páginas A4 deitadas, com o período coberto, os filtros, a ordem e as fontes (de onde veio cada linha e a
// situação de cada coleta no momento). A rota de exportação devolve os dados (`?formato=pdf`) e o PDF é
// desenhado no navegador com jsPDF, como os demais PDFs do sistema; o jsPDF só é carregado na hora de
// desenhar, então a rota e os testes usam este arquivo sem ele. `montarRelatorio` é a parte sem desenho.
import type { jsPDF } from 'jspdf'
import { paginaOportunidade } from '@/lib/licitacaoOportunidades'
import type { LinhaCsv } from '@/lib/licitacaoCsv'

/** Acima disso o navegador demora a montar o PDF; CSV e Excel levam até 10.000. */
export const MAX_LINHAS_PDF = 1000

export interface FonteRelatorio { fonte: string; estado: string; ultima_conclusao: string | null; pendente_erro: string | null }
export interface DadosRelatorio {
  linhas: LinhaCsv[]
  total: number
  filtros: string[]
  ordem: string
  fontes: FonteRelatorio[]
  geradoEm: string
  origem: string
  enderecoPesquisa: string
}

const FUSO = 'America/Sao_Paulo'
const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' })
const diaHora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const instante = (s: string | null | undefined) => { const t = s ? Date.parse(s) : NaN; return Number.isNaN(t) ? null : t }
const quandoDia = (t: number) => dia.format(t)
const quandoHora = (t: number) => diaHora.format(t).replace(',', '')

/** As fontes padrão do PDF (Helvetica) só têm Latin-1: troca aspas, travessões e afins e remove o resto. */
export function latin1(texto: string | null | undefined): string {
  return (texto ?? '')
    .replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/[•●]/g, '·')
    .replace(/ | /g, ' ')
    .replace(/[^\u0009\u000A -~ -ÿ]/g, '')
    .replace(/[ \t]+/g, ' ').trim()
}
const cortar = (t: string, n: number) => (t.length <= n ? t : t.slice(0, n - 3).trimEnd() + '...')

const ESTADO: Record<string, string> = {
  em_dia: 'em dia', em_andamento: 'coleta em andamento', atrasada: 'atrasada (sem coleta concluída há mais de 26 h)',
  erro: 'com erro', parada: 'parada', sem_coleta: 'sem coleta',
}

/** Período coberto pelas linhas: menor e maior publicação e prazo. */
export function periodo(linhas: LinhaCsv[]): string[] {
  const faixa = (campo: 'publicada_em' | 'encerramento_em') => {
    const ts = linhas.map(l => instante(l[campo])).filter((t): t is number => t !== null)
    return ts.length ? [Math.min(...ts), Math.max(...ts)] as const : null
  }
  const pub = faixa('publicada_em'), prazo = faixa('encerramento_em')
  const texto = (rotulo: string, f: readonly [number, number] | null) =>
    !f ? `${rotulo}: sem data nas linhas` : quandoDia(f[0]) === quandoDia(f[1]) ? `${rotulo}: ${quandoDia(f[0])}` : `${rotulo}: de ${quandoDia(f[0])} a ${quandoDia(f[1])}`
  return [texto('Publicação', pub), texto('Prazo de propostas', prazo)]
}

/** De onde vieram as linhas (uma oportunidade pode vir de mais de uma fonte) e a situação de cada coleta. */
export function fontes(linhas: LinhaCsv[], situacoes: FonteRelatorio[]): string[] {
  const contagem = new Map<string, number>()
  for (const l of linhas) for (const f of l.fontes ?? []) contagem.set(f, (contagem.get(f) ?? 0) + 1)
  const nomes = [...new Set([...situacoes.map(s => s.fonte), ...contagem.keys()])]
  return nomes.map(nome => {
    const s = situacoes.find(x => x.fonte === nome)
    const n = contagem.get(nome) ?? 0
    const partes = [`${nome}: ${n} ${n === 1 ? 'linha' : 'linhas'}`]
    if (s) {
      const ultima = instante(s.ultima_conclusao)
      partes.push(`coleta ${ESTADO[s.estado] ?? s.estado}`)
      if (ultima !== null) partes.push(`última concluída em ${quandoHora(ultima)}`)
      if (s.estado === 'erro' && s.pendente_erro) partes.push(`erro: ${cortar(latin1(s.pendente_erro), 140)}`)
    }
    return partes.join(' · ')
  })
}

export const CABECALHO_PDF = ['Objeto', 'Órgão e município', 'Modalidade', 'Valor estimado', 'Publicação', 'Prazo de propostas', 'Fontes']

export interface Relatorio {
  titulo: string
  geradoEm: string
  resumo: string[]
  periodo: string[]
  filtros: string[]
  fontes: string[]
  corpo: string[][]
  links: string[]
  pesquisa: string
  aviso: string | null
}

export function montarRelatorio(d: DadosRelatorio): Relatorio {
  const gerado = instante(d.geradoEm) ?? Date.now()
  return {
    titulo: 'Oportunidades de licitação',
    geradoEm: `Gerado em ${quandoHora(gerado)} (horário de Brasília)`,
    resumo: [`${d.linhas.length} ${d.linhas.length === 1 ? 'oportunidade' : 'oportunidades'} neste relatório${d.total > d.linhas.length ? ` de ${d.total} na pesquisa` : ''}`, `Ordem: ${d.ordem}`],
    periodo: periodo(d.linhas),
    filtros: d.filtros.length ? d.filtros.map(latin1) : ['Nenhum: todas as oportunidades'],
    fontes: fontes(d.linhas, d.fontes),
    corpo: d.linhas.map(l => {
      const valor = l.valor_estimado === null || l.valor_estimado === '' ? NaN : Number(l.valor_estimado)
      const pub = instante(l.publicada_em), prazo = instante(l.encerramento_em)
      return [
        cortar(latin1(l.objeto) || '(sem objeto)', 400),
        [latin1(l.orgao), latin1(l.municipio_unidade ?? l.ente_informante)].filter(Boolean).join('\n'),
        latin1(l.modalidade),
        Number.isFinite(valor) && valor > 0 ? latin1(moeda.format(valor)) : '-',
        pub === null ? '-' : quandoDia(pub),
        prazo === null ? '-' : quandoHora(prazo),
        latin1((l.fontes ?? []).join(', ')),
      ]
    }),
    links: d.linhas.map(l => d.origem + paginaOportunidade(l.chave)),
    pesquisa: d.origem + d.enderecoPesquisa,
    aviso: d.total > d.linhas.length
      ? `Só as primeiras ${d.linhas.length} de ${d.total}, na ordem da tela. Para a lista inteira, use o CSV ou o Excel, ou refine a pesquisa.`
      : null,
  }
}

type RGB = [number, number, number]
const TINTA: RGB = [17, 17, 17], SUAVE: RGB = [88, 88, 88], FINO: RGB = [224, 224, 224]

/** Desenha o relatório. `logo` é a imagem da marca (data URL e proporção), quando houver. */
export async function gerarPdfOportunidades(d: DadosRelatorio, logo?: { dataUrl: string; ratio: number } | null): Promise<jsPDF> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const r = montarRelatorio(d)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  const L = doc.internal.pageSize.getWidth(), A = doc.internal.pageSize.getHeight(), M = 12

  const cabecalho = () => {
    if (logo) { const h = 11, w = Math.min(40, h * logo.ratio); try { doc.addImage(logo.dataUrl, 'PNG', M, 4, w, h) } catch { /* sem logo */ } }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...TINTA)
    doc.text(latin1(r.titulo), L - M, 10, { align: 'right' })
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...SUAVE)
    doc.text(latin1(r.geradoEm), L - M, 14, { align: 'right' })
    doc.setDrawColor(...FINO); doc.line(M, 17, L - M, 17)
  }

  // Primeira página: resumo, período, filtros e fontes.
  cabecalho()
  let y = 25
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...TINTA)
  doc.text(latin1(r.resumo[0]), M, y); y += 6
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...SUAVE)
  doc.text(latin1(r.resumo[1]), M, y); y += 7
  const bloco = (titulo: string, linhas: string[]) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...TINTA)
    doc.text(latin1(titulo).toUpperCase(), M, y); y += 4.5
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...SUAVE)
    for (const l of linhas) {
      const partes = doc.splitTextToSize(latin1(l), L - 2 * M) as string[]
      doc.text(partes, M, y); y += partes.length * 4.2
    }
    y += 3
  }
  bloco('Período', r.periodo)
  bloco('Filtros', r.filtros)
  bloco('Fontes', r.fontes)
  if (r.aviso) bloco('Atenção', [r.aviso])
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(37, 99, 235)
  doc.textWithLink('Abrir a mesma pesquisa na Central', M, y, { url: r.pesquisa }); y += 3

  autoTable(doc, {
    startY: y + 1,
    head: [CABECALHO_PDF.map(latin1)],
    body: r.corpo.length ? r.corpo : [['Nenhuma oportunidade nesta pesquisa.', '', '', '', '', '', '']],
    margin: { top: 21, left: M, right: M, bottom: 13 },
    rowPageBreak: 'avoid', // cada oportunidade inteira numa página
    styles: { font: 'helvetica', fontSize: 7.2, cellPadding: 1.6, textColor: TINTA, lineColor: FINO, lineWidth: 0.1, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: [240, 240, 240], textColor: TINTA, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 250, 250] },
    columnStyles: {
      0: { cellWidth: 88 }, 1: { cellWidth: 52 }, 2: { cellWidth: 30 }, 3: { cellWidth: 26, halign: 'right' },
      4: { cellWidth: 20 }, 5: { cellWidth: 26 }, 6: { cellWidth: 'auto' },
    },
    didDrawPage: dados => { if (dados.pageNumber > 1) cabecalho() },
    // O objeto leva à página da oportunidade na Central.
    didDrawCell: c => {
      if (c.section === 'body' && c.column.index === 0 && r.links[c.row.index]) {
        doc.link(c.cell.x, c.cell.y, c.cell.width, c.cell.height, { url: r.links[c.row.index] })
      }
    },
  })

  // Rodapé com "Página X de Y" (o total só se sabe no fim).
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...SUAVE)
    doc.text('Central de Licitações · Tyron Engenharia', M, A - 6)
    doc.text(`Página ${p} de ${paginas}`, L - M, A - 6, { align: 'right' })
  }
  return doc
}

const diaIso = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
/** Nome do arquivo com a data de Brasília do momento em que os dados foram lidos. */
export const nomeArquivoPdf = (geradoEm: string) => `oportunidades-${diaIso.format(instante(geradoEm) ?? Date.now())}.pdf`

// ── 2.101 · Relatório agrupado (período, cidade, órgão ou categoria) ─────────
/** Os dados vêm da rota /api/licitacoes/relatorio?formato=pdf (tipo DadosRelatorioPdf de licitacaoRelatorios.ts). */
export interface DadosPdfRelatorio {
  titulo: string; filtros: string[]; notas: string[]; coluna: string; geradoEm: string; origem: string; endereco: string
  relatorio: {
    total: LinhaPdfRelatorio
    linhas: LinhaPdfRelatorio[]
  }
}
interface LinhaPdfRelatorio { rotulo: string; quantidade: number; abertas: number; semValor: number; valor: number; media: number | null; parte: number; link: string | null }

const pctPdf = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
/** Corpo da tabela do relatório (texto já seguro para a fonte do PDF); a última linha é o total. */
export function corpoRelatorioPdf(d: DadosPdfRelatorio): string[][] {
  const linha = (l: LinhaPdfRelatorio) => [
    cortar(latin1(l.rotulo), 120), l.quantidade.toLocaleString('pt-BR'), l.abertas.toLocaleString('pt-BR'),
    latin1(moeda.format(l.valor)), l.media === null ? '-' : latin1(moeda.format(l.media)), l.semValor.toLocaleString('pt-BR'), latin1(pctPdf.format(l.parte)),
  ]
  return [...d.relatorio.linhas.map(linha), linha(d.relatorio.total)]
}

export async function gerarPdfRelatorio(d: DadosPdfRelatorio, logo?: { dataUrl: string; ratio: number } | null): Promise<jsPDF> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const L = doc.internal.pageSize.getWidth(), A = doc.internal.pageSize.getHeight(), M = 12
  const gerado = `Gerado em ${quandoHora(instante(d.geradoEm) ?? Date.now())} (horário de Brasília)`
  const cabecalho = () => {
    if (logo) { const h = 11, w = Math.min(40, h * logo.ratio); try { doc.addImage(logo.dataUrl, 'PNG', M, 4, w, h) } catch { /* sem logo */ } }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...TINTA)
    doc.text('Relatório de oportunidades', L - M, 10, { align: 'right' })
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...SUAVE)
    doc.text(latin1(gerado), L - M, 14, { align: 'right' })
    doc.setDrawColor(...FINO); doc.line(M, 17, L - M, 17)
  }
  cabecalho()
  let y = 25
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...TINTA)
  doc.text(latin1(d.titulo), M, y); y += 7
  const bloco = (titulo: string, linhas: string[]) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...TINTA)
    doc.text(latin1(titulo).toUpperCase(), M, y); y += 4.5
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...SUAVE)
    for (const l of linhas) { const p = doc.splitTextToSize(latin1(l), L - 2 * M) as string[]; doc.text(p, M, y); y += p.length * 4 }
    y += 2.5
  }
  bloco('Filtros', d.filtros.length ? d.filtros : ['Nenhum: todas as oportunidades'])
  bloco('Observações', d.notas)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(37, 99, 235)
  doc.textWithLink('Abrir o mesmo relatório na Central', M, y, { url: d.origem + d.endereco }); y += 3

  const corpo = corpoRelatorioPdf(d)
  const links = [...d.relatorio.linhas, d.relatorio.total].map(l => (l.link ? d.origem + l.link : null))
  autoTable(doc, {
    startY: y + 1,
    head: [[latin1(d.coluna), 'Oportunidades', 'Abertas', 'Valor estimado', 'Valor médio', 'Sem valor', 'Parte'].map(latin1)],
    body: corpo,
    margin: { top: 21, left: M, right: M, bottom: 13 },
    rowPageBreak: 'avoid',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.5, textColor: TINTA, lineColor: FINO, lineWidth: 0.1, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: [240, 240, 240], textColor: TINTA, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 250, 250] },
    columnStyles: { 0: { cellWidth: 'auto' }, 1: { halign: 'right', cellWidth: 22 }, 2: { halign: 'right', cellWidth: 15 }, 3: { halign: 'right', cellWidth: 30 },
      4: { halign: 'right', cellWidth: 27 }, 5: { halign: 'right', cellWidth: 15 }, 6: { halign: 'right', cellWidth: 13 } },
    // A linha do total em negrito.
    didParseCell: c => { if (c.section === 'body' && c.row.index === corpo.length - 1) { c.cell.styles.fontStyle = 'bold'; c.cell.styles.fillColor = [240, 240, 240] } },
    didDrawPage: dados => { if (dados.pageNumber > 1) cabecalho() },
    didDrawCell: c => {
      const url = links[c.row.index]
      if (c.section === 'body' && c.column.index === 0 && url) doc.link(c.cell.x, c.cell.y, c.cell.width, c.cell.height, { url })
    },
  })
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...SUAVE)
    doc.text('Central de Licitações · Tyron Engenharia', M, A - 6)
    doc.text(`Página ${p} de ${paginas}`, L - M, A - 6, { align: 'right' })
  }
  return doc
}

// ── 2.102 · Relatório de participação, vitórias, perdas e desempenho ─────────
/** Dados da rota /api/licitacoes/desempenho?formato=pdf (DadosPdfDesempenho de licitacaoDesempenho.ts). */
export interface DadosPdfDesempenho {
  periodo: string; geradoEm: string; origem: string; endereco: string; nomeArquivo: string
  indicadores: { rotulo: string; valor: string; explica: string }[]
  tabelas: { titulo: string; colunas: string[]; direita: boolean[]; linhas: { texto: string; url?: string }[][]; nota?: string; vazio: string }[]
}

export async function gerarPdfDesempenho(d: DadosPdfDesempenho, logo?: { dataUrl: string; ratio: number } | null): Promise<jsPDF> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  const L = doc.internal.pageSize.getWidth(), A = doc.internal.pageSize.getHeight(), M = 12
  const gerado = `Gerado em ${quandoHora(instante(d.geradoEm) ?? Date.now())} (horário de Brasília)`
  const cabecalho = () => {
    if (logo) { const h = 11, w = Math.min(40, h * logo.ratio); try { doc.addImage(logo.dataUrl, 'PNG', M, 4, w, h) } catch { /* sem logo */ } }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...TINTA)
    doc.text('Participação e resultados', L - M, 10, { align: 'right' })
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...SUAVE)
    doc.text(latin1(gerado), L - M, 14, { align: 'right' })
    doc.setDrawColor(...FINO); doc.line(M, 17, L - M, 17)
  }
  cabecalho()
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...TINTA)
  doc.text('Participação, vitórias, perdas e desempenho', M, 25)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...SUAVE)
  doc.text(latin1(d.periodo), M, 31)
  doc.setTextColor(37, 99, 235); doc.setFontSize(8.5)
  doc.textWithLink('Abrir o mesmo relatório na Central', M, 36, { url: d.origem + d.endereco })

  const base = { font: 'helvetica' as const, fontSize: 7.5, cellPadding: 1.5, textColor: TINTA, lineColor: FINO, lineWidth: 0.1, overflow: 'linebreak' as const, valign: 'top' as const }
  const margem = { top: 21, left: M, right: M, bottom: 13 }
  autoTable(doc, {
    startY: 40, margin: margem, styles: base, theme: 'grid',
    head: [['Indicador', 'Valor', 'Como se conta']],
    headStyles: { fillColor: [240, 240, 240], textColor: TINTA, fontStyle: 'bold' },
    body: d.indicadores.map(i => [latin1(i.rotulo), latin1(i.valor), latin1(i.explica)]),
    columnStyles: { 0: { cellWidth: 50, fontStyle: 'bold' }, 1: { cellWidth: 60 } },
    didDrawPage: p => { if (p.pageNumber > 1) cabecalho() },
  })
  type ComFim = { lastAutoTable?: { finalY: number } }
  for (const t of d.tabelas) {
    let y = ((doc as unknown as ComFim).lastAutoTable?.finalY ?? 40) + 9
    if (y > A - 40) { doc.addPage(); cabecalho(); y = 26 }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...TINTA)
    doc.text(latin1(t.titulo), M, y)
    if (t.nota) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...SUAVE); doc.text(latin1(t.nota), M, y + 4) }
    const corpo = t.linhas.map(l => l.map(c => cortar(latin1(c.texto), 300)))
    const urls = t.linhas.map(l => l.map(c => c.url ?? null))
    const ultimaTotal = t.linhas.at(-1)?.[0]?.texto === 'Total'
    autoTable(doc, {
      startY: y + (t.nota ? 6 : 2), margin: margem, styles: base, rowPageBreak: 'avoid',
      head: [t.colunas.map(latin1)],
      headStyles: { fillColor: [240, 240, 240], textColor: TINTA, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      body: corpo.length ? corpo : [[latin1(t.vazio), ...t.colunas.slice(1).map(() => '')]],
      columnStyles: Object.fromEntries(t.direita.map((dir, i) => [i, dir ? { halign: 'right' as const } : {}])),
      didParseCell: c => { if (ultimaTotal && c.section === 'body' && c.row.index === corpo.length - 1) { c.cell.styles.fontStyle = 'bold'; c.cell.styles.fillColor = [240, 240, 240] } },
      didDrawPage: p => { if (p.pageNumber > 1) cabecalho() },
      didDrawCell: c => {
        const url = c.section === 'body' ? urls[c.row.index]?.[c.column.index] : null
        if (url) doc.link(c.cell.x, c.cell.y, c.cell.width, c.cell.height, { url })
      },
    })
  }
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...SUAVE)
    doc.text('Central de Licitações · Tyron Engenharia', M, A - 6)
    doc.text(`Página ${p} de ${paginas}`, L - M, A - 6, { align: 'right' })
  }
  return doc
}
