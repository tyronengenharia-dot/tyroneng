// 2.098 · Exportação CSV da lista de Oportunidades, no formato que o Excel em português abre direto:
// UTF-8 com BOM (acentos), ponto e vírgula, quebra de linha CRLF, datas de Brasília dd/mm/aaaa hh:mm e
// valores com vírgula decimal. Texto que começa como fórmula (= + - @ tab, CR) ganha um apóstrofo,
// para a planilha não executar conteúdo vindo das fontes.
import { paginaOportunidade } from '@/lib/licitacaoOportunidades'

export const MAX_LINHAS_CSV = 10000
export const COLUNAS_CSV = 'chave,fontes,objeto,orgao,orgao_cnpj,municipio_unidade,ente_informante,modalidade,situacao,valor_estimado,' +
  'publicada_em,abertura_em,encerramento_em,processo,numero_compra,plataforma,link,primeira_observacao,atualizada'

export interface LinhaCsv {
  chave: string
  fontes: string[] | null
  objeto: string | null
  orgao: string | null
  orgao_cnpj: string | null
  municipio_unidade: string | null
  ente_informante: string | null
  modalidade: string | null
  situacao: string | null
  valor_estimado: number | string | null
  publicada_em: string | null
  abertura_em: string | null
  encerramento_em: string | null
  processo: string | null
  numero_compra: string | null
  plataforma: string | null
  link: string | null
}

const brasilia = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
export function dataCsv(instante: string | null): string {
  if (!instante) return ''
  const d = new Date(instante)
  return Number.isNaN(d.getTime()) ? '' : brasilia.format(d).replace(',', '')
}
export function valorCsv(v: number | string | null): string {
  if (v === null || v === '' || !Number.isFinite(Number(v))) return ''
  return Number(v).toFixed(2).replace('.', ',')
}
/** Célula de texto: neutraliza fórmula e põe entre aspas quando há separador, aspas ou quebra. */
export function celulaCsv(texto: string | null | undefined): string {
  let t = (texto ?? '').replace(/\r\n?/g, '\n')
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t
  return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

const CABECALHO = ['Objeto', 'Órgão', 'CNPJ do órgão', 'Município da unidade', 'Modalidade', 'Situação', 'Valor estimado (R$)',
  'Publicação', 'Início das propostas', 'Fim do prazo de propostas', 'Fontes', 'Processo', 'Número da compra', 'Plataforma',
  'Edital na fonte', 'Página na Central', 'Chave']

/** CSV completo (com BOM). `origem` monta o endereço absoluto da página na Central. */
export function gerarCsv(linhas: LinhaCsv[], origem: string): string {
  const corpo = linhas.map(o => [
    celulaCsv(o.objeto), celulaCsv(o.orgao), celulaCsv(o.orgao_cnpj), celulaCsv(o.municipio_unidade ?? o.ente_informante),
    celulaCsv(o.modalidade), celulaCsv(o.situacao), valorCsv(o.valor_estimado), dataCsv(o.publicada_em), dataCsv(o.abertura_em),
    dataCsv(o.encerramento_em), celulaCsv((o.fontes ?? []).join(', ')), celulaCsv(o.processo), celulaCsv(o.numero_compra),
    celulaCsv(o.plataforma), celulaCsv(o.link), celulaCsv(origem + paginaOportunidade(o.chave)), celulaCsv(o.chave),
  ].join(';'))
  return '﻿' + [CABECALHO.join(';'), ...corpo].join('\r\n') + '\r\n'
}

/** Nome do arquivo com a data de Brasília. */
export const nomeArquivoCsv = (hoje: string) => `oportunidades-${hoje}.csv`
