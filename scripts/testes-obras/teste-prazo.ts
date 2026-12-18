// Testes do prazo em dias do topo da obra (OB1.06 do PLANO.obras.md, A4).
// Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-prazo.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-prazo.mjs --format=esm && node .tmp-prazo.mjs; rm -f .tmp-prazo.mjs
import { DIAS_DE_ALERTA, prazoDaObra, type PrazoDaObra } from '@/lib/prazoObra'
import type { ObraStatus } from '@/types'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }

const HOJE = '2026-12-17'
const obra = (status: ObraStatus, start_date: string | null, end_date?: string | null) => ({ status, start_date, end_date })
const ver = (p: PrazoDaObra | null) => (p ? `${p.texto} [${p.tom}]` : 'nada')
const igual = (p: PrazoDaObra | null, esperado: string, m: string) => ok(ver(p) === esperado, `${m}: ${ver(p)}`)

// ── 1. Obra em andamento: dias até o prazo ──
igual(prazoDaObra(obra('andamento', '2026-07-01', '2027-01-28'), HOJE), 'faltam 42 dias [neutro]', 'prazo longe')
igual(prazoDaObra(obra('andamento', '2026-07-01', '2026-12-25'), HOJE), 'faltam 8 dias [neutro]', 'um dia antes do alerta')
igual(prazoDaObra(obra('andamento', '2026-07-01', '2026-12-24'), HOJE), `faltam ${DIAS_DE_ALERTA} dias [alerta]`, `com ${DIAS_DE_ALERTA} dias, alerta`)
igual(prazoDaObra(obra('andamento', '2026-07-01', '2026-12-18'), HOJE), 'falta 1 dia [alerta]', 'amanhã, no singular')
igual(prazoDaObra(obra('andamento', '2026-07-01', HOJE), HOJE), 'termina hoje [alerta]', 'o prazo é hoje')
igual(prazoDaObra(obra('andamento', '2026-07-01', '2026-12-16'), HOJE), 'atrasada 1 dia [atraso]', 'passou um dia, no singular')
igual(prazoDaObra(obra('andamento', '2026-07-01', '2026-12-08'), HOJE), 'atrasada 9 dias [atraso]', 'passou 9 dias')
igual(prazoDaObra(obra('andamento', '2026-07-01', null), HOJE), 'sem prazo [neutro]', 'sem prazo no cadastro')
igual(prazoDaObra(obra('andamento', '2026-07-01'), HOJE), 'sem prazo [neutro]', 'sem o campo de prazo')
igual(prazoDaObra(obra('andamento', '2026-07-01', '28/01/2027'), HOJE), 'sem prazo [neutro]', 'data fora do formato não vira "termina hoje"')

// ── 2. A situação manda no que aparece ──
igual(prazoDaObra(obra('concluida', '2026-01-10', '2026-06-30'), HOJE), 'nada', 'concluída: nada (o selo já diz)')
igual(prazoDaObra(obra('cancelada', '2026-01-10', '2026-06-30'), HOJE), 'nada', 'cancelada: nada')
igual(prazoDaObra(obra('orcamento', '2027-03-01', '2027-09-30'), HOJE), 'início previsto mar/27 [neutro]', 'em orçamento: só o início previsto')
igual(prazoDaObra(obra('orcamento', null, '2027-09-30'), HOJE), 'nada', 'em orçamento sem início: nada')
igual(prazoDaObra(obra('a_iniciar', '2026-12-27', '2027-06-30'), HOJE), 'começa em 10 dias [neutro]', 'a iniciar: dias para começar')
igual(prazoDaObra(obra('a_iniciar', '2026-12-18', '2027-06-30'), HOJE), 'começa amanhã [neutro]', 'a iniciar: amanhã')
igual(prazoDaObra(obra('a_iniciar', HOJE, '2027-06-30'), HOJE), 'começa hoje [neutro]', 'a iniciar: hoje')
igual(prazoDaObra(obra('a_iniciar', '2026-12-10', '2027-06-30'), HOJE), 'início atrasado 7 dias [alerta]', 'a iniciar com o início vencido')
igual(prazoDaObra(obra('a_iniciar', null, '2027-01-28'), HOJE), 'faltam 42 dias [neutro]', 'a iniciar sem início: conta até o prazo')
igual(prazoDaObra(obra('pausada', '2026-07-01', '2027-01-28'), HOJE), 'faltam 42 dias [neutro]', 'pausada: o prazo do contrato continua correndo')
igual(prazoDaObra(obra('atrasada', '2026-07-01', '2027-01-28'), HOJE), 'faltam 42 dias [neutro]', 'situação "atrasada" marcada à mão: o prazo mostra a conta')

// ── 3. Contagem de dias ──
igual(prazoDaObra(obra('andamento', '2026-01-01', '2026-03-01'), '2026-02-27'), 'faltam 2 dias [alerta]', 'fevereiro de 2026 tem 28 dias')
igual(prazoDaObra(obra('andamento', '2028-01-01', '2028-03-01'), '2028-02-27'), 'faltam 3 dias [alerta]', 'fevereiro de 2028 tem 29 dias')
igual(prazoDaObra(obra('andamento', '2026-07-01', '2027-12-17'), HOJE), 'faltam 365 dias [neutro]', 'um ano inteiro')
igual(prazoDaObra(obra('andamento', '2026-07-01', '2027-01-28T00:00:00'), HOJE), 'faltam 42 dias [neutro]', 'data com hora: vale o dia')

// ── 4. Detalhe (dica ao passar o mouse) ──
ok(prazoDaObra(obra('andamento', '2026-07-01', '2027-01-28'), HOJE)?.detalhe === 'Prazo: 28/01/2027 · Início: 01/07/2026', 'a dica traz o prazo e o início por extenso')
ok(prazoDaObra(obra('andamento', null, null), HOJE)?.detalhe === 'Sem prazo no cadastro da obra', 'sem datas, a dica diz onde preencher')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
