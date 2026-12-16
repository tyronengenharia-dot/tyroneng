// Teste da migration 0069 (obras do site) num Postgres embutido. Não toca no banco real.
// Rodar na raiz: npm i --no-save @electric-sql/pglite@0.3
//   node scripts/testes-site/teste-0069.mjs supabase/migrations/0069_site_obras.sql supabase/migrations/0069_site_obras.down.sql
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const [, , up, down] = process.argv
const db = new PGlite()
let falhas = 0
const ok = (c, m) => { console.log(`${c ? 'OK   ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const q = async (sql, p) => (await db.query(sql, p)).rows
const espera = ms => new Promise(r => setTimeout(r, ms))
async function como(claims, fn, papel = 'authenticated') {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false); set role ${papel};`)
  try { return await fn() } finally { await db.exec('reset role;') }
}
const anon = fn => como({}, fn, 'anon')
async function erro(p) { try { await p; return null } catch (e) { return e.code ?? e.message } }

const ADM = '11111111-1111-1111-1111-111111111111', GES = '22222222-2222-2222-2222-222222222222'
const FUN = '33333333-3333-3333-3333-333333333333', CLI = '44444444-4444-4444-4444-444444444444'
const adm = { sub: ADM }, ges = { sub: GES }, fun = { sub: FUN }, cli = { sub: CLI }
const U = '9b2f6a4e-1c3d-4e5f-8a9b-0c1d2e3f4a5b', U2 = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const U3 = 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', U4 = 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
const caminho = `${U}/${U2}.jpg`
const foto = (src, extra = {}) => JSON.stringify({ src, alt: 'Sala pronta', largura: 2000, altura: 1500, ...extra })
const galeria = n => JSON.stringify({ antes: [], durante: [], depois: Array.from({ length: n }, () => JSON.parse(foto(caminho))) })
const estado = async () => (await q(`select * from site_estado`))[0]
const ordem = async () => (await q(`select slug from site_obras order by ordem, criado_em`)).map(x => x.slug).join()

await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub', '')::uuid $$;
grant usage on schema auth to authenticated, anon;
create table public.profiles (id uuid primary key, role text);
grant select on public.profiles to authenticated;
insert into profiles values ('${ADM}', 'admin'), ('${GES}', 'gestor'), ('${FUN}', 'funcionario');
create schema storage;
grant usage on schema storage to authenticated, anon;
create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text not null, metadata jsonb, created_at timestamptz not null default now());
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated;
insert into storage.buckets (id, name) values ('obra-fotos', 'obra-fotos');
`)
const sqlUp = readFileSync(up, 'utf8'), sqlDown = readFileSync(down, 'utf8')
await db.exec(sqlUp); await db.exec(sqlUp)
ok(true, '0069 aplicada duas vezes')

// 1. Magari
const mag = await q(`select * from site_obras`)
ok(mag.length === 1 && mag[0].slug === 'magari-cucina' && mag[0].publicada && mag[0].ordem === 1, 'Magari entra uma vez, publicada e em primeiro')
ok(mag[0].capa.largura === 2400 && mag[0].capa.posicao === 'center 60%' && mag[0].galeria.durante.length === 6
  && mag[0].galeria.durante[1].posicao === 'center 75%' && mag[0].galeria.depois.length === 5, 'fotos da Magari com tamanho e enquadramento')
ok(mag[0].depoimento_autor === 'Leonardo' && mag[0].autorizacao.startsWith('Leonardo (sócio)'), 'depoimento e autorização da Magari')
const e0 = await estado()
ok(e0.alterado_em && e0.publicacao_pedida_em && e0.alterado_em.getTime() <= e0.publicacao_pedida_em.getTime(), 'Magari conta como já publicada (sem aviso de alteração)')
ok((await q(`select count(*)::int n from storage.buckets where id = 'site-obras' and public`))[0].n === 1, 'bucket site-obras público')

// 2. Build do site (anon)
const lidas = await anon(() => q(`select slug, nome, capa, galeria, depoimento_texto, ordem from site_obras order by ordem`))
ok(lidas.length === 1 && lidas[0].slug === 'magari-cucina' && lidas[0].galeria.antes.length === 3, 'anon lê a obra publicada com as fotos')
ok(await anon(() => erro(db.query(`select autorizacao from site_obras`))) === '42501', 'anon não lê a autorização')
ok(await anon(() => erro(db.query(`select atualizado_por from site_obras`))) === '42501', 'anon não lê quem editou')
ok(await anon(() => erro(db.query(`insert into site_obras (slug, nome) values ('x-anon', 'X')`))) === '42501', 'anon não cria')
ok(await anon(() => erro(db.query(`update site_obras set nome = 'hack'`))) === '42501', 'anon não altera')
ok(await anon(() => erro(db.query(`delete from site_obras`))) === '42501', 'anon não apaga')
ok(await anon(() => erro(db.query(`select * from site_estado`))) === '42501', 'anon não lê o estado')
ok(await anon(() => erro(db.query(`select site_registrar_publicacao()`))) === '42501', 'anon não publica')

// 3. Rascunho
ok(await como(adm, () => erro(db.query(`insert into site_obras (slug, nome, tipo) values ('casa-joa', '  Casa Joá ', 'Residencial')`))) === null, 'admin cria rascunho só com nome e tipo')
const r = (await q(`select * from site_obras where slug = 'casa-joa'`))[0]
ok(r.nome === 'Casa Joá' && r.ordem === 2 && r.criado_por === ADM && r.atualizado_por === ADM && !r.publicada, 'rascunho: nome limpo, fim da lista, carimbado pelo banco')
ok((await anon(() => q(`select slug from site_obras`))).length === 1, 'anon não vê rascunho')
ok((await estado()).alterado_em.getTime() === e0.alterado_em.getTime(), 'rascunho não marca o site como alterado')

for (const [quem, nome] of [[ges, 'gestor'], [fun, 'funcionário'], [cli, 'cliente sem perfil']]) {
  ok((await como(quem, () => q(`select id from site_obras`))).length === 0, `${nome} não vê obras do site`)
  ok(await como(quem, () => erro(db.query(`insert into site_obras (slug, nome) values ($1, 'X')`, [`x-${nome.slice(0, 3)}`]))) === '42501', `${nome} não cria`)
  ok((await como(quem, () => q(`update site_obras set nome = 'hack' returning id`))).length === 0, `${nome} não altera`)
  ok((await como(quem, () => q(`select * from site_estado`))).length === 0, `${nome} não vê o estado`)
  ok(await como(quem, () => erro(db.query(`select site_registrar_publicacao()`))) === '42501', `${nome} não publica`)
  ok(await como(quem, () => erro(db.query(`select site_obras_fotos_uso()`))) === '42501', `${nome} não vê o uso das fotos`)
}

// 4. Endereço (slug)
for (const [slug, motivo] of [['nova', 'nova'], ['previa', 'previa'], ['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'UUID'],
  ['casa joa', 'espaço'], ['ab', 'curto'], ['casa--joa', 'hífen duplo'], ['-casa', 'hífen no início'], ['casa_joa', 'sublinhado']]) {
  ok(await como(adm, () => erro(db.query(`insert into site_obras (slug, nome) values ($1, 'Teste')`, [slug]))) === '23514', `endereço recusado: ${motivo}`)
}
ok(await como(adm, () => erro(db.query(`insert into site_obras (slug, nome) values (' CASA-JOA ', 'Outra')`))) === '23505', 'endereço repetido recusado (mesmo com maiúsculas e espaço)')
ok(await como(adm, () => erro(db.query(`insert into site_obras (slug, nome, tipo) values ('loja-x', 'Loja X', 'Arquitetura')`))) === '23514', 'tipo fora da lista recusado')

// 5. Publicar exige tudo
ok(await como(adm, () => erro(db.query(`update site_obras set publicada = true where slug = 'casa-joa'`))) === '23514', 'publicar incompleta é recusado')

// 6. Fotos
const capa = v => como(adm, () => erro(db.query(`update site_obras set capa = $1 where slug = 'casa-joa'`, [v])))
ok(await capa(foto(caminho)) === null, 'capa do bucket aceita')
ok(await capa(foto('/site/obras/magari/capa-fachada.jpg', { posicao: '40% 60%' })) === null, 'foto antiga de /public com enquadramento aceita')
for (const [v, motivo] of [
  [foto('https://outro.site/x.jpg'), 'endereço de fora'],
  [foto('/site/obras/../segredo.jpg'), 'caminho com ..'],
  [foto(`${U}/${U2}.png`), 'não é jpg'],
  [foto(caminho, { posicao: 'center; background:url(x)' }), 'enquadramento com código'],
  [foto(caminho, { posicao: null }), 'enquadramento nulo'],
  [foto(caminho, { largura: '2000' }), 'largura em texto'],
  [foto(caminho, { altura: 0 }), 'altura zero'],
  [foto(caminho, { alt: 'x'.repeat(301) }), 'descrição longa demais'],
  [JSON.stringify({ src: caminho, alt: 'x', largura: 10 }), 'sem altura'],
  ['[]', 'capa em lista'],
]) ok(await capa(v) === '23514', `capa recusada: ${motivo}`)

const gal = v => como(adm, () => erro(db.query(`update site_obras set galeria = $1 where slug = 'casa-joa'`, [v])))
ok(await gal(galeria(30)) === null, 'galeria com 30 fotos num grupo aceita')
ok(await gal(galeria(31)) === '23514', 'galeria com 31 fotos num grupo recusada')
ok(await gal('{"antes": [], "durante": []}') === '23514', 'galeria sem um dos grupos recusada')
ok(await gal('{"antes": [], "durante": [], "depois": [], "extra": []}') === '23514', 'grupo desconhecido recusado')
ok(await gal(JSON.stringify({ antes: [{ src: 'x' }], durante: [], depois: [] })) === '23514', 'foto inválida na galeria recusada')
ok(await gal('{"antes": {}, "durante": [], "depois": []}') === '23514', 'grupo que não é lista recusado')

// 7. Números e depoimento (nada em R$)
const campo = (c, v) => como(adm, () => erro(db.query(`update site_obras set ${c} = $1 where slug = 'casa-joa'`, [v])))
for (const [c, v] of [['aditivos_pct', '0'], ['aditivos_pct', 'R$ 1.000'], ['aditivos_pct', '2.5%'], ['area_m2', '306,93 m²'],
  ['area_m2', '30.5'], ['ano', '26'], ['ano', '2026a']]) ok(await campo(c, v) === '23514', `${c} recusado: "${v}"`)
for (const [c, v] of [['aditivos_pct', '2,5%'], ['aditivos_pct', '-1%'], ['area_m2', '1.250,50'], ['area_m2', '1250'], ['ano', '2025']])
  ok(await campo(c, v) === null, `${c} aceito: "${v}"`)
ok(await campo('depoimento_texto', 'Ótima obra') === '23514', 'depoimento sem autor recusado')
ok(await como(adm, () => erro(db.query(`update site_obras set depoimento_texto = 'Ótima obra', depoimento_autor = 'Ana', depoimento_local = 'moradora, Joá' where slug = 'casa-joa'`))) === null, 'depoimento completo aceito')

// 8. Publicar completa
ok(await como(adm, () => erro(db.query(`update site_obras set categoria = 'Apartamento', cidade = 'Rio de Janeiro', bairro = 'Joá',
  resumo = 'Reforma completa', escopo = 'Tudo', prazo_previsto = '120 dias', prazo_realizado = '118 dias', aditivos_pct = '0%',
  area_m2 = '180', desafio = 'D', solucao = 'S', capa = $1, galeria = $2 where slug = 'casa-joa'`, [foto(caminho), galeria(2)]))) === null, 'admin preenche a obra')
ok(await como(adm, () => erro(db.query(`update site_obras set publicada = true where slug = 'casa-joa'`))) === '23514', 'sem autorização do cliente não publica')
ok(await como(adm, () => erro(db.query(`update site_obras set autorizacao = 'Ana (dona), por e-mail em 10/12/2026', publicada = true where slug = 'casa-joa'`))) === null, 'com tudo e a autorização, publica')
let e = await estado()
ok(e.alterado_em > e.publicacao_pedida_em, 'publicar marca alterações não publicadas')
ok((await anon(() => q(`select slug from site_obras order by ordem`))).map(x => x.slug).join() === 'magari-cucina,casa-joa', 'anon lê as duas publicadas, na ordem')
ok(await como(adm, () => erro(db.query(`update site_obras set resumo = '' where slug = 'casa-joa'`))) === '23514', 'obra publicada não pode perder campo')

// 9. Pedido de publicação
await espera(20)
const reg = (await como(adm, () => q(`select site_registrar_publicacao() r`)))[0].r
ok(reg.publicacao_pedida_por === ADM, 'admin registra o pedido de publicação')
e = await estado()
ok(e.publicacao_pedida_em >= e.alterado_em, 'depois do pedido o aviso some')
await espera(20)
await como(adm, () => db.query(`update site_obras set autorizacao = 'Ana (dona), por e-mail em 10/12/2026 (print salvo)' where slug = 'casa-joa'`))
ok((await estado()).alterado_em.getTime() === e.alterado_em.getTime(), 'mudar só a autorização não marca o site')
await como(adm, () => db.query(`update site_obras set resumo = 'Reforma completa do apartamento' where slug = 'casa-joa'`))
e = await estado()
ok(e.alterado_em > e.publicacao_pedida_em, 'mudar texto de obra publicada marca o site')

// 10. Ordem
const ids = Object.fromEntries((await q(`select slug, id from site_obras`)).map(x => [x.slug, x.id]))
await como(adm, () => db.query(`select site_obras_reordenar(array[$1::uuid, $2::uuid])`, [ids['casa-joa'], ids['magari-cucina']]))
ok(await ordem() === 'casa-joa,magari-cucina', 'admin reordena (a primeira vira o destaque)')
await como(ges, () => db.query(`select site_obras_reordenar(array[$1::uuid, $2::uuid])`, [ids['magari-cucina'], ids['casa-joa']]))
ok(await ordem() === 'casa-joa,magari-cucina', 'gestor não reordena (RLS)')

// 11. Arquivos
ok(await como(adm, () => erro(db.query(`insert into storage.objects (bucket_id, name, metadata) values ('site-obras', $1, '{"size": 1000}')`, [caminho]))) === null, 'admin envia foto')
ok(await como(ges, () => erro(db.query(`insert into storage.objects (bucket_id, name) values ('site-obras', 'x/y.jpg')`))) === '42501', 'gestor não envia foto')
ok(await como(adm, () => erro(db.query(`insert into storage.objects (bucket_id, name) values ('obra-fotos', 'x/y.jpg')`))) === '42501', 'policy do site não abre outro bucket')
ok((await como(ges, () => q(`select name from storage.objects where bucket_id = 'site-obras'`))).length === 0, 'gestor não lista as fotos')
await q(`insert into storage.objects (bucket_id, name, metadata, created_at) values
  ('site-obras', $1, '{"size": 500}', now() - interval '2 hours'), ('site-obras', $2, '{"size": 300}', now())`, [`${U}/${U3}.jpg`, `${U}/${U4}.jpg`])
const uso = (await como(adm, () => q(`select site_obras_fotos_uso() u`)))[0].u
ok(uso.arquivos === 3 && uso.bytes === 1800, 'uso soma os arquivos do bucket')
ok(uso.soltas.length === 1 && uso.soltas[0] === `${U}/${U3}.jpg` && uso.soltas_bytes === 500, 'solta: só a antiga que nenhuma obra usa (a recente pode ser envio em andamento)')

// 12. Apagar obra publicada
await espera(20)
await como(adm, () => q(`select site_registrar_publicacao()`))
await espera(20)
ok((await como(adm, () => q(`delete from site_obras where slug = 'casa-joa' returning id`))).length === 1, 'admin apaga obra')
e = await estado()
ok(e.alterado_em > e.publicacao_pedida_em, 'apagar obra publicada marca o site')

// 13. Reverter
await db.exec(sqlDown)
ok((await q(`select to_regclass('public.site_obras') t`))[0].t === null, 'down apaga a tabela')
ok((await q(`select count(*)::int n from pg_policies where policyname = 'site_obras_fotos_admin'`))[0].n === 0, 'down tira a policy do bucket')
ok((await q(`select count(*)::int n from pg_proc where proname = 'is_admin_tyron'`))[0].n === 1, 'down mantém is_admin_tyron (é da 0065)')
await db.exec(sqlUp)
ok((await q(`select count(*)::int n from site_obras`))[0].n === 1, 'reaplicar depois do down volta com a Magari')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
