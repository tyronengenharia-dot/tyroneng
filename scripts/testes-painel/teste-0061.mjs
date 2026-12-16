// Teste da migration 0061 (arquivos em bucket privado, item 1.5.03) num Postgres
// embutido, com tabelas simuladas. Não toca no banco real.
// Rodar na raiz do projeto:
//   npm i --no-save @electric-sql/pglite@0.3
//   node scripts/testes-painel/teste-0061.mjs supabase/migrations/0061_arquivos_privados.sql supabase/migrations/0061_arquivos_privados.down.sql
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const [, , up, down] = process.argv
const db = new PGlite()
let falhas = 0
const ok = (cond, msg) => {
  console.log(`${cond ? 'OK  ' : 'FALHA'} ${msg}`)
  if (!cond) falhas++
}
const q = async (sql, params) => (await db.query(sql, params)).rows
const um = async sql => (await q(sql))[0]
const P = 'https://abcxyz.supabase.co/storage/v1/object/public'

await db.exec(`
create schema storage;
create table storage.buckets (id text primary key, public boolean);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
insert into storage.buckets values ('comprovantes', true), ('documentos', true), ('acervo', true), ('receipts', true), ('diario de obra', true), ('obra-fotos', false), ('licitacoes', false);
insert into storage.objects (bucket_id, name) values ('diario de obra', 'antiga.jpg');

create table pagamentos (id int primary key, comprovante_url text, comprovante_path text, status text, observacao text);
create table acervo_documentos (id int primary key, arquivo_url varchar(500), avatar_url text);
create table diarios_obra (id int primary key, fotos jsonb);
create table notas (id int primary key, dados json);
create table contagem (id int primary key, alterado int default 0);
create view vw_caixa as select id, comprovante_url from pagamentos;

-- Trava de auditoria: linha paga não muda
create function trava() returns trigger language plpgsql as $$ begin
  if old.status = 'pago' then raise exception 'linha fechada'; end if; return new; end $$;
create trigger trava_pagamento before update on pagamentos for each row execute function trava();
-- Gatilho que já estava desligado: tem de continuar desligado
create function conta() returns trigger language plpgsql as $$ begin update contagem set alterado = alterado + 1 where id = 1; return new; end $$;
create trigger conta_acervo after update on acervo_documentos for each row execute function conta();
alter table acervo_documentos disable trigger conta_acervo;
insert into contagem values (1, 0);

insert into pagamentos values
  (1, '${P}/comprovantes/obra1/pag-1.jpg', 'obra1/pag-1.jpg', 'pago', null),
  (2, '${P}/comprovantes/geral/x%20y.pdf', 'geral/x y.pdf', 'pendente', 'veja ${P}/comprovantes/geral/z.pdf'),
  (3, 'https://drive.google.com/file/d/abc/view', null, 'pendente', null),
  (4, null, null, 'pendente', null),
  (5, '/api/arquivo/comprovantes/ja/convertido.jpg', null, 'pago', null),
  (6, '${P}/obra-fotos/a/b.jpg', null, 'pendente', null);
insert into acervo_documentos values (1, '${P}/acervo/u1/doc.pdf', '${P}/acervo/u1/foto.png'), (2, '${P}/documentos/u2/contrato.pdf', null);
insert into diarios_obra values (1, '[{"url":"${P}/receipts/r1.jpg","legenda":"a"},{"url":"${P}/diario%20de%20obra/antiga.jpg"},{"url":"https://x.com/y.jpg"}]');
insert into notas values (1, '{"pdf":"${P}/documentos/nf/1.pdf","xml":"${P}/documentos/nf/1.xml"}');
`)

const sqlUp = readFileSync(up, 'utf8')
const sqlDown = readFileSync(down, 'utf8')
const avisos = []
db.onNotice?.(n => avisos.push(n.message))
await db.exec(sqlUp)
ok(true, '0061 aplicada')

const pg = await q(`select id, comprovante_url, observacao from pagamentos order by id`)
ok(pg[0].comprovante_url === '/api/arquivo/comprovantes/obra1/pag-1.jpg', 'linha travada (paga) também convertida: gatilho desligado durante a troca')
ok(pg[1].comprovante_url === '/api/arquivo/comprovantes/geral/x%20y.pdf', 'caminho com espaço codificado preservado')
ok(pg[1].observacao === `veja ${P}/comprovantes/geral/z.pdf`, 'texto que só cita um link não muda')
ok(pg[2].comprovante_url === 'https://drive.google.com/file/d/abc/view' && pg[3].comprovante_url === null, 'link de fora e vazio não mudam')
ok(pg[4].comprovante_url === '/api/arquivo/comprovantes/ja/convertido.jpg', 'link já convertido não muda')
ok(pg[5].comprovante_url === `${P}/obra-fotos/a/b.jpg`, 'bucket fora da lista não muda')
const ac = await q(`select arquivo_url, avatar_url from acervo_documentos order by id`)
ok(ac[0].arquivo_url === '/api/arquivo/acervo/u1/doc.pdf' && ac[0].avatar_url === '/api/arquivo/acervo/u1/foto.png' && ac[1].arquivo_url === '/api/arquivo/documentos/u2/contrato.pdf', 'varchar e várias colunas da mesma tabela convertidas')
const fotos = (await um(`select fotos from diarios_obra where id = 1`)).fotos
ok(fotos[0].url === '/api/arquivo/receipts/r1.jpg' && fotos[0].legenda === 'a' && fotos[1].url === `${P}/diario%20de%20obra/antiga.jpg` && fotos[2].url === 'https://x.com/y.jpg', 'jsonb: cada link convertido; diário antigo e link de fora intactos')
const nota = (await um(`select dados::text t from notas where id = 1`)).t
ok(nota.includes('/api/arquivo/documentos/nf/1.pdf') && nota.includes('/api/arquivo/documentos/nf/1.xml') && !nota.includes('supabase.co'), 'json: os dois links convertidos')
ok((await um(`select comprovante_url from vw_caixa where id = 1`)).comprovante_url.startsWith('/api/arquivo/'), 'view lê o link convertido')

let barrou = null
try {
  await db.query(`update pagamentos set comprovante_url = 'x' where id = 1`)
} catch (e) {
  barrou = e.message
}
ok(barrou?.includes('linha fechada'), 'trava religada depois da troca')
const trg = await q(`select tgname, tgenabled from pg_trigger where tgname in ('trava_pagamento', 'conta_acervo') order by tgname`)
ok(trg.find(t => t.tgname === 'conta_acervo').tgenabled === 'D' && trg.find(t => t.tgname === 'trava_pagamento').tgenabled === 'O', 'gatilho desligado antes continua desligado; os outros, ligados')
ok((await um(`select alterado from contagem`)).alterado === 0, 'gatilho desligado não rodou na troca')

const bk = Object.fromEntries((await q(`select id, public from storage.buckets`)).map(r => [r.id, r.public]))
ok(!bk.comprovantes && !bk.documentos && !bk.acervo && !bk.receipts, 'os quatro buckets ficam privados')
ok(bk['diario de obra'] === true, '"diario de obra" com arquivo continua público')
ok(!bk['obra-fotos'] && !bk.licitacoes, 'buckets já privados continuam privados')
if (db.onNotice) ok(avisos.some(a => a.includes('total: 9 link(s)')), 'aviso com o total de links convertidos')

// Idempotente
await db.exec(sqlUp)
ok((await um(`select comprovante_url from pagamentos where id = 1`)).comprovante_url === '/api/arquivo/comprovantes/obra1/pag-1.jpg', 'aplicar de novo não muda nada')

// "diario de obra" vazio fica privado
await db.exec(`delete from storage.objects where bucket_id = 'diario de obra'`)
await db.exec(sqlUp)
ok((await um(`select public from storage.buckets where id = 'diario de obra'`)).public === false, '"diario de obra" vazio fica privado')

// Reverter
await db.exec(sqlDown)
const bk2 = await q(`select id from storage.buckets where public order by id`)
ok(bk2.map(r => r.id).join() === 'acervo,comprovantes,diario de obra,documentos,receipts', 'down: os cinco voltam a públicos')
ok((await um(`select comprovante_url from pagamentos where id = 1`)).comprovante_url.startsWith('/api/arquivo/'), 'down: links continuam pela rota')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
