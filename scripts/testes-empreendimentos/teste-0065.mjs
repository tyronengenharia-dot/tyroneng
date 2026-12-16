// Teste da migration 0065 (empreendimentos próprios) num Postgres embutido. Não toca no banco real.
// Rodar na raiz: npm i --no-save @electric-sql/pglite@0.3
//   node scripts/testes-empreendimentos/teste-0065.mjs supabase/migrations/0065_empreendimentos.sql supabase/migrations/0065_empreendimentos.down.sql
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const [, , up, down] = process.argv
const db = new PGlite()
let falhas = 0
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const q = async (sql, p) => (await db.query(sql, p)).rows
async function como(claims, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false); set role authenticated;`)
  try { return await fn() } finally { await db.exec('reset role;') }
}
async function erro(p) { try { await p; return null } catch (e) { return e.code ?? e.message } }
const ADM = '11111111-1111-1111-1111-111111111111', GES = '22222222-2222-2222-2222-222222222222', FUN = '33333333-3333-3333-3333-333333333333', CLI = '44444444-4444-4444-4444-444444444444'
const OBRA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const adm = { sub: ADM }, ges = { sub: GES }, fun = { sub: FUN }, cli = { sub: CLI }

await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub', '')::uuid $$;
grant usage on schema auth to authenticated, anon;
create table public.profiles (id uuid primary key, role text);
create table public.obras (id uuid primary key, name text);
grant select on public.profiles, public.obras to authenticated;
insert into profiles values ('${ADM}', 'admin'), ('${GES}', 'gestor'), ('${FUN}', 'funcionario');
insert into obras values ('${OBRA}', 'Casa Joá');
`)
const sqlUp = readFileSync(up, 'utf8'), sqlDown = readFileSync(down, 'utf8')
await db.exec(sqlUp); await db.exec(sqlUp)
ok(true, '0065 aplicada duas vezes')

const P = JSON.stringify({ v: 1, data_base: '2027-01', vendas: { vgv: 3000000 } })
ok(await como(adm, () => erro(db.query(`insert into empreendimentos (nome, tipo, unidades, obra_id, premissas) values ('Casas Vargem', 'casas', 4, $1, $2)`, [OBRA, P]))) === null, 'admin cria estudo ligado a uma obra')
const e = (await q(`select * from empreendimentos`))[0]
ok(e.status === 'estudo' && e.criado_por === ADM && e.aprovado_em === null && e.premissas.vendas.vgv === 3000000, 'padrões: status estudo, criado_por do banco, sem aprovação')
for (const [quem, nome] of [[ges, 'gestor'], [fun, 'funcionário'], [cli, 'cliente sem perfil']]) {
  ok((await como(quem, () => q(`select id from empreendimentos`))).length === 0, `${nome} não vê estudos`)
  ok(await como(quem, () => erro(db.query(`insert into empreendimentos (nome) values ('X1')`))) === '42501', `${nome} não cria estudo`)
}
ok((await como(ges, () => q(`update empreendimentos set nome = 'hack' returning id`))).length === 0, 'gestor não altera')

ok(await como(adm, () => erro(db.query(`insert into empreendimentos (nome, tipo) values ('Y', 'castelo')`))) === '23514', 'tipo fora da lista recusado')
ok(await como(adm, () => erro(db.query(`insert into empreendimentos (nome, premissas) values ('Lista', '[]')`))) === '23514', 'premissas precisam ser objeto')
ok(await como(adm, () => erro(db.query(`insert into empreendimentos (nome) values (' ')`))) === '23514', 'nome vazio recusado')
ok(await como(adm, () => erro(db.query(`update empreendimentos set premissas_aprovadas = '{}' where id = $1`, [e.id]))) === '23514', 'aprovação sem resultado recusada')

await como(adm, () => db.query(`update empreendimentos set premissas_aprovadas = premissas, resultado_aprovado = '{"lucro": 1}', status = 'aprovado', aprovado_em = '2000-01-01', criado_por = $2 where id = $1`, [e.id, GES]))
const a = (await q(`select * from empreendimentos where id = $1`, [e.id]))[0]
ok(a.aprovado_por === ADM && a.aprovado_em > new Date('2026-01-01') && a.criado_por === ADM && a.status === 'aprovado', 'aprovação carimbada pelo banco (quem e quando); criado_por não muda')
await new Promise(r => setTimeout(r, 20))
await como(adm, () => db.query(`update empreendimentos set premissas = '{"v":1,"data_base":"2027-02"}' where id = $1`, [e.id]))
const b = (await q(`select * from empreendimentos where id = $1`, [e.id]))[0]
ok(b.aprovado_em.getTime() === a.aprovado_em.getTime() && b.premissas_aprovadas.data_base === '2027-01' && b.atualizado_em > a.atualizado_em, 'editar o estudo mantém a aprovação congelada')
await como(adm, () => db.query(`update empreendimentos set premissas_aprovadas = null, resultado_aprovado = null where id = $1`, [e.id]))
ok((await q(`select aprovado_em, aprovado_por from empreendimentos where id = $1`, [e.id]))[0].aprovado_em === null, 'desfazer a aprovação limpa o carimbo')

await db.exec(`delete from obras where id = '${OBRA}'`)
ok((await q(`select obra_id from empreendimentos where id = $1`, [e.id]))[0].obra_id === null, 'obra apagada: estudo fica, sem vínculo')
ok(await como(adm, () => erro(db.query(`delete from empreendimentos where id = $1`, [e.id]))) === null, 'admin apaga estudo')

await db.exec(sqlDown)
ok((await q(`select to_regclass('public.empreendimentos') r`))[0].r === null && (await q(`select count(*)::int n from pg_proc where proname in ('is_admin_tyron','tg_empreendimentos_carimbo')`))[0].n === 0, 'down remove tabela e funções')
await db.exec(sqlUp)
ok((await q(`select to_regclass('public.empreendimentos') r`))[0].r !== null, 'up de novo depois do down')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
