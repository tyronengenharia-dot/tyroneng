// Teste do item 2.052: favoritos e filtros por usuário, isolados por conta.
// Uso: copie esta pasta para um diretório temporário com PGlite instalado:
//   node teste-0034.mjs C:/Projetos/TyronGestão
// As instruções abaixo reproduzem o SQL que o PostgREST gera para os
// métodos usados em src/services/licitacaoPreferenciasService.ts.
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const GESTOR = '00000000-0000-0000-0000-000000000003'
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql',
  '0032_licitacao_campos_oficiais.sql', '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql'])
await db.exec(`insert into auth.users values ('${GESTOR}','gestor@x'); insert into public.profiles values ('${GESTOR}','gestor');`)

const como = (sub, fn, papel = 'authenticated') => comoUsuario(db, sub, papel, fn)
const q = (sql, p) => db.query(sql, p)
const favoritar = (chave, origem = 'sistema') =>
  q(`insert into public.licitacao_favoritos(chave, origem) values($1,$2) on conflict (usuario_id, chave) do nothing`, [chave, origem])
const salvarFiltros = valor =>
  q(`insert into public.licitacao_preferencias(contexto, valor, atualizada) values('monitor_pncp',$1,now())
     on conflict (usuario_id, contexto) do update set contexto = excluded.contexto, valor = excluded.valor, atualizada = excluded.atualizada`,
    [JSON.stringify(valor)])
const meus = () => q('select chave, origem from public.licitacao_favoritos order by chave').then(r => r.rows)

// Admin favorita, repete (sem duplicar) e importa do navegador.
await como(ADMIN, async () => {
  await favoritar('A-1'); await favoritar('A-1'); await favoritar('A-2', 'navegador')
  assert.deepEqual(await meus(), [{ chave: 'A-1', origem: 'sistema' }, { chave: 'A-2', origem: 'navegador' }])
  await salvarFiltros({ cidade: 'Niterói', termos: 'pavimentação' })
  await salvarFiltros({ cidade: 'Maricá', termos: 'drenagem' })
  assert.deepEqual((await q('select valor from public.licitacao_preferencias')).rows, [{ valor: { cidade: 'Maricá', termos: 'drenagem' } }])
})
console.log('admin: favoritos sem duplicação, origem registrada, filtros atualizados no mesmo registro')

// Gestor não vê nem altera o que é do admin.
await como(GESTOR, async () => {
  assert.deepEqual(await meus(), [])
  assert.deepEqual((await q('select * from public.licitacao_preferencias')).rows, [])
  await favoritar('G-1')
  await assert.rejects(q(`insert into public.licitacao_favoritos(usuario_id, chave) values($1,'invasao')`, [ADMIN]))
  const apagados = await q(`delete from public.licitacao_favoritos where chave = 'A-1'`)
  assert.equal(apagados.affectedRows, 0)
  await salvarFiltros({ cidade: 'Itaboraí' })
  await assert.rejects(q(`update public.licitacao_preferencias set usuario_id = $1`, [ADMIN]), /row-level security/)
  assert.equal((await q(`update public.licitacao_preferencias set valor = '{"cidade":"x"}' where usuario_id = $1`, [ADMIN])).affectedRows, 0)
})
await como(ADMIN, async () => assert.equal((await meus()).length, 2))
console.log('gestor: isolado do admin; não grava em nome de outro usuário nem apaga favorito alheio')

// Sem perfil de gestão e anônimo.
await como(SEM_PERFIL, async () => {
  await assert.rejects(favoritar('X'))
  await assert.rejects(salvarFiltros({ cidade: 'x' }))
  assert.deepEqual(await meus(), [])
})
await assert.rejects(como('', () => meus(), 'anon'))
console.log('sem perfil: leitura vazia e escrita negada; anônimo negado')

// Validações.
await como(ADMIN, async () => {
  await assert.rejects(favoritar(''))
  await assert.rejects(salvarFiltros({ termos: 'x'.repeat(20000) }))
  await assert.rejects(q(`insert into public.licitacao_preferencias(contexto, valor) values('Monitor PNCP','{}')`))
  await assert.rejects(q(`insert into public.licitacao_preferencias(contexto, valor) values('outro','[]')`))
  // Desfavoritar remove só o próprio registro.
  await q(`delete from public.licitacao_favoritos where chave = 'A-1'`)
  assert.deepEqual((await meus()).map(r => r.chave), ['A-2'])
})
await como(GESTOR, async () => assert.deepEqual((await meus()).map(r => r.chave), ['G-1']))
console.log('validações: chave vazia, filtros acima de 16 KB, contexto inválido e valor não objeto rejeitados')

// Exclusão do usuário remove seus registros.
await q(`delete from auth.users where id = $1`, [GESTOR])
assert.equal((await q(`select count(*)::int n from public.licitacao_favoritos where usuario_id = $1`, [GESTOR])).rows[0].n, 0)

await db.exec(migracao(repo, '0034_licitacao_favoritos_preferencias.down.sql'))
await db.exec(migracao(repo, '0034_licitacao_favoritos_preferencias.sql'))
console.log('reversão e reaplicação da 0034 conferidas')
console.log('OK — todos os testes passaram')
