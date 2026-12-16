// Teste da migration 0071 (chamados do cliente, item 5.09) num Postgres embutido,
// com esquema mínimo simulado (obras, profiles, obra_painel, obra_acessos). Não toca no banco real.
// Rodar na raiz do projeto:
//   npm i --no-save @electric-sql/pglite@0.3
//   node scripts/testes-painel/teste-0071.mjs
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const up = readFileSync('supabase/migrations/0071_obra_chamados.sql', 'utf8')
const down = readFileSync('supabase/migrations/0071_obra_chamados.down.sql', 'utf8')
const db = new PGlite()
let falhas = 0
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FALHA'} ${msg}`); if (!cond) falhas++ }

async function como(claims, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims ?? {})}', false); set role authenticated;`)
  try { return await fn() } finally { await db.exec('reset role;') }
}
async function erro(p) { try { await p; return null } catch (e) { return e.code ?? e.message } }
const q = async (sql, params) => (await db.query(sql, params)).rows
const um = async (sql, params) => (await q(sql, params))[0]

const STAFF = '11111111-1111-1111-1111-111111111111'
const OBRA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const OBRA2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const staff = { sub: STAFF, role: 'authenticated', email: 'eng@tyron.com' }
const cliente = { sub: '22222222-2222-2222-2222-222222222222', role: 'authenticated', email: 'cliente@x.com' }
const esposa = { sub: '44444444-4444-4444-4444-444444444444', role: 'authenticated', email: 'esposa@x.com' }
const intruso = { sub: '33333333-3333-3333-3333-333333333333', role: 'authenticated', email: 'outro@x.com' }

await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on all functions in schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;

create table profiles (id uuid primary key, role text);
create table obras (id uuid primary key, name text);
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('admin','gestor','funcionario')); $$;
grant execute on function public.is_staff() to authenticated;
create function public.painel_email_atual() returns text language sql stable set search_path = '' as $$
  select nullif(lower(btrim(coalesce((select auth.jwt() ->> 'email'), ''))), ''); $$;
grant execute on function public.painel_email_atual() to authenticated;
create table obra_painel (obra_id uuid primary key references obras(id) on delete cascade, ativo boolean not null default false);
create table obra_acessos (id uuid primary key default gen_random_uuid(), obra_id uuid not null references obras(id) on delete cascade,
  email text not null, nome text not null, papel text default 'titular', pode_aprovar boolean default false, ativo boolean default true,
  avisos_email boolean not null default true, unique (obra_id, email));

insert into profiles values ('${STAFF}', 'gestor');
insert into obras values ('${OBRA}', 'Casa Teste'), ('${OBRA2}', 'Outra Obra');
insert into obra_painel values ('${OBRA}', true), ('${OBRA2}', true);
insert into obra_acessos (obra_id, email, nome, pode_aprovar) values
  ('${OBRA}', 'cliente@x.com', 'Carlos Cliente', true),
  ('${OBRA}', 'esposa@x.com', 'Ana Cliente', false),
  ('${OBRA2}', 'outro@x.com', 'Outro', true);
`)

await db.exec(up)
await db.exec(up) // idempotente
ok(true, 'migration aplica duas vezes')

// Abrir
const r1 = await como(cliente, () => um(`select public.painel_chamado_abrir($1, 'duvida', '  Cor da fachada  ', 'Qual tinta vai na fachada?') as r`, [OBRA]))
ok(r1.r.numero === 1 && r1.r.assunto === 'Cor da fachada' && r1.r.por === 'Carlos Cliente' && r1.r.obra === 'Casa Teste', 'cliente abre o chamado nº 1 (assunto aparado, nome do acesso)')
const r2 = await como(esposa, () => um(`select public.painel_chamado_abrir($1, 'problema', 'Infiltração', 'Mancha na parede da sala') as r`, [OBRA]))
ok(r2.r.numero === 2, 'outra pessoa da obra abre o nº 2')
const r3 = await como(intruso, () => um(`select public.painel_chamado_abrir($1, 'pedido', 'Pedido', 'Na minha obra') as r`, [OBRA2]))
ok(r3.r.numero === 1, 'numeração é por obra')

ok(await como(intruso, () => erro(q(`select public.painel_chamado_abrir($1, 'duvida', 'Oi oi', 'x')`, [OBRA]))) === '42501', 'quem não tem acesso não abre chamado em outra obra')
ok(await como(intruso, () => erro(q(`select public.painel_chamados($1)`, [OBRA]))) === '42501', 'quem não tem acesso não lê os chamados de outra obra')
ok(await como(cliente, () => erro(q(`select public.painel_chamado_abrir($1, 'xx', 'Assunto', 'x')`, [OBRA]))) === '22023', 'tipo inválido recusado')
ok(await como(cliente, () => erro(q(`select public.painel_chamado_abrir($1, 'duvida', 'ab', 'x')`, [OBRA]))) === '22023', 'assunto curto recusado')
ok(await como(cliente, () => erro(q(`select public.painel_chamado_abrir($1, 'duvida', 'Assunto', '   ')`, [OBRA]))) === '22023', 'mensagem vazia recusada')
ok(await como(cliente, () => erro(q(`select public.painel_chamado_abrir($1, 'duvida', 'Assunto', $2)`, [OBRA, 'x'.repeat(4001)]))) === '22023', 'mensagem longa recusada')
ok(await como(staff, () => erro(q(`select public.painel_chamado_abrir($1, 'duvida', 'Assunto', 'x')`, [OBRA]))) === '22023', 'equipe não abre chamado pelo painel')

// Painel desligado / acesso desativado
await db.exec(`update obra_painel set ativo = false where obra_id = '${OBRA}'`)
ok(await como(cliente, () => erro(q(`select public.painel_chamados($1)`, [OBRA]))) === '42501', 'painel desligado: cliente não lê')
await db.exec(`update obra_painel set ativo = true where obra_id = '${OBRA}'`)

// Leitura
const lista = (await como(esposa, () => um(`select public.painel_chamados($1) as l`, [OBRA]))).l
ok(lista.length === 2 && lista.every(c => c.mensagens.length === 1), 'quem acompanha vê todos os chamados da obra, com a conversa')
ok(!JSON.stringify(lista).includes('@'), 'leitura do painel não expõe e-mails')
const daEquipe = (await como(staff, () => um(`select public.painel_chamados($1) as l`, [OBRA]))).l
ok(daEquipe.length === 2, 'equipe lê pelo painel (prévia)')

// Escrita direta bloqueada
const id1 = r1.r.id
ok(await como(cliente, () => erro(q(`select * from obra_chamados`))) === '42501' || (await como(cliente, () => q(`select * from obra_chamados`))).length === 0, 'cliente não lê a tabela direto')
ok(await como(cliente, () => erro(q(`insert into obra_chamado_mensagens (chamado_id, autor, autor_nome, texto) values ($1, 'equipe', 'Falso', 'x')`, [id1]))) === '42501', 'cliente não grava mensagem direto (nem se passa pela equipe)')
ok(await como(staff, () => erro(q(`update obra_chamados set assunto = 'mudou' where id = $1`, [id1]))) === '42501', 'equipe não edita chamado direto')
ok(await como(staff, () => erro(q(`delete from obra_chamado_mensagens`))) === '42501', 'equipe não apaga mensagem')
ok((await como(staff, () => q(`select * from obra_chamados`))).length === 3, 'equipe lê a tabela direto (todas as obras)')

// Equipe responde
const e1 = await como(staff, () => um(`select public.chamado_equipe_responder($1, 'Vai a Suvinil cinza.') as r`, [id1]))
ok(e1.r.status === 'respondido' && e1.r.respondeu && e1.r.avisar?.email === 'cliente@x.com', 'equipe responde → respondido; avisa quem abriu')
const msgEq = await um(`select autor, autor_nome, autor_email from obra_chamado_mensagens where chamado_id = $1 and autor = 'equipe'`, [id1])
ok(msgEq.autor_nome === 'Equipe Tyron' && msgEq.autor_email === 'eng@tyron.com', 'cliente vê "Equipe Tyron"; e-mail de quem respondeu fica gravado')
ok(await como(cliente, () => erro(q(`select public.chamado_equipe_responder($1, 'x')`, [id1]))) === '42501', 'cliente não usa a função da equipe')
ok(await como(staff, () => erro(q(`select public.chamado_equipe_responder($1, null, 'xx')`, [id1]))) === '22023', 'situação inválida recusada')
ok(await como(staff, () => erro(q(`select public.chamado_equipe_responder($1, '  ', null)`, [id1]))) === '22023', 'sem texto e sem situação recusado')

// Resolver e reabrir
const e2 = await como(staff, () => um(`select public.chamado_equipe_responder($1, null, 'resolvido') as r`, [id1]))
const c1 = await um(`select status, resolvido_em from obra_chamados where id = $1`, [id1])
ok(e2.r.status === 'resolvido' && !e2.r.respondeu && c1.resolvido_em, 'equipe resolve sem mensagem')
const cr = await como(cliente, () => um(`select public.painel_chamado_responder($1, 'Mudei de ideia, quero branco') as r`, [id1]))
const c1b = await um(`select status, resolvido_em from obra_chamados where id = $1`, [id1])
ok(cr.r.reaberto && c1b.status === 'aberto' && c1b.resolvido_em === null, 'resposta do cliente reabre o chamado')
ok(await como(intruso, () => erro(q(`select public.painel_chamado_responder($1, 'x')`, [id1]))) === '42501', 'intruso não responde chamado alheio')
ok(await como(cliente, () => erro(q(`select public.painel_chamado_responder('99999999-9999-9999-9999-999999999999', 'x')`))) === 'P0002', 'chamado inexistente')
ok(await como(staff, () => erro(q(`select public.painel_chamado_responder($1, 'x')`, [id1]))) === '22023', 'equipe não responde pela função do cliente')

// Avisos desligados / acesso removido: não avisa
await db.exec(`update obra_acessos set avisos_email = false where email = 'cliente@x.com'`)
const e3 = await como(staff, () => um(`select public.chamado_equipe_responder($1, 'Ok, branco.') as r`, [id1]))
ok(e3.r.avisar === null, 'quem desligou os avisos não recebe e-mail')
await db.exec(`update obra_acessos set avisos_email = true, ativo = false where email = 'cliente@x.com'`)
const e4 = await como(staff, () => um(`select public.chamado_equipe_responder($1, 'Mais uma.') as r`, [id1]))
ok(e4.r.avisar === null, 'acesso desativado não recebe aviso')
await db.exec(`update obra_acessos set ativo = true where email = 'cliente@x.com'`)

// Ordem da conversa
const conv = (await como(cliente, () => um(`select public.painel_chamados($1) as l`, [OBRA]))).l.find(c => c.id === id1)
ok(conv.mensagens.map(m => m.autor).join(',') === 'cliente,equipe,cliente,equipe,equipe', 'conversa em ordem')

// Limite por hora
let limitou = null
for (let i = 0; i < 40 && !limitou; i++) limitou = await como(esposa, () => erro(q(`select public.painel_chamado_responder($1, 'spam')`, [r2.r.id])))
ok(limitou === '22023', 'limite de mensagens por hora')

// Número sem buraco após falha
const r4 = await como(cliente, () => um(`select public.painel_chamado_abrir($1, 'outro', 'Mais um', 'texto') as r`, [OBRA]))
ok(r4.r.numero === 3, 'próximo número continua a sequência')

// Cascade da obra
await db.exec(`delete from obras where id = '${OBRA2}'`)
ok((await q(`select count(*)::int n from obra_chamados where obra_id = $1`, [OBRA2]))[0].n === 0, 'excluir a obra leva os chamados')

// Down e up de novo
await db.exec(down)
ok((await q(`select to_regclass('public.obra_chamados') t`))[0].t === null, 'down remove tudo')
await db.exec(up)
ok(true, 'up de novo depois do down')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
