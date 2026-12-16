// 2.099 · Gerador mínimo de planilha Excel (.xlsx, Office Open XML) sem biblioteca de planilha: só o
// compactador fflate. Células tipadas (texto, número, moeda, data e link), cabeçalho em negrito, primeira
// linha congelada, filtro automático e larguras de coluna. Texto vai sempre como texto (inlineStr): nunca
// vira fórmula, então conteúdo vindo das fontes não executa nada na planilha. Sem acesso a banco.
import { strToU8, zipSync } from 'fflate'

export type TipoColuna = 'texto' | 'numero' | 'moeda' | 'data' | 'link'
export interface ColunaXlsx { titulo: string; tipo: TipoColuna; largura?: number }
/** Link: texto exibido e endereço (só http e https viram link; outro endereço fica como texto). */
export type CelulaXlsx = string | number | Date | { texto: string; url: string } | null | undefined
export interface PlanilhaXlsx {
  nome: string
  colunas: ColunaXlsx[]
  linhas: CelulaXlsx[][]
  /** Cabeçalho em negrito, congelado e com filtro automático (padrão: sim). */
  tabela?: boolean
}

const MAX_TEXTO = 32767   // limite de caracteres por célula do Excel
const FUSO = 'America/Sao_Paulo'

// Estilos (índices de cellXfs em styles.xml).
const ESTILO = { normal: 0, cabecalho: 1, data: 2, moeda: 3, link: 4, numero: 5 } as const

/** Remove o que o XML não aceita (controles fora de tab e quebra) e escapa o resto. */
export function xmlSeguro(texto: string): string {
  return texto
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Nome da coluna do Excel: 0 → A, 25 → Z, 26 → AA. */
export function letraColuna(i: number): string {
  let s = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

const partes = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})
/** Data e hora de Brasília como número de série do Excel (dias desde 30/12/1899), que a planilha mostra como data. */
export function serialExcel(instante: Date): number | null {
  if (Number.isNaN(instante.getTime())) return null
  const p = Object.fromEntries(partes.formatToParts(instante).map(x => [x.type, x.value]))
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return local / 86_400_000 + 25569
}

const textoCurto = (t: string) => (t.length > MAX_TEXTO ? t.slice(0, MAX_TEXTO - 1) + '…' : t)
const ehUrl = (u: string) => /^https?:\/\/[^\s"<>]+$/i.test(u) && u.length <= 2000

interface Montada { xml: string; links: { ref: string; url: string }[] }

function celula(ref: string, valor: CelulaXlsx, tipo: TipoColuna, links: Montada['links']): string {
  if (valor === null || valor === undefined || valor === '') return ''
  const texto = (t: string, s: number = ESTILO.normal) =>
    `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ''}><is><t xml:space="preserve">${xmlSeguro(textoCurto(t))}</t></is></c>`
  if (typeof valor === 'object' && !(valor instanceof Date)) {
    // Endereço que não é http(s): o próprio endereço como texto, sem link (nunca um "Abrir" que não abre).
    if (!ehUrl(valor.url)) return texto(valor.url)
    links.push({ ref, url: valor.url })
    return texto(valor.texto || valor.url, ESTILO.link)
  }
  if (tipo === 'data') {
    const d = valor instanceof Date ? valor : new Date(String(valor))
    const serial = serialExcel(d)
    return serial === null ? texto(String(valor)) : `<c r="${ref}" s="${ESTILO.data}"><v>${serial}</v></c>`
  }
  if (tipo === 'numero' || tipo === 'moeda') {
    const n = typeof valor === 'number' ? valor : Number(String(valor).trim())
    if (!Number.isFinite(n) || String(valor).trim() === '') return texto(String(valor))
    return `<c r="${ref}" s="${tipo === 'moeda' ? ESTILO.moeda : ESTILO.numero}"><v>${n}</v></c>`
  }
  return texto(valor instanceof Date ? valor.toISOString() : String(valor))
}

function montarPlanilha(p: PlanilhaXlsx): Montada {
  const links: Montada['links'] = []
  const tabela = p.tabela !== false
  const ultima = letraColuna(Math.max(0, p.colunas.length - 1))
  const cab = `<row r="1">${p.colunas.map((c, i) =>
    `<c r="${letraColuna(i)}1" t="inlineStr" s="${tabela ? ESTILO.cabecalho : ESTILO.normal}"><is><t xml:space="preserve">${xmlSeguro(c.titulo)}</t></is></c>`).join('')}</row>`
  const corpo = p.linhas.map((l, n) => `<row r="${n + 2}">${p.colunas.map((c, i) => celula(`${letraColuna(i)}${n + 2}`, l[i], c.tipo, links)).join('')}</row>`).join('')
  const larguras = `<cols>${p.colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.largura ?? 18}" customWidth="1"/>`).join('')}</cols>`
  const fim = p.linhas.length + 1
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    + `<dimension ref="A1:${ultima}${fim}"/>`
    + (tabela ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '')
    + larguras + `<sheetData>${cab}${corpo}</sheetData>`
    + (tabela ? `<autoFilter ref="A1:${ultima}${fim}"/>` : '')
    + (links.length ? `<hyperlinks>${links.map((l, i) => `<hyperlink ref="${l.ref}" r:id="rId${i + 1}"/>`).join('')}</hyperlinks>` : '')
    + '</worksheet>'
  return { xml, links }
}

const ESTILOS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  + '<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/><numFmt numFmtId="165" formatCode="&quot;R$&quot; #,##0.00"/></numFmts>'
  + '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font>'
  + '<font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/></font></fonts>'
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
  + '<fill><patternFill patternType="solid"><fgColor rgb="FFE7E6E6"/><bgColor indexed="64"/></patternFill></fill></fills>'
  + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + '<cellXfs count="6">'
  + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
  + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
  + '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
  + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

/** Nome de aba válido no Excel: até 31 caracteres, sem : \ / ? * [ ] e sem repetir. */
function nomesDeAba(nomes: string[]): string[] {
  const usados = new Set<string>()
  return nomes.map((n, i) => {
    let base = n.replace(/[:\\/?*[\]]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || `Planilha ${i + 1}`
    for (let k = 2; usados.has(base.toLowerCase()); k++) base = `${base.slice(0, 28)} ${k}`
    usados.add(base.toLowerCase())
    return base
  })
}

/** Arquivo .xlsx com as abas na ordem dada. */
export function gerarXlsx(planilhas: PlanilhaXlsx[]): Uint8Array {
  const nomes = nomesDeAba(planilhas.map(p => p.nome))
  const arquivos: Record<string, Uint8Array> = {}
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  planilhas.forEach((p, i) => {
    const { xml, links } = montarPlanilha(p)
    arquivos[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(xml)
    if (links.length) {
      arquivos[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`] = strToU8(cab
        + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + links.map((l, k) => `<Relationship Id="rId${k + 1}" Type="${REL}/hyperlink" Target="${xmlSeguro(l.url)}" TargetMode="External"/>`).join('')
        + '</Relationships>')
    }
  })
  const definidos = planilhas.map((p, i) => p.tabela === false ? '' :
    `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xmlSeguro(nomes[i].replace(/'/g, "''"))}'!$A$1:$${letraColuna(Math.max(0, p.colunas.length - 1))}$${p.linhas.length + 1}</definedName>`).join('')
  arquivos['[Content_Types].xml'] = strToU8(cab
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
    + planilhas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
    + '</Types>')
  arquivos['_rels/.rels'] = strToU8(cab
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`)
  arquivos['xl/workbook.xml'] = strToU8(cab
    + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}">`
    + `<sheets>${nomes.map((n, i) => `<sheet name="${xmlSeguro(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>`
    + (definidos ? `<definedNames>${definidos}</definedNames>` : '')
    + '</workbook>')
  arquivos['xl/_rels/workbook.xml.rels'] = strToU8(cab
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + planilhas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
    + `<Relationship Id="rId${planilhas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`)
  arquivos['xl/styles.xml'] = strToU8(ESTILOS)
  return zipSync(arquivos, { level: 6, mtime: new Date('2026-01-01T00:00:00Z') })
}
