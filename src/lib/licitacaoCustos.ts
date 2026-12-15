// 2.072 · Custos de participação de cada licitação (0059): categorias, totais, leitura de valores e erros.
// Garantia de proposta é dinheiro que volta: soma à parte do que foi gasto.
export type CategoriaCusto = 'garantia' | 'documentos' | 'viagem' | 'plataforma' | 'servicos' | 'outros'
export const CATEGORIAS_CUSTO: { id: CategoriaCusto; rotulo: string; exemplo: string }[] = [
  { id: 'documentos', rotulo: 'Documentos e certidões', exemplo: 'Certidões, autenticações, cópias, reconhecimento de firma' },
  { id: 'viagem', rotulo: 'Viagem e visita técnica', exemplo: 'Deslocamento, combustível, pedágio, hospedagem' },
  { id: 'plataforma', rotulo: 'Plataforma e cadastros', exemplo: 'Taxa do sistema de disputa, cadastro, certificado digital' },
  { id: 'servicos', rotulo: 'Serviços contratados', exemplo: 'Consultoria, orçamento terceirizado, despachante' },
  { id: 'garantia', rotulo: 'Garantia de proposta', exemplo: 'Caução, seguro-garantia ou fiança; volta depois do resultado' },
  { id: 'outros', rotulo: 'Outros', exemplo: 'Qualquer outro gasto para participar' },
]
export const LIMITE_DESCRICAO_CUSTO = 300

export interface CustoLinha {
  id: number
  categoria: CategoriaCusto
  descricao: string
  valor: number | string
  data: string
  devolvida_em: string | null
  criado_por: string
  criado_em: string
  editado_em: string | null
}

const numero = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const centavos = (n: number) => Math.round(n * 100) / 100

/** Gasto (sem garantias), garantias, a devolver e devolvidas; por categoria do gasto. */
export function resumoCustos(custos: Pick<CustoLinha, 'categoria' | 'valor' | 'devolvida_em'>[]) {
  let gasto = 0, garantias = 0, aDevolver = 0
  const porCategoria = new Map<CategoriaCusto, number>()
  for (const c of custos) {
    const v = numero(c.valor)
    if (c.categoria === 'garantia') { garantias += v; if (!c.devolvida_em) aDevolver += v; continue }
    gasto += v
    porCategoria.set(c.categoria, (porCategoria.get(c.categoria) ?? 0) + v)
  }
  return {
    gasto: centavos(gasto), garantias: centavos(garantias), aDevolver: centavos(aDevolver),
    porCategoria: CATEGORIAS_CUSTO.filter(c => porCategoria.has(c.id)).map(c => ({ ...c, valor: centavos(porCategoria.get(c.id)!) })),
  }
}

/** Painel: gasto dos últimos `meses` meses (pela data do custo) e garantias ainda a devolver (qualquer data). */
export function custosDoPeriodo(custos: Pick<CustoLinha, 'categoria' | 'valor' | 'data' | 'devolvida_em'>[], hoje: string, meses = 12) {
  const [a, m, d] = hoje.split('-').map(Number)
  const desde = new Date(Date.UTC(a, m - 1 - meses, d)).toISOString().slice(0, 10)
  const periodo = custos.filter(c => c.categoria !== 'garantia' && c.data > desde && c.data <= hoje)
  return { gasto: resumoCustos(periodo).gasto, aDevolver: resumoCustos(custos).aDevolver, desde }
}

/** "1.234,56", "1234.56", "R$ 1.234" → número; vazio, negativo, zero ou inválido → null. */
export function lerValor(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '')
  if (!t) return null
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return n > 0 && n < 1e13 ? n : null
}

export function validarCusto(f: { categoria: string; descricao: string; valor: string; data: string }, hoje: string):
  { ok: true; custo: { categoria: CategoriaCusto; descricao: string; valor: number; data: string } } | { ok: false; erro: string } {
  if (!CATEGORIAS_CUSTO.some(c => c.id === f.categoria)) return { ok: false, erro: 'Escolha a categoria.' }
  const descricao = f.descricao.trim()
  if (!descricao) return { ok: false, erro: 'Descreva o custo.' }
  if (descricao.length > LIMITE_DESCRICAO_CUSTO) return { ok: false, erro: `Use no máximo ${LIMITE_DESCRICAO_CUSTO} caracteres.` }
  const valor = lerValor(f.valor)
  if (valor === null) return { ok: false, erro: 'Informe um valor maior que zero, como 150,00.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data)) return { ok: false, erro: 'Informe a data do custo.' }
  if (f.data > hoje) return { ok: false, erro: 'A data do custo não pode ser no futuro.' }
  return { ok: true, custo: { categoria: f.categoria as CategoriaCusto, descricao, valor, data: f.data } }
}

export const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function mensagemErroCustos(erro: { code?: string; message?: string } | null | undefined): string {
  if (!erro) return ''
  if (erro.code === '42P01' || erro.code === 'PGRST205' || (/licitacao_custos/.test(erro.message ?? '') && /exist|schema cache/.test(erro.message ?? '')))
    return 'Os custos ainda não estão disponíveis: falta aplicar a migração 0059 no banco.'
  if (erro.code === '42501' || /row-level security|permission/.test(erro.message ?? '')) return 'Só quem lançou o custo ou um administrador pode alterá-lo.'
  if (erro.code === '23514') return /devolucao/.test(erro.message ?? '') ? 'A devolução precisa ser de uma garantia e não pode ser antes do lançamento.' : 'Confira os dados do custo.'
  return 'Não foi possível salvar o custo. Tente de novo.'
}
