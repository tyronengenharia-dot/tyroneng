// 2.099 · Planilha Excel da lista de Oportunidades: as mesmas linhas, filtro e ordem do CSV (2.098), mas
// tipada (valor como número em reais, datas como datas de Brasília, links clicáveis) e com as colunas
// escolhidas em "Escolher colunas" da tabela (2.035). O objeto, a página na Central e a chave vão sempre.
// Uma segunda aba, "Filtros", registra a pesquisa, a ordem e quantas linhas saíram. Sem acesso a banco.
import { COLUNAS, ORDENS, paginaOportunidade, type Coluna, type Ordem } from '@/lib/licitacaoOportunidades'
import { descreverFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import type { LinhaCsv } from '@/lib/licitacaoCsv'
import { gerarXlsx, type CelulaXlsx, type ColunaXlsx } from '@/lib/xlsx'

type Definicao = { colunas: ColunaXlsx[]; valores: (o: LinhaCsv) => CelulaXlsx[] }

/** Cada coluna escolhível da tabela vira uma ou mais colunas da planilha. */
const DEFINICOES: Record<Coluna, Definicao> = {
  orgao: { colunas: [{ titulo: 'Órgão', tipo: 'texto', largura: 40 }, { titulo: 'CNPJ do órgão', tipo: 'texto', largura: 20 }], valores: o => [o.orgao, o.orgao_cnpj] },
  municipio: { colunas: [{ titulo: COLUNAS.municipio.rotulo, tipo: 'texto', largura: 24 }], valores: o => [o.municipio_unidade ?? o.ente_informante] },
  modalidade: { colunas: [{ titulo: 'Modalidade', tipo: 'texto', largura: 24 }], valores: o => [o.modalidade] },
  valor: { colunas: [{ titulo: 'Valor estimado (R$)', tipo: 'moeda', largura: 18 }], valores: o => [o.valor_estimado] },
  publicacao: { colunas: [{ titulo: 'Publicação', tipo: 'data', largura: 17 }], valores: o => [o.publicada_em] },
  abertura: { colunas: [{ titulo: 'Início das propostas', tipo: 'data', largura: 17 }], valores: o => [o.abertura_em] },
  prazo: { colunas: [{ titulo: 'Fim do prazo de propostas', tipo: 'data', largura: 17 }], valores: o => [o.encerramento_em] },
  situacao: { colunas: [{ titulo: 'Situação', tipo: 'texto', largura: 20 }], valores: o => [o.situacao] },
  fontes: { colunas: [{ titulo: 'Fontes', tipo: 'texto', largura: 22 }], valores: o => [(o.fontes ?? []).join(', ')] },
  processo: {
    colunas: [{ titulo: 'Processo', tipo: 'texto', largura: 22 }, { titulo: 'Número da compra', tipo: 'texto', largura: 18 }, { titulo: 'Plataforma', tipo: 'texto', largura: 22 }],
    valores: o => [o.processo, o.numero_compra, o.plataforma],
  },
}

export interface ContextoExcel {
  filtro: FiltroLicitacoes
  ordem: Ordem
  colunas: Coluna[]
  /** Endereço do site (para os links absolutos) e da pesquisa na Central. */
  origem: string
  enderecoPesquisa: string
  total: number
  agora: Date
}

/** Colunas na ordem da tabela da tela (a mesma de COLUNAS), sem repetir. */
export function colunasDaPlanilha(escolhidas: Coluna[]): Coluna[] {
  return (Object.keys(COLUNAS) as Coluna[]).filter(c => escolhidas.includes(c))
}

const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export function gerarExcelOportunidades(linhas: LinhaCsv[], c: ContextoExcel): Uint8Array {
  const usadas = colunasDaPlanilha(c.colunas).map(k => DEFINICOES[k])
  const colunas: ColunaXlsx[] = [
    { titulo: 'Objeto', tipo: 'texto', largura: 60 },
    ...usadas.flatMap(d => d.colunas),
    { titulo: 'Edital na fonte', tipo: 'link', largura: 16 },
    { titulo: 'Página na Central', tipo: 'link', largura: 16 },
    { titulo: 'Chave', tipo: 'texto', largura: 30 },
  ]
  const dados = linhas.map(o => [
    o.objeto,
    ...usadas.flatMap(d => d.valores(o)),
    o.link ? { texto: 'Abrir na fonte', url: o.link } : null,
    { texto: 'Abrir na Central', url: c.origem + paginaOportunidade(o.chave) },
    o.chave,
  ] as CelulaXlsx[])
  const pesquisa = descreverFiltro(c.filtro)
  const filtros: CelulaXlsx[][] = [
    ['Exportado em', quando.format(c.agora).replace(',', '')],
    ['Ordem', ORDENS[c.ordem].rotulo],
    ['Linhas exportadas', linhas.length],
    ['Total na pesquisa', c.total],
    ...(linhas.length < c.total ? [['Observação', `Só as primeiras ${linhas.length.toLocaleString('pt-BR')}, na ordem da tela.`] as CelulaXlsx[]] : []),
    ...(pesquisa.length ? pesquisa.map((p, i) => [i ? '' : 'Filtros', p]) : [['Filtros', 'Nenhum: todas as oportunidades']]),
    ['Pesquisa na Central', { texto: 'Abrir a mesma pesquisa', url: c.origem + c.enderecoPesquisa }],
  ]
  return gerarXlsx([
    { nome: 'Oportunidades', colunas, linhas: dados },
    { nome: 'Filtros', colunas: [{ titulo: 'Item', tipo: 'texto', largura: 22 }, { titulo: 'Valor', tipo: 'texto', largura: 90 }], linhas: filtros, tabela: false },
  ])
}

/** Nome do arquivo com a data de Brasília. */
export const nomeArquivoExcel = (hoje: string) => `oportunidades-${hoje}.xlsx`
