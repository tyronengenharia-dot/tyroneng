// Teste da 0045 (gráficos de Indicadores: 2.009, 2.017, 2.024, 2.026, 2.027), com o filtro comum.
// Uso: node teste-0045.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql'])
// Dias corridos em Brasília a partir de hoje, ao meio-dia (evita a virada do dia).
const dia = n => `((now() at time zone 'America/Sao_Paulo')::date + ${n} + time '12:00') at time zone 'America/Sao_Paulo'`
let i = 0
const op = (o) => db.query(`insert into public.licitacao_oportunidades (chave, fontes, dados, atualizada, primeira_observacao, objeto, orgao,
    orgao_cnpj, valor_estimado, encerramento_em, situacao_id, situacao, esfera, busca)
  values ($1, '{PNCP}', '{}', now(), now(), $2, $3, $4, $5, ${o.prazo === null ? 'null' : dia(o.prazo)}, $6, $7, $8, to_tsvector('x'))`,
  [`c${++i}`, o.objeto ?? 'obra de reforma', o.orgao ?? null, o.cnpj ?? null, o.valor ?? null, o.situacaoId ?? null, o.situacao ?? null, o.esfera ?? null])
const P = { orgao: 'PREFEITURA A', cnpj: '11111111000111', esfera: 'M' }
await op({ ...P, valor: 50000, prazo: 1, situacaoId: 1, situacao: 'Divulgada' })        // até 2 dias, até 80 mil
await op({ ...P, valor: 80000, prazo: 2, situacaoId: 1, situacao: 'Divulgada' })        // até 2 dias, limite da faixa
await op({ ...P, valor: 80000.01, prazo: 3, situacaoId: 1, situacao: 'Divulgada' })     // 3 a 7, 80 mil a 500 mil
await op({ ...P, orgao: 'Prefeitura A (nome antigo)', valor: 2e6, prazo: 20, situacaoId: 2, situacao: 'Suspensa' })
await op({ orgao: 'Tribunal B', cnpj: '22222222000122', esfera: 'E', valor: 3e7, prazo: 45, situacaoId: 1, situacao: 'Divulgada' })
await op({ orgao: 'Fundo C', valor: null, prazo: 10 })                                   // TCE-RJ: sem CNPJ, situação, esfera, valor
await op({ orgao: 'fundo c ', valor: 600000, prazo: -5 })                                // encerrada; mesmo órgão pelo nome
await op({ orgao: 'Tribunal B', cnpj: '22222222000122', esfera: 'E', valor: 1e5, prazo: null, objeto: 'compra de papel' })  // sem prazo

const subir = () => db.exec(migracao(repo, '0045_licitacao_indicadores_graficos.sql'))
await subir(); await subir()
const ler = async (filtro = {}, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select public.licitacao_indicadores_graficos($1) g', [filtro]))).rows[0].g
await db.exec(`insert into public.profiles values ('${SEM_PERFIL}', 'funcionario') on conflict do nothing`)

const g = await ler()
assert.deepEqual(g.resumo, { total: 8, valor: 32910000.01, semValor: 1, abertas: 6, valorAbertas: 32210000.01, abertasSemValor: 1 })   // soma exata no banco
console.log('resumo: total, soma dos valores e quantas sem valor, no geral e nas abertas (2.017)')

const celula = (id, faixa) => g.situacaoPrazo.find(s => s.situacaoId === id && s.faixa === faixa)?.quantidade ?? 0
assert.deepEqual([celula(1, 1), celula(1, 2), celula(2, 4), celula(1, 5), celula(null, 3)], [2, 1, 1, 1, 1])
assert.equal(g.situacaoPrazo.reduce((s, c) => s + c.quantidade, 0), 6)   // só abertas; sem prazo e encerrada fora
assert.equal(g.situacaoPrazo.find(s => s.situacaoId === null).situacao, 'Sem situação oficial')
assert.deepEqual(g.faixasPrazo.map(f => [f.de, f.ate]), [[0, 2], [3, 7], [8, 15], [16, 30], [31, null]])
console.log('situação × prazo: só abertas, dias corridos de Brasília, limites inclusivos, sem situação à parte (2.009)')

assert.deepEqual(g.orgaos.map(o => [o.orgao, o.cnpj, o.quantidade, o.valor]), [
  ['PREFEITURA A', '11111111000111', 4, 2210000.01],
  ['Fundo C', null, 2, 600000],
  ['Tribunal B', '22222222000122', 2, 30100000],
])
console.log('órgãos: agrupados pelo CNPJ ou, sem ele, pelo nome sem diferença de caixa; nome mais frequente; ordem por quantidade e nome (2.024)')

assert.deepEqual(g.faixasValor.map(f => f.quantidade), [2, 2, 1, 1, 0, 1])
assert.deepEqual([g.faixasValor[1].minimo, g.faixasValor[1].maximo, g.faixasValor[0].minimo, g.faixasValor[5].maximo], [80000.01, 500000, null, null])
console.log('faixas de valor: limites sem sobreposição, sem valor fora das faixas (2.026)')

assert.deepEqual(g.esferas.map(e => [e.esfera, e.quantidade]), [['M', 4], ['E', 2], [null, 2]])
console.log('esferas com quantidade e valor; sem esfera à parte (2.027)')

// O mesmo filtro comum da tela Oportunidades.
const f = await ler({ abertas: true, esferas: ['M'] })
assert.deepEqual([f.resumo.total, f.orgaos.length, f.esferas.length], [4, 1, 1])
assert.equal((await ler({ termos: ['papel'] })).resumo.total, 1)
const vazio = await ler({ orgaos: ['ninguém'] })
assert.deepEqual([vazio.resumo.total, vazio.situacaoPrazo, vazio.orgaos, vazio.esferas, vazio.faixasValor.length], [0, [], [], [], 6])
await assert.rejects(ler({ invalido: 1 }), /filtro|inválid|desconhecid/i)
console.log('filtro comum aplicado; sem resultado, listas vazias; filtro inválido recusado')

// Quem não é gestão não lê oportunidades (RLS): tudo zero.
assert.equal((await ler({}, SEM_PERFIL)).resumo.total, 0)
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query(`select public.licitacao_indicadores_graficos('{}')`)), /permission denied/)
console.log('acesso: funcionário vê zero (RLS das oportunidades); anônimo recusado')

await db.exec(migracao(repo, '0045_licitacao_indicadores_graficos.down.sql'))
await db.exec(migracao(repo, '0045_licitacao_indicadores_graficos.down.sql'))
await subir()
console.log('reversão repetível e reaplicação')
console.log('OK — todos os testes passaram')
