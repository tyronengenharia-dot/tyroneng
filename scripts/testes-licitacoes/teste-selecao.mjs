// Teste do item 2.053: selecionar várias oportunidades e favoritar (ou tirar das favoritas) de uma vez.
// Regras puras de src/lib/licitacaoSelecao.ts; no PGlite, o SQL que o PostgREST gera para as chamadas
// da barra (SelecaoOportunidades.tsx), com as permissões da 0034; e a marcação da tela.
// Uso: copie esta pasta (com apoio.mjs) para um diretório temporário com PGlite instalado:
//   node teste-selecao.mjs C:/Projetos/TyronGestão
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, carregarTs } from './apoio.mjs'

const repo = process.argv[2]
const S = await carregarTs(repo)('src/lib/licitacaoSelecao.ts')

// Leitura da seleção guardada.
assert.deepEqual(S.lerSelecao(null), [])
assert.deepEqual(S.lerSelecao('lixo'), [])
assert.deepEqual(S.lerSelecao('{"a":1}'), [])
assert.deepEqual(S.lerSelecao(JSON.stringify(['A', ' B ', 'A', 7, '', null, 'x'.repeat(201), 'C'])), ['A', 'B', 'C'])
const muitas = Array.from({ length: 1500 }, (_, i) => 'K' + i)
assert.equal(S.lerSelecao(JSON.stringify(muitas)).length, S.LIMITE_SELECAO)
assert.equal(S.chaveArmazenada('abertas=1'), 'tyron-selecao:abertas=1')
console.log('seleção guardada: só textos válidos, sem repetir, até o limite; lixo vira seleção vazia')

// Marcar e desmarcar.
assert.deepEqual(S.alternarChave(['A'], 'B'), ['A', 'B'])
assert.deepEqual(S.alternarChave(['A', 'B'], 'A'), ['B'])
const cheia = muitas.slice(0, S.LIMITE_SELECAO)
assert.equal(S.alternarChave(cheia, 'NOVA').length, S.LIMITE_SELECAO)
assert.ok(!S.alternarChave(cheia, 'NOVA').includes('NOVA'))
assert.equal(S.alternarChave(cheia, 'K0').length, S.LIMITE_SELECAO - 1)   // desmarcar sempre pode
assert.deepEqual(S.marcarVarias(['X', 'A'], ['A', 'B', 'C'], true), ['X', 'A', 'B', 'C'])
assert.deepEqual(S.marcarVarias(['X', 'A', 'B'], ['A', 'B', 'C'], false), ['X'])
assert.equal(S.marcarVarias(muitas.slice(0, 990), muitas.slice(980, 1100), true).length, S.LIMITE_SELECAO)
assert.deepEqual([S.estadoDaPagina([], ['A']), S.estadoDaPagina(['A'], ['A', 'B']), S.estadoDaPagina(['B', 'A', 'Z'], ['A', 'B']), S.estadoDaPagina(['A'], [])],
  ['nenhuma', 'parte', 'todas', 'nenhuma'])
assert.deepEqual(S.emLotes([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
assert.deepEqual(S.emLotes([], 2), [])
assert.equal(S.emLotes(muitas).length, 15)
console.log('marcar: uma, a página toda ou várias, sem passar de 1.000; desmarcar sempre pode; estado da página; lotes de 100')

// Textos.
assert.equal(S.textoSelecionadas(1, 0), '1 selecionada')
assert.equal(S.textoSelecionadas(1234, 1210), '1.234 selecionadas (1.210 em outras páginas)')
assert.deepEqual([S.podeSelecionarTodas(151, 24), S.podeSelecionarTodas(151, 151), S.podeSelecionarTodas(7138, 24), S.podeSelecionarTodas(0, 0), S.podeSelecionarTodas(1000, 3)],
  [true, false, false, false, true])
assert.equal(S.resumoFavoritar(0, 0), 'Nada para favoritar.')
assert.equal(S.resumoFavoritar(3, 0), '3 oportunidades favoritadas.')
assert.equal(S.resumoFavoritar(1, 0), '1 oportunidade favoritada.')
assert.equal(S.resumoFavoritar(2, 1), '2 oportunidades favoritadas; 1 já era favorita.')
assert.equal(S.resumoFavoritar(1200, 3), '1.200 oportunidades favoritadas; 3 já eram favoritas.')
assert.equal(S.resumoFavoritar(0, 1), 'Ela já estava nas suas favoritas.')
assert.equal(S.resumoFavoritar(0, 4), 'Todas as 4 já estavam nas suas favoritas.')
assert.equal(S.resumoRemover(2, 2), '2 oportunidades saíram das suas favoritas.')
assert.equal(S.resumoRemover(1, 3), '1 oportunidade saiu das suas favoritas; 2 não eram favoritas.')
assert.equal(S.resumoRemover(2, 3), '2 oportunidades saíram das suas favoritas; 1 não era favorita.')
assert.equal(S.resumoRemover(0, 1), 'Ela não estava nas suas favoritas.')
assert.equal(S.resumoRemover(0, 5), 'Nenhuma delas estava nas suas favoritas.')
console.log('textos: contagem com milhar, singular e plural, quantas já eram ou não eram favoritas')

// Banco: o que a barra manda, como o PostgREST traduz (select in; insert on conflict do nothing; delete in returning).
const GESTOR = '00000000-0000-0000-0000-000000000003'
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql',
  '0032_licitacao_campos_oficiais.sql', '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql'])
await db.exec(`insert into auth.users values ('${GESTOR}','gestor@x'); insert into public.profiles values ('${GESTOR}','gestor');`)
const como = (sub, fn) => comoUsuario(db, sub, 'authenticated', fn)
const q = (sql, p) => db.query(sql, p)

async function favoritarLote(selecao) {
  let novas = 0, jaEram = 0
  for (const lote of S.emLotes(selecao)) {
    const existentes = new Set((await q('select chave from public.licitacao_favoritos where chave = any($1)', [lote])).rows.map(r => r.chave))
    const faltam = lote.filter(c => !existentes.has(c))
    for (const chave of faltam)
      await q(`insert into public.licitacao_favoritos(chave, origem) values($1,'sistema') on conflict (usuario_id, chave) do nothing`, [chave])
    novas += faltam.length; jaEram += existentes.size
  }
  return [novas, jaEram]
}
async function removerLote(selecao) {
  let removidas = 0
  for (const lote of S.emLotes(selecao))
    removidas += (await q('delete from public.licitacao_favoritos where chave = any($1) returning chave', [lote])).rows.length
  return removidas
}
const meus = () => q('select chave, origem from public.licitacao_favoritos order by chave').then(r => r.rows)

const selecao = Array.from({ length: 230 }, (_, i) => `00394494000136-1-${String(i).padStart(6, '0')}/2026`)
await como(ADMIN, async () => {
  await q(`insert into public.licitacao_favoritos(chave) values($1)`, [selecao[5]])
  assert.deepEqual(await favoritarLote(selecao), [229, 1])
  assert.equal((await meus()).length, 230)
  assert.ok((await meus()).every(f => f.origem === 'sistema'))
  assert.deepEqual(await favoritarLote(selecao.slice(0, 10)), [0, 10])          // repetir não duplica
  assert.equal(await removerLote([...selecao.slice(0, 120), 'NAO-FAVORITA']), 120)
  assert.equal((await meus()).length, 110)
})
console.log('admin: 230 em três lotes (1 já era), repetir não duplica, tirar 120 conta só as que eram favoritas')

await como(GESTOR, async () => {
  assert.deepEqual(await meus(), [])                                           // não vê as do admin
  assert.equal(await removerLote(selecao), 0)                                  // nem tira as do admin
  assert.deepEqual(await favoritarLote(selecao.slice(200)), [30, 0])           // as do admin não contam como dele
})
await como(ADMIN, async () => assert.equal((await meus()).length, 110))
await como(SEM_PERFIL, async () => {
  await assert.rejects(favoritarLote(['X-1']))
  assert.equal(await removerLote(selecao), 0)
})
console.log('gestor: seleção vale só para as próprias favoritas; sem perfil de gestão não favorita')

// Tela.
const tela = readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/page.tsx`, 'utf8')
const barra = readFileSync(`${repo}/src/components/licitacoes/SelecaoOportunidades.tsx`, 'utf8')
assert.equal(tela.match(/<CaixaSelecao chave=\{item\.chave\}/g)?.length, 3)           // cards, tabela e lista
assert.equal(tela.match(/<BotaoFavorito key=\{String\(/g)?.length, 3)                  // estrela segue o banco depois do lote
assert.match(tela, /<SelecaoOportunidades consulta=\{paramsOportunidades\(filtro\)\.toString\(\)\} chavesDaPagina=\{chaves\} total=\{total\} filtroBanco=\{p_filtro\}>/)
assert.match(tela, /<th className="w-8 py-2\.5 pl-3"><SelecionarPagina compacto \/><\/th>/)
assert.match(tela, /vista\.vista !== 'tabela' && <SelecionarPagina \/>/)
assert.match(barra, /^'use client'/)
assert.match(barra, /useSyncExternalStore\(assinar, \(\) => lerGuardada\(guardar\), \(\) => null\)/)
assert.match(barra, /\.upsert\(faltam\.map\(chave => \(\{ chave, origem: 'sistema' \}\)\), \{ onConflict: 'usuario_id,chave', ignoreDuplicates: true \}\)/)
assert.match(barra, /\.delete\(\)\.in\('chave', lote\)\.select\('chave'\)/)
assert.match(barra, /rpc\('licitacao_oportunidades_filtradas', \{ p_filtro: filtroBanco \}\)\s*\.select\('chave'\)\.order\('chave'\)\.limit\(LIMITE_SELECAO\)/)
assert.match(barra, /router\.refresh\(\)/)
assert.match(barra, /role=\{aviso\?\.erro \? 'alert' : 'status'\}/)
assert.match(barra, /aria-label=\{`Selecionar: \$\{rotulo/)
assert.match(barra, /caixa\.current\.indeterminate = estado === 'parte'/)
console.log('tela: caixa nas três formas, marcar a página, barra com favoritar, tirar, limpar e selecionar todas; aviso lido pelo leitor de tela')

console.log('OK — todos os testes passaram')
