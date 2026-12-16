// Testes dos indicadores da obra (item OB0.01 do PLANO.obras.md). Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-indicadores.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-indicadores.mjs --format=esm && node .tmp-indicadores.mjs
import {
  avancoFisico,
  avancoFisicoDetalhado,
  limitarPct,
  pesoDuracao,
  totalDoContrato,
  valorDaObra,
  type EtapaAvanco,
} from '@/lib/indicadoresObra'
import { avancoFisico as avancoDoPainel, resumoObra } from '@/lib/painel/calculos'
import type { DadosPainel, EtapaPainel } from '@/lib/painel/dados'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const perto = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= tol

const etapa = (pf: number | null, dur?: number | null, ini?: string | null, fim?: string | null): EtapaAvanco =>
  ({ percentual_fisico: pf, duracao_dias: dur ?? null, data_inicio: ini ?? null, data_fim: fim ?? null })

// ── 1. Sem etapas ──────────────────────────────────────────────────────────────
let d = avancoFisicoDetalhado([])
ok(d.pct === 0 && d.criterio === 'sem_etapas', 'sem etapas: 0% e critério "sem_etapas"')

// ── 2. Etapas sem duração nem datas: média simples ────────────────────────────
d = avancoFisicoDetalhado([etapa(100), etapa(0), etapa(50)])
ok(perto(d.pct, 50) && d.criterio === 'media_simples', 'sem duração: média simples (100, 0, 50 → 50%)')

// ── 3. Durações diferentes: a etapa longa pesa mais ──────────────────────────
// 10 dias a 100% + 30 dias a 0% → 25%; a média simples daria 50%
d = avancoFisicoDetalhado([etapa(100, 10), etapa(0, 30)])
ok(perto(d.pct, 25) && d.criterio === 'duracao', 'ponderado: 10 d a 100% + 30 d a 0% = 25%')

// ── 4. Sem duração, mas com datas: peso = dias do início ao fim (inclusive) ──
ok(pesoDuracao(etapa(0, null, '2027-01-01', '2027-01-10')) === 10, 'peso pelas datas: 01/01 a 10/01 = 10 dias')
ok(pesoDuracao(etapa(0, 0, '2027-03-01', '2027-03-31')) === 31, 'duração 0 cai para as datas (março = 31 dias)')
ok(pesoDuracao(etapa(0, null, '2027-02-10', '2027-02-01')) === 1, 'fim antes do início: peso mínimo 1')
ok(pesoDuracao(etapa(0, null, '2027-02-10', null)) === 0, 'sem data de fim e sem duração: peso 0')
d = avancoFisicoDetalhado([etapa(100, null, '2027-01-01', '2027-01-10'), etapa(50, 30)])
ok(perto(d.pct, (100 * 10 + 50 * 30) / 40), 'mistura duração e datas: (100×10 + 50×30) / 40')

// ── 5. Tudo pronto ─────────────────────────────────────────────────────────────
ok(perto(avancoFisico([etapa(100, 5), etapa(100, 50), etapa(100)]), 100), 'todas a 100%: 100%')

// ── 6. Valores fora da faixa ──────────────────────────────────────────────────
ok(limitarPct(150) === 100 && limitarPct(-20) === 0, 'percentual limitado entre 0 e 100')
ok(limitarPct(null) === 0 && limitarPct(Number.NaN) === 0 && limitarPct(undefined) === 0, 'vazio ou inválido conta como 0')
ok(perto(avancoFisico([etapa(150, 10), etapa(-10, 10)]), 50), '150% e −10% viram 100% e 0%')

// ── 7. Mesmo número que o app do cliente (regra antiga, congelada aqui) ──────
// Cópia da conta que estava em src/lib/painel/calculos.ts até 15/12/2026.
const DIA = 86_400_000
const diaAntigo = (iso: string | null | undefined) => {
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}
const limitarAntigo = (v: number) => Math.min(100, Math.max(0, v))
const duracaoAntiga = (e: EtapaPainel) => {
  if (e.duracao_dias && e.duracao_dias > 0) return e.duracao_dias
  const i = diaAntigo(e.data_inicio)
  const f = diaAntigo(e.data_fim)
  return i != null && f != null ? Math.max(1, Math.round((f - i) / DIA) + 1) : 0
}
const avancoAntigo = (etapas: EtapaPainel[]) => {
  if (!etapas.length) return 0
  const pesos = etapas.map(duracaoAntiga)
  const soma = pesos.reduce((a, b) => a + b, 0)
  if (soma > 0) return etapas.reduce((s, e, i) => s + limitarAntigo(e.percentual_fisico ?? 0) * pesos[i], 0) / soma
  return etapas.reduce((s, e) => s + limitarAntigo(e.percentual_fisico ?? 0), 0) / etapas.length
}

// Gerador determinístico (sem Math.random: o teste repete igual)
let semente = 20261215
const aleatorio = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648 }
const dataAleatoria = () => {
  const d0 = Date.UTC(2026, 0, 1) + Math.floor(aleatorio() * 900) * DIA
  return new Date(d0).toISOString().slice(0, 10)
}
const etapaAleatoria = (i: number): EtapaPainel => {
  const ini = aleatorio() < 0.8 ? dataAleatoria() : null
  const fim = aleatorio() < 0.8 ? dataAleatoria() : null
  const r = aleatorio()
  return {
    id: `e${i}`, nome: `Etapa ${i}`, ordem: i,
    data_inicio: ini, data_fim: fim,
    duracao_dias: r < 0.4 ? null : r < 0.5 ? 0 : Math.floor(aleatorio() * 120),
    percentual_fisico: aleatorio() < 0.1 ? null : Math.round(aleatorio() * 130 - 15),
    status: null,
  }
}
let iguais = 0
const CASOS = 2000
for (let c = 0; c < CASOS; c++) {
  const etapas = Array.from({ length: Math.floor(aleatorio() * 12) }, (_, i) => etapaAleatoria(i))
  const novo = avancoDoPainel(etapas)
  const antigo = avancoAntigo(etapas)
  if (novo === antigo && novo === avancoFisico(etapas)) iguais++
  else if (falhas < 5) console.log('  diferença:', JSON.stringify({ etapas, novo, antigo }))
}
ok(iguais === CASOS, `app do cliente: ${iguais}/${CASOS} casos com o mesmo número de antes (e igual ao do sistema)`)

// resumoObra do app do cliente continua usando a mesma conta
const dados = {
  obra: { data_inicio: '2027-01-01', data_fim: '2027-03-31', status: 'andamento' },
  etapas: [
    { id: 'a', nome: 'Fundação', ordem: 1, data_inicio: '2027-01-01', data_fim: '2027-01-31', duracao_dias: 31, percentual_fisico: 100, status: 'concluida' },
    { id: 'b', nome: 'Estrutura', ordem: 2, data_inicio: '2027-02-01', data_fim: '2027-03-31', duracao_dias: 59, percentual_fisico: 20, status: 'em_andamento' },
  ],
  decisoes: [], diario: [],
} as unknown as DadosPainel
ok(perto(resumoObra(dados, '2027-02-15').avanco, (100 * 31 + 20 * 59) / 90), 'resumo do app do cliente: (100×31 + 20×59) / 90')

// ── 8. Valor do contrato ──────────────────────────────────────────────────────
const blocos = [
  { categorias: [{ itens: [{ quantidade: 2, valor_unitario: 100 }, { quantidade: 0.5, valor_unitario: 40 }] }] },
  { categorias: [{ itens: [{ quantidade: 1, valor_unitario: 1000 }] }, { itens: [] }] },
]
ok(totalDoContrato(blocos) === 1220, 'contrato: 2×100 + 0,5×40 + 1×1000 = 1220')
ok(totalDoContrato([]) === 0, 'sem blocos: contrato 0')

let v = valorDaObra({ vendaFechada: true, totalContrato: 1220, aditivos: 1, orcamentoCadastro: 900 })
ok(v.tipo === 'contrato' && v.valor === 1220 && v.aditivos === 1, 'Venda fechada: vale o contrato, não o cadastro')
v = valorDaObra({ vendaFechada: false, totalContrato: 800, aditivos: 0, orcamentoCadastro: 900 })
ok(v.tipo === 'venda_aberta' && v.valor === 800, 'Venda com itens e aberta: "Venda em aberto"')
v = valorDaObra({ vendaFechada: false, totalContrato: 0, aditivos: 0, orcamentoCadastro: 900 })
ok(v.tipo === 'estimado' && v.valor === 900, 'sem Venda: valor do cadastro, marcado estimado')
v = valorDaObra({ vendaFechada: false, totalContrato: 0, aditivos: 0, orcamentoCadastro: null })
ok(v.tipo === 'nenhum', 'sem Venda e sem cadastro: nada')
v = valorDaObra({ vendaFechada: false, totalContrato: 0, aditivos: 0, orcamentoCadastro: 0 })
ok(v.tipo === 'nenhum', 'cadastro zerado conta como vazio')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
