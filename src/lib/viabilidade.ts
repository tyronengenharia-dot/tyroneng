// Estudo de viabilidade de empreendimento próprio (item 7.03).
// Fluxo de caixa mensal do ponto de vista da Tyron: o que sai do caixa (terreno,
// projetos, obra, corretagem, impostos, outras despesas) e o que entra (vendas).
// Daí saem lucro, margem, TIR, VPL, a EXPOSIÇÃO MÁXIMA de caixa (o pior saldo
// acumulado: quanto do caixa fica preso no pico) e o payback.
// Código puro: roda no navegador e nos testes. Valores em reais; mês 0 = data-base.

export type FonteCustoObra = 'manual' | 'm2' | 'orcamento'
export type ModoVenda = 'apos_pronto' | 'na_planta'

export type Premissas = {
  v: 1
  /** Mês 0 do estudo, "AAAA-MM" */
  data_base: string
  terreno: {
    valor: number
    /** Mês da compra (0 = data-base) */
    mes: number
    /** ITBI, escritura e registro, em % do valor */
    custos_pct: number
  }
  projetos: {
    /** Projetos, aprovação na prefeitura, licenças, sondagem */
    valor: number
    mes_inicio: number
    meses: number
  }
  obra: {
    fonte: FonteCustoObra
    /** Custo total (fonte manual) */
    custo: number
    /** Custo por m² e área construída (fonte m2) */
    custo_m2: number
    area: number
    mes_inicio: number
    meses: number
  }
  vendas: {
    /** Valor Geral de Vendas: soma dos preços de todas as unidades */
    vgv: number
    modo: ModoVenda
    /** Meses para vender o que sobrar depois de pronto (recebimento à vista ou pelo banco do comprador) */
    meses_venda: number
    /** Na planta: % do VGV vendido até a entrega */
    planta_pct_vendido: number
    /** Na planta: % do preço que o comprador paga durante a obra (o resto na entrega) */
    planta_pct_pago_obra: number
  }
  corretagem_pct: number
  /** Impostos sobre a receita recebida (RET: 4%, a confirmar com o contador) */
  impostos_pct: number
  /** Marketing, stand, IPTU e condomínio das unidades em estoque, administração: do início da obra ao fim das vendas */
  outras: { valor: number }
  /** Custo de oportunidade do caixa, % ao ano (para o VPL) */
  taxa_anual: number
}

export const PREMISSAS_PADRAO = (dataBase: string): Premissas => ({
  v: 1,
  data_base: dataBase,
  terreno: { valor: 0, mes: 0, custos_pct: 4 },
  projetos: { valor: 0, mes_inicio: 0, meses: 4 },
  obra: { fonte: 'm2', custo: 0, custo_m2: 0, area: 0, mes_inicio: 4, meses: 12 },
  vendas: { vgv: 0, modo: 'apos_pronto', meses_venda: 6, planta_pct_vendido: 50, planta_pct_pago_obra: 30 },
  corretagem_pct: 5,
  impostos_pct: 4,
  outras: { valor: 0 },
  taxa_anual: 12,
})

export type LinhaFluxo = {
  mes: number
  /** "jan/27" */
  rotulo: string
  vendas: number
  terreno: number
  projetos: number
  obra: number
  corretagem: number
  impostos: number
  outras: number
  /** Soma das saídas (positiva) */
  saidas: number
  liquido: number
  acumulado: number
}

export type Resultado = {
  fluxo: LinhaFluxo[]
  vgv: number
  custoObra: number
  totais: { terreno: number; projetos: number; obra: number; corretagem: number; impostos: number; outras: number; saidas: number }
  lucro: number
  /** lucro / VGV */
  margemVgv: number | null
  /** lucro / saídas */
  margemCusto: number | null
  /** Maior saldo negativo acumulado (positivo = quanto de caixa fica preso) */
  exposicaoMax: number
  mesExposicaoMax: number
  /** lucro / exposição máxima: quanto cada real preso no pico devolve de lucro */
  retornoSobrePico: number | null
  /** Primeiro mês a partir do qual o acumulado não volta a ficar negativo */
  payback: number | null
  tirMensal: number | null
  tirAnual: number | null
  vpl: number
  /** Mês em que a obra termina (entrega) e mês da última venda */
  mesEntrega: number
  mesFim: number
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export function rotuloMes(dataBase: string, mes: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(dataBase)
  if (!m) return `M${mes}`
  const total = Number(m[1]) * 12 + Number(m[2]) - 1 + mes
  return `${MESES[total % 12]}/${String(Math.floor(total / 12)).slice(-2)}`
}

const num = (x: unknown, min = 0, max = 1e12) => {
  const n = typeof x === 'number' && Number.isFinite(x) ? x : 0
  return Math.min(max, Math.max(min, n))
}
const inteiro = (x: unknown, min = 0, max = 240) => Math.round(num(x, min, max))

/** Corrige valores fora da faixa (campo vazio, negativo, mês absurdo) antes de calcular. */
export function normalizar(p: Partial<Premissas> & { data_base?: string }): Premissas {
  const dataBase = /^\d{4}-(0[1-9]|1[0-2])$/.test(p.data_base ?? '') ? p.data_base! : '2027-01'
  const base = PREMISSAS_PADRAO(dataBase)
  const t = { ...base.terreno, ...p.terreno }
  const pr = { ...base.projetos, ...p.projetos }
  const o = { ...base.obra, ...p.obra }
  const v = { ...base.vendas, ...p.vendas }
  return {
    v: 1,
    data_base: dataBase,
    terreno: { valor: num(t.valor), mes: inteiro(t.mes), custos_pct: num(t.custos_pct, 0, 100) },
    projetos: { valor: num(pr.valor), mes_inicio: inteiro(pr.mes_inicio), meses: inteiro(pr.meses, 1) },
    obra: {
      fonte: (['manual', 'm2', 'orcamento'] as const).includes(o.fonte) ? o.fonte : 'manual',
      custo: num(o.custo),
      custo_m2: num(o.custo_m2),
      area: num(o.area),
      mes_inicio: inteiro(o.mes_inicio),
      meses: inteiro(o.meses, 1),
    },
    vendas: {
      vgv: num(v.vgv),
      modo: v.modo === 'na_planta' ? 'na_planta' : 'apos_pronto',
      meses_venda: inteiro(v.meses_venda, 1),
      planta_pct_vendido: num(v.planta_pct_vendido, 0, 100),
      planta_pct_pago_obra: num(v.planta_pct_pago_obra, 0, 100),
    },
    corretagem_pct: num(p.corretagem_pct ?? base.corretagem_pct, 0, 100),
    impostos_pct: num(p.impostos_pct ?? base.impostos_pct, 0, 100),
    outras: { valor: num(p.outras?.valor) },
    taxa_anual: num(p.taxa_anual ?? base.taxa_anual, 0, 1000),
  }
}

/** Custo da obra conforme a fonte escolhida. `orcamento` = Custo Planejado da obra vinculada. */
export function custoDaObra(p: Premissas, orcamento: number | null): number {
  if (p.obra.fonte === 'm2') return p.obra.custo_m2 * p.obra.area
  if (p.obra.fonte === 'orcamento') return orcamento ?? 0
  return p.obra.custo
}

/** Distribui `total` em `meses` partes, seguindo `pesos` (do cronograma) ou por igual. */
function distribuir(total: number, meses: number, pesos?: number[] | null): number[] {
  if (pesos && pesos.length === meses) {
    const soma = pesos.reduce((a, b) => a + Math.max(0, b), 0)
    if (soma > 0) return pesos.map(w => (total * Math.max(0, w)) / soma)
  }
  return Array.from({ length: meses }, () => total / meses)
}

/**
 * Pesos mensais da obra a partir do cronograma: cada etapa espalha o seu valor
 * (ou, sem valor, a sua duração) pelos dias que ocupa em cada mês.
 * Devolve `meses` pesos contados do mês da primeira etapa.
 */
export function curvaDoCronograma(
  etapas: { data_inicio: string; data_fim: string; valor?: number | null }[],
): { pesos: number[]; meses: number } | null {
  const validas = etapas
    .map(e => ({ i: Date.parse(`${e.data_inicio}T00:00:00Z`), f: Date.parse(`${e.data_fim}T00:00:00Z`), v: Number(e.valor) || 0 }))
    .filter(e => Number.isFinite(e.i) && Number.isFinite(e.f) && e.f >= e.i)
  if (!validas.length) return null
  const usaValor = validas.some(e => e.v > 0)
  const ini = new Date(Math.min(...validas.map(e => e.i)))
  const idx = (t: number) => {
    const d = new Date(t)
    return (d.getUTCFullYear() - ini.getUTCFullYear()) * 12 + d.getUTCMonth() - ini.getUTCMonth()
  }
  const meses = Math.max(...validas.map(e => idx(e.f))) + 1
  if (meses > 240) return null
  const pesos = Array(meses).fill(0)
  const DIA = 86400000
  for (const e of validas) {
    const dias = Math.round((e.f - e.i) / DIA) + 1
    const peso = usaValor ? e.v : dias
    for (let t = e.i; t <= e.f; t += DIA) pesos[idx(t)] += peso / dias
  }
  return { pesos, meses }
}

function tir(fluxo: number[]): number | null {
  if (!fluxo.some(x => x < 0) || !fluxo.some(x => x > 0)) return null
  const vpl = (r: number) => fluxo.reduce((a, x, t) => a + x / (1 + r) ** t, 0)
  // Bissecção entre -99% e 100% ao mês: robusta para fluxos de obra (sai antes, entra depois)
  let lo = -0.99
  let hi = 1
  let flo = vpl(lo)
  const fhi = vpl(hi)
  if (Math.sign(flo) === Math.sign(fhi)) return null
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    const fm = vpl(mid)
    if (Math.abs(fm) < 1e-7) return mid
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid
      flo = fm
    } else hi = mid
  }
  return (lo + hi) / 2
}

export function calcular(
  entrada: Premissas,
  opcoes: { orcamento?: number | null; curvaObra?: number[] | null } = {},
): Resultado {
  const p = normalizar(entrada)
  const custoObra = custoDaObra(p, opcoes.orcamento ?? null)
  const mesEntrega = p.obra.mes_inicio + p.obra.meses
  const vendaAposPronto = p.vendas.modo === 'na_planta' ? 1 - p.vendas.planta_pct_vendido / 100 : 1
  const temVendaDepois = vendaAposPronto > 1e-9
  const mesFim = Math.max(
    p.terreno.mes,
    p.projetos.mes_inicio + p.projetos.meses - 1,
    mesEntrega - 1,
    temVendaDepois ? mesEntrega + p.vendas.meses_venda - 1 : mesEntrega,
  )
  const n = mesFim + 1
  const linhas = Array.from({ length: n }, (_, mes) => ({
    mes, vendas: 0, terreno: 0, projetos: 0, obra: 0, corretagem: 0, impostos: 0, outras: 0,
  }))
  const soma = (mes: number, campo: 'vendas' | 'terreno' | 'projetos' | 'obra' | 'corretagem' | 'outras', v: number) => {
    if (mes >= 0 && mes < n) linhas[mes][campo] += v
  }

  soma(p.terreno.mes, 'terreno', p.terreno.valor * (1 + p.terreno.custos_pct / 100))
  distribuir(p.projetos.valor, p.projetos.meses).forEach((v, i) => soma(p.projetos.mes_inicio + i, 'projetos', v))
  distribuir(custoObra, p.obra.meses, opcoes.curvaObra).forEach((v, i) => soma(p.obra.mes_inicio + i, 'obra', v))

  const vgv = p.vendas.vgv
  const corretagem = p.corretagem_pct / 100
  if (p.vendas.modo === 'na_planta' && p.vendas.planta_pct_vendido > 0) {
    // Vendas por igual nos meses de obra; o comprador paga parte durante a obra
    // (do mês da venda até o mês anterior à entrega) e o resto na entrega.
    const vendidoPorMes = (vgv * p.vendas.planta_pct_vendido) / 100 / p.obra.meses
    const pagoObra = p.vendas.planta_pct_pago_obra / 100
    for (let k = 0; k < p.obra.meses; k++) {
      const mesVenda = p.obra.mes_inicio + k
      soma(mesVenda, 'corretagem', vendidoPorMes * corretagem)
      const parcelas = mesEntrega - mesVenda
      for (let j = 0; j < parcelas; j++) soma(mesVenda + j, 'vendas', (vendidoPorMes * pagoObra) / parcelas)
      soma(mesEntrega, 'vendas', vendidoPorMes * (1 - pagoObra))
    }
  }
  if (temVendaDepois) {
    const porMes = (vgv * vendaAposPronto) / p.vendas.meses_venda
    for (let k = 0; k < p.vendas.meses_venda; k++) {
      soma(mesEntrega + k, 'vendas', porMes)
      soma(mesEntrega + k, 'corretagem', porMes * corretagem)
    }
  }
  // Outras despesas: do início da obra ao fim das vendas
  const iniOutras = Math.min(p.obra.mes_inicio, mesFim)
  distribuir(p.outras.valor, mesFim - iniOutras + 1).forEach((v, i) => soma(iniOutras + i, 'outras', v))

  let acumulado = 0
  const fluxo: LinhaFluxo[] = linhas.map(l => {
    const impostos = (l.vendas * p.impostos_pct) / 100
    const saidas = l.terreno + l.projetos + l.obra + l.corretagem + impostos + l.outras
    const liquido = l.vendas - saidas
    acumulado += liquido
    return { ...l, rotulo: rotuloMes(p.data_base, l.mes), impostos, saidas, liquido, acumulado }
  })

  const tot = (k: keyof Resultado['totais']) => fluxo.reduce((a, l) => a + l[k], 0)
  const totais = {
    terreno: tot('terreno'), projetos: tot('projetos'), obra: tot('obra'), corretagem: tot('corretagem'),
    impostos: tot('impostos'), outras: tot('outras'), saidas: tot('saidas'),
  }
  const receita = fluxo.reduce((a, l) => a + l.vendas, 0)
  const lucro = receita - totais.saidas

  let exposicaoMax = 0
  let mesExposicaoMax = 0
  for (const l of fluxo) if (-l.acumulado > exposicaoMax + 1e-9) { exposicaoMax = -l.acumulado; mesExposicaoMax = l.mes }

  let payback: number | null = null
  if (fluxo.length && fluxo[fluxo.length - 1].acumulado >= 0) {
    payback = 0
    for (const l of fluxo) if (l.acumulado < -1e-6) payback = l.mes + 1
    if (payback > mesFim) payback = null
  }

  const liquidos = fluxo.map(l => l.liquido)
  const tirMensal = tir(liquidos)
  const r = (1 + p.taxa_anual / 100) ** (1 / 12) - 1
  const vpl = liquidos.reduce((a, x, t) => a + x / (1 + r) ** t, 0)

  return {
    fluxo,
    vgv,
    custoObra,
    totais,
    lucro,
    margemVgv: vgv > 0 ? lucro / vgv : null,
    margemCusto: totais.saidas > 0 ? lucro / totais.saidas : null,
    exposicaoMax,
    mesExposicaoMax,
    retornoSobrePico: exposicaoMax > 0 ? lucro / exposicaoMax : null,
    payback,
    tirMensal,
    tirAnual: tirMensal === null ? null : (1 + tirMensal) ** 12 - 1,
    vpl,
    mesEntrega,
    mesFim,
  }
}

export type Cenario = { id: string; nome: string; descricao: string; r: Resultado }

/** Sensibilidade: o que acontece se o preço cair, a obra encarecer ou atrasar, ou a venda demorar. */
export function cenarios(p: Premissas, opcoes: { orcamento?: number | null; curvaObra?: number[] | null } = {}): Cenario[] {
  const base = normalizar(p)
  const custo = custoDaObra(base, opcoes.orcamento ?? null)
  const com = (mudar: (q: Premissas) => void, curva = opcoes.curvaObra) => {
    const q: Premissas = structuredClone(base)
    mudar(q)
    return calcular(q, { ...opcoes, curvaObra: curva })
  }
  return [
    { id: 'base', nome: 'Base', descricao: 'As premissas do estudo', r: calcular(base, opcoes) },
    { id: 'preco', nome: 'Preço −10%', descricao: 'Vendas 10% abaixo do previsto', r: com(q => { q.vendas.vgv *= 0.9 }) },
    {
      id: 'custo', nome: 'Obra +10%', descricao: 'Custo de obra 10% acima',
      r: com(q => { q.obra.fonte = 'manual'; q.obra.custo = custo * 1.1 }),
    },
    { id: 'prazo', nome: 'Obra +3 meses', descricao: 'Mesmo custo, três meses a mais', r: com(q => { q.obra.meses += 3 }, null) },
    { id: 'venda', nome: 'Venda +6 meses', descricao: 'Vendas levam seis meses a mais', r: com(q => { q.vendas.meses_venda += 6 }) },
    {
      id: 'pior', nome: 'Tudo junto', descricao: 'Preço −10%, obra +10% e +3 meses, venda +6 meses',
      r: com(q => {
        q.vendas.vgv *= 0.9
        q.obra.fonte = 'manual'
        q.obra.custo = custo * 1.1
        q.obra.meses += 3
        q.vendas.meses_venda += 6
      }, null),
    },
  ]
}
