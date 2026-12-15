// Teste do 2.087 (estados de leitura da Central): falha de leitura é dita, falta de migração não conta como
// falha nas partes opcionais, e a leitura derrubada pela trava de login é repetida antes de virar aviso.
// Uso: node teste-leituras.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const L = await carregarTs(repo)('src/lib/licitacaoLeituras.ts')
const S = await carregarTs(repo)('src/lib/licitacaoSessao.ts')

// Falta de estrutura: códigos do Postgres e do PostgREST e as mensagens equivalentes.
for (const e of [{ code: '42P01' }, { code: '42703' }, { code: '42883' }, { code: 'PGRST200' }, { code: 'PGRST202' }, { code: 'PGRST204' },
  { code: 'PGRST205' }, { message: 'relation "public.licitacao_custos" does not exist' },
  { message: "Could not find the table 'public.licitacao_tarefas' in the schema cache" }]) {
  assert.equal(L.faltaEstrutura(e), true, JSON.stringify(e))
}
for (const e of [null, undefined, { code: '22023', message: 'Filtro inválido' }, { code: '57014', message: 'canceling statement due to statement timeout' },
  { message: 'TypeError: Failed to fetch' }, { message: 'AbortError: The operation was aborted' }, { code: '42501' }]) {
  assert.equal(L.faltaEstrutura(e), false, JSON.stringify(e))
}
console.log('falta de migração reconhecida; tempo esgotado, rede, trava e permissão não são')

const ok = { data: [], error: null }
const tempo = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }
const semTabela = { data: null, error: { code: 'PGRST205', message: 'Could not find the table' } }
assert.deepEqual(L.partesComFalha([['a', ok], ['b', null], ['c', undefined], ['d', { data: [] }]]), [])
assert.deepEqual(L.partesComFalha([['as favoritas', tempo], ['as tarefas', semTabela, true], ['os custos', tempo, true]]), ['as favoritas', 'os custos'])
assert.deepEqual(L.partesComFalha([['as tarefas', semTabela]]), ['as tarefas'], 'obrigatória: falta de tabela também é falha')
assert.deepEqual(L.partesComFalha([['as favoritas', [ok, tempo]], ['as favoritas', tempo]]), ['as favoritas'], 'várias leituras, um nome')
assert.deepEqual(L.partesComFalha([['as alterações', [ok, ok]], ['as versões', []]]), [])
console.log('partes com falha: na ordem, sem repetir, opcionais só com falha de verdade')

assert.equal(L.listaFalada([]), '')
assert.equal(L.listaFalada(['as favoritas']), 'as favoritas')
assert.equal(L.listaFalada(['a', 'b', 'c']), 'a, b e c')
assert.equal(L.fraseFalhaLeitura(['as favoritas', 'as tarefas']),
  'Não foi possível ler as favoritas e as tarefas. O que aparece nesta tela pode estar incompleto.')
console.log('frase do aviso')

// falhasDaTela: mesmos nomes, e o erro de cada parte no log (sem nada quando não há falha).
const original = console.error; const registros = []
console.error = (...a) => registros.push(a)
try {
  assert.deepEqual(L.falhasDaTela('o Painel', [['as favoritas', tempo], ['as tarefas', semTabela, true]]), ['as favoritas'])
  assert.deepEqual(L.falhasDaTela('o Painel', [['as tarefas', semTabela, true]]), [])
} finally { console.error = original }
assert.equal(registros.length, 1)
assert.equal(registros[0][0], 'Leitura incompleta em o Painel')
assert.deepEqual(registros[0][1], [{ nome: 'as favoritas', erros: [{ code: '57014', message: 'canceling statement due to statement timeout' }] }])
console.log('falhas registradas no log com o código do erro')

// A leitura derrubada pela trava (devolvida como { error }) é repetida; a falha de verdade não.
let n = 0
const r1 = await S.comNovaTentativa(async () => (++n < 2 ? { data: null, error: { name: 'AbortError', message: 'AbortError: The operation was aborted' } } : ok), 3, 1)
assert.equal(n, 2); assert.equal(r1.error, null)
n = 0
const r2 = await S.comNovaTentativa(async () => { n++; return tempo }, 3, 1)
assert.equal(n, 1); assert.equal(r2.error.code, '57014')
console.log('trava repetida; tempo esgotado devolvido na hora para virar aviso')

// Arquivos da rota: carregamento e erro na Central, com a API do Next 16 (retry).
const ler = p => readFileSync(`${repo}/${p}`, 'utf8')
assert.ok(existsSync(`${repo}/src/app/admin/licitacao/loading.tsx`))
const erro = ler('src/app/admin/licitacao/error.tsx')
assert.match(erro, /^'use client'/)
assert.match(erro, /retry: \(\) => void/)
assert.match(erro, /onClick=\{\(\) => retry\(\)\}/)
assert.doesNotMatch(erro, /error\.message/, 'a mensagem do servidor não é mostrada')
assert.match(ler('src/app/admin/licitacao/loading.tsx'), /role="status"/)
// As telas que usam o aviso.
for (const p of ['src/app/admin/licitacao/page.tsx', 'src/app/admin/licitacao/monitoramento/page.tsx',
  'src/app/admin/licitacao/monitoramento/kanban/page.tsx', 'src/app/admin/licitacao/monitoramento/calendario/page.tsx',
  'src/app/admin/licitacao/monitoramento/oportunidade/page.tsx', 'src/app/admin/licitacao/monitoramento/categorias/page.tsx']) {
  assert.match(ler(p), /<AvisoLeitura partes=/, p)
  assert.match(ler(p), /falhasDaTela\('/, p)
}
console.log('loading.tsx e error.tsx da Central; aviso nas 6 telas')

console.log('OK — todos os testes passaram')
