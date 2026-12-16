// Teste da 0068 (2.089 · central interna de notificações por usuário).
// Uso: node teste-0068.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const GESTOR = '00000000-0000-0000-0000-000000000003'
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const db = await criarBanco(repo, MIGRACOES_BASE)
await db.exec(`
  insert into auth.users values ('${GESTOR}', 'g@x'), ('${FUNCIONARIO}', 'f@x');
  insert into public.profiles values ('${GESTOR}', 'gestor'), ('${FUNCIONARIO}', 'funcionario');
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), titulo text not null);`)
const LIC = (await db.query(`insert into public.licitacoes (titulo) values ('Teste') returning id`)).rows[0].id

await db.exec(migracao(repo, '0068_licitacao_notificacoes.sql'))

const comoRobo = async fn => { await db.exec('set role service_role'); try { return await fn() } finally { await db.exec('reset role') } }
const notificar = (usuarios, tipo, evento, titulo, extra = {}) => comoRobo(async () => (await db.query(
  'select public.licitacao_notificar($1, $2, $3, $4, $5, $6, $7, $8) as n',
  [usuarios, tipo, evento, titulo, extra.texto ?? null, extra.chave ?? null, extra.licitacao ?? null, extra.link ?? null])).rows[0].n)
const erro = async fn => { try { await fn(); return null } catch (e) { return e.code } }
const como = (u, sql, params) => comoUsuario(db, u, 'authenticated', () => db.query(sql, params))
const minhas = async u => (await como(u, 'select titulo, lida_em, arquivada_em from public.licitacao_notificacoes order by titulo')).rows

// Robô entrega a toda a gestão (admin e gestor), não a funcionário nem a quem não tem perfil.
assert.equal(await notificar(null, 'aviso', 'teste:1', 'Para a gestão', { link: '/admin/licitacao/notificacoes' }), 2)
// Reprocessar o mesmo evento não duplica (base do 2.097).
assert.equal(await notificar(null, 'aviso', 'teste:1', 'Para a gestão'), 0)
// Só para pessoas indicadas; funcionário indicado continua de fora.
assert.equal(await notificar([GESTOR, FUNCIONARIO], 'alteracao', 'teste:2', 'Só para o gestor',
  { chave: 'PNCP-1', licitacao: LIC, link: '/admin/licitacao/monitoramento/oportunidade?chave=PNCP-1', texto: 'Retificação publicada.' }), 1)
assert.equal(await notificar([], 'aviso', 'teste:3', 'Ninguém'), 0)
console.log('robô entrega à gestão indicada (ou a toda), uma vez por evento; funcionário e sem perfil não recebem')

assert.deepEqual((await minhas(ADMIN)).map(r => r.titulo), ['Para a gestão'])
assert.deepEqual((await minhas(GESTOR)).map(r => r.titulo), ['Para a gestão', 'Só para o gestor'])
assert.deepEqual(await minhas(FUNCIONARIO), [])
assert.deepEqual(await minhas(SEM_PERFIL), [])
assert.equal(await erro(() => comoUsuario(db, '', 'anon', () => db.query('select * from public.licitacao_notificacoes'))), '42501')
console.log('cada pessoa vê só as próprias; funcionário, sem perfil e anônimo não veem nada')

// Marcar como lida e arquivar: só as próprias, só essas duas colunas.
const r = await como(ADMIN, `update public.licitacao_notificacoes set lida_em = now() where lida_em is null and arquivada_em is null`)
assert.equal(r.affectedRows, 1, '"marcar todas" do admin só pega a dele')
assert.equal((await minhas(GESTOR)).filter(n => n.lida_em).length, 0, 'as do gestor continuam não lidas')
const outra = await como(ADMIN, `update public.licitacao_notificacoes set arquivada_em = now() where titulo = 'Só para o gestor'`)
assert.equal(outra.affectedRows, 0, 'não arquiva a de outra pessoa')
await como(GESTOR, `update public.licitacao_notificacoes set arquivada_em = now(), lida_em = now() where titulo = 'Só para o gestor'`)
assert.ok((await minhas(GESTOR)).find(n => n.titulo === 'Só para o gestor').arquivada_em)
await como(GESTOR, `update public.licitacao_notificacoes set arquivada_em = null, lida_em = null where titulo = 'Só para o gestor'`)
assert.deepEqual((await minhas(GESTOR)).find(n => n.titulo === 'Só para o gestor'), { titulo: 'Só para o gestor', lida_em: null, arquivada_em: null })
for (const sql of [
  `update public.licitacao_notificacoes set titulo = 'mudado'`,
  `update public.licitacao_notificacoes set link = 'https://fora.com'`,
  `update public.licitacao_notificacoes set usuario_id = '${ADMIN}'`,
  `insert into public.licitacao_notificacoes (usuario_id, tipo, evento, titulo) values ('${GESTOR}', 'aviso', 'x', 'falso')`,
  `delete from public.licitacao_notificacoes`,
  `select public.licitacao_notificar(null, 'aviso', 'x', 'falso')`,
]) assert.equal(await erro(() => como(GESTOR, sql)), '42501', sql)
assert.equal(await erro(() => como(FUNCIONARIO, `update public.licitacao_notificacoes set lida_em = now()`)), null)
assert.equal((await minhas(GESTOR)).filter(n => n.lida_em).length, 0, 'funcionário não marca a do gestor')
console.log('quem recebe só marca como lida e arquiva as próprias; não cria, não apaga, não muda o conteúdo nem chama o robô')

// Regras do conteúdo: tipo conhecido, link só da Central, textos com tamanho.
for (const [tipo, extra, titulo] of [
  ['desconhecido', {}, 'x'], ['aviso', { link: 'https://fora.com' }, 'x'], ['aviso', { link: '/admin/obras' }, 'x'],
  ['aviso', { link: '//fora.com/admin/licitacao' }, 'x'], ['aviso', {}, '   '], ['aviso', { texto: 'a'.repeat(2001) }, 'x'],
]) assert.equal(await erro(() => notificar(null, tipo, 'ruim:' + Math.random(), titulo, extra)), '23514', JSON.stringify([tipo, extra]))
assert.equal(await notificar(null, 'prazo', 'teste:4', 'Link com filtro', { link: '/admin/licitacao/monitoramento?abertas=1' }), 2)
console.log('tipos conhecidos, link só da Central e textos com tamanho')

// Apagar a licitação apaga as notificações dela; apagar a pessoa apaga as dela.
await db.query(`delete from public.licitacoes where id = $1`, [LIC])
assert.equal((await minhas(GESTOR)).some(n => n.titulo === 'Só para o gestor'), false)
await db.query(`delete from public.profiles where id = $1`, [ADMIN]); await db.query(`delete from auth.users where id = $1`, [ADMIN])
assert.equal(Number((await db.query(`select count(*) n from public.licitacao_notificacoes where usuario_id = $1`, [ADMIN])).rows[0].n), 0)
console.log('notificações somem com a licitação e com a pessoa')

// Reverter e aplicar de novo.
await db.exec(migracao(repo, '0068_licitacao_notificacoes.down.sql'))
assert.equal((await db.query(`select to_regclass('public.licitacao_notificacoes') r`)).rows[0].r, null)
await db.exec(migracao(repo, '0068_licitacao_notificacoes.sql'))
console.log('reversão e nova aplicação')

console.log('OK — todos os testes passaram')
