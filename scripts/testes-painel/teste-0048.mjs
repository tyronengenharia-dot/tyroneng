// Teste das migrations 0048, 0051, 0054, 0055, 0056, 0057, 0060 e 0062 (Obra Aberta: painel do cliente) num Postgres embutido,
// com esquema simulado das tabelas da obra. Não toca no banco real.
// Rodar na raiz do projeto:
//   npm i --no-save @electric-sql/pglite@0.3
//   node scripts/testes-painel/teste-0048.mjs supabase/migrations/0048_obra_aberta_painel.sql supabase/migrations/0048_obra_aberta_painel.down.sql supabase/migrations/0051_obra_aberta_documentos.sql supabase/migrations/0051_obra_aberta_documentos.down.sql supabase/migrations/0054_obra_fotos.sql supabase/migrations/0054_obra_fotos.down.sql supabase/migrations/0055_obra_avisos.sql supabase/migrations/0055_obra_avisos.down.sql supabase/migrations/0056_obra_entrega.sql supabase/migrations/0056_obra_entrega.down.sql supabase/migrations/0057_obra_pessoas.sql supabase/migrations/0057_obra_pessoas.down.sql supabase/migrations/0060_obra_push.sql supabase/migrations/0060_obra_push.down.sql supabase/migrations/0062_obra_documentos.sql supabase/migrations/0062_obra_documentos.down.sql
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const [, , up, down, up51, down51, up54, down54, up55, down55, up56, down56, up57, down57, up60, down60, up62, down62] = process.argv
const db = new PGlite()
let falhas = 0
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FALHA'} ${msg}`); if (!cond) falhas++ }

async function como(papel, claims, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims ?? {})}', false); set role ${papel};`)
  try { return await fn() } finally { await db.exec('reset role;') }
}
async function erro(p) { try { await p; return null } catch (e) { return e.code ?? e.message } }
const q = async (sql, params) => (await db.query(sql, params)).rows

const STAFF = '11111111-1111-1111-1111-111111111111'
const CLI = '22222222-2222-2222-2222-222222222222'
const OBRA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const OBRA2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const staff = { sub: STAFF, role: 'authenticated', email: 'eng@tyron.com' }
const cliente = { sub: CLI, role: 'authenticated', email: 'cliente@x.com' }
const intruso = { sub: '33333333-3333-3333-3333-333333333333', role: 'authenticated', email: 'outro@x.com' }

await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;

-- Storage do Supabase, só o necessário para as policies da 0054
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb, created_at timestamptz default now(), owner uuid);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated;

create table profiles (id uuid primary key, role text default 'viewer');
create table obras (id uuid primary key, name text, client text, location text, budget numeric, status text, start_date date, end_date date, description text, contrato jsonb default '{}', custo_real_espelho jsonb);
create table etapas (id uuid primary key default gen_random_uuid(), obra_id uuid, nome text, ordem int, data_inicio date, data_fim date, duracao_dias int, percentual_fisico numeric, percentual_financeiro numeric, valor numeric, status text);
create table diarios_obra (id uuid primary key default gen_random_uuid(), obra_id uuid, data date, numero int, clima_manha text, clima_tarde text, temperatura_max numeric, temperatura_min numeric, chuva_mm numeric, horas_improdutivas numeric, funcionarios jsonb, total_funcionarios int, servicos jsonb, ocorrencias text, observacoes text, fotos jsonb, responsavel_nome text, responsavel_cargo text);
-- Como no banco real: documentos = gerais da empresa (sem obra_id); documentos_obras = de cada obra
create table documentos (id uuid primary key default gen_random_uuid(), nome text, arquivo_url text, descricao text, status text, user_id uuid, created_at timestamptz default now());
create table documentos_obras (id uuid primary key default gen_random_uuid(), obra_id uuid, nome text, tipo text, url text, descricao text, tamanho_kb int, data_upload date, created_at timestamptz default now());
create table planilhas (id uuid primary key default gen_random_uuid(), obra_id uuid references obras(id), tipo text, aditivo_numero int, status text, aprovado_em timestamptz, aprovado_por uuid, fechado_em timestamptz);
create table planilha_categorias (id uuid primary key default gen_random_uuid(), obra_id uuid, planilha_id uuid, tipo text, nome text, ordem int);
create table planilha_itens (id uuid primary key default gen_random_uuid(), categoria_id uuid, obra_id uuid, planilha_id uuid, tipo text, codigo text, descricao text, quantidade numeric, unidade text, valor_unitario numeric, ordem int);
create table medicao_boletins (id uuid primary key default gen_random_uuid(), obra_id uuid, numero int, periodo text, data_medicao date, status text default 'rascunho', observacao text, conta_id uuid, data_pagamento date);
create table medicao_itens (id uuid primary key default gen_random_uuid(), boletim_id uuid, planilha_item_id uuid, quantidade numeric, valor_unitario numeric);
create table empresa_config (singleton boolean primary key default true, razao_social text, rt_nome text, rt_titulo text, rt_crea text);
create table venda_bdi (obra_id uuid primary key, lucro numeric);

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('admin','gestor','funcionario')); $$;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;

do $$ declare t text; begin
  foreach t in array array['profiles','obras','etapas','diarios_obra','documentos','documentos_obras','planilhas','planilha_categorias','planilha_itens','medicao_boletins','medicao_itens','empresa_config','venda_bdi'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('create policy equipe_tudo on %I for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop; end $$;
create policy perfil_proprio on profiles for select to authenticated using (id = auth.uid());

-- RPCs originais (sem checagem), como estão hoje
create function fechar_venda(p_obra_id uuid) returns void language plpgsql security definer as $$ begin update planilhas set status='fechada' where obra_id=p_obra_id and tipo='venda' and status='rascunho'; end $$;
create function aprovar_custo_planejado(p_obra_id uuid, p_aprovado_por uuid default null) returns void language plpgsql security definer as $$ begin null; end $$;
create function criar_aditivo(p_obra_id uuid) returns uuid language plpgsql security definer as $$ begin return null; end $$;
create function fechar_aditivo(p_planilha_id uuid) returns void language plpgsql security definer as $$ begin null; end $$;
create function criar_boletim_medicao(p_obra_id uuid, p_periodo text default null, p_data date default current_date) returns uuid language plpgsql security definer as $$ begin return null; end $$;
create function reabrir_custo_planejado(p_obra_id uuid, p_apagar_custo_real boolean default false) returns void language plpgsql security definer as $$ begin null; end $$;
`)

// Dados
await db.exec(`
insert into profiles values ('${STAFF}', 'admin');
insert into empresa_config values (true, 'Tyron', 'Rodrigo Antunes Ramos', 'Engenheiro Civil', 'RJ-2019103029');
insert into obras values ('${OBRA}', 'Casa Joá', 'Ana', 'Joá, Rio', 900000, 'andamento', '2026-10-01', '2027-03-31', 'Reforma', '{"numero":"C-12","objeto":"Reforma"}', '{"segredo":1}');
insert into obras values ('${OBRA2}', 'Outra', null, null, 1, 'andamento', null, null, null, '{}', null);
insert into etapas (obra_id,nome,ordem,data_inicio,data_fim,duracao_dias,percentual_fisico,valor,status) values
 ('${OBRA}','Demolição',1,'2026-10-01','2026-10-20',20,100,50000,'concluida'),
 ('${OBRA}','Elétrica',2,'2026-10-15','2026-12-30',76,40,90000,'em_andamento');
insert into diarios_obra (obra_id,data,numero,servicos,fotos,observacoes,ocorrencias,funcionarios,total_funcionarios) values
 ('${OBRA}','2026-12-10',12,'[{"descricao":"Fiação","percentual_executado":30,"observacao":"interno"}]','[{"url":"https://x/1.jpg","legenda":"a"},{"url":"javascript:alert(1)"}]','NOTA INTERNA','ACIDENTE','[{"nome":"José"}]',6),
 ('${OBRA}','2026-12-11',13,'[]','[]','x','y','[]',4);
insert into documentos_obras (obra_id,nome,tipo,url) values ('${OBRA}','ART','art','https://drive/art'),('${OBRA}','Contrato fornecedor','contrato','https://drive/forn');
insert into planilhas (id,obra_id,tipo,status) values ('00000000-0000-0000-0000-00000000000a','${OBRA}','venda','rascunho'),('00000000-0000-0000-0000-00000000000b','${OBRA}','custo_planejado','rascunho'),('00000000-0000-0000-0000-00000000000c','${OBRA}','aditivo','fechada'),('00000000-0000-0000-0000-00000000000d','${OBRA}','aditivo','rascunho');
update planilhas set aditivo_numero = 1 where id='00000000-0000-0000-0000-00000000000c';
update planilhas set aditivo_numero = 2 where id='00000000-0000-0000-0000-00000000000d';
insert into planilha_categorias (id,obra_id,planilha_id,tipo,nome,ordem) values ('00000000-0000-0000-0000-0000000000c1','${OBRA}','00000000-0000-0000-0000-00000000000a','venda','Elétrica',1),('00000000-0000-0000-0000-0000000000c2','${OBRA}','00000000-0000-0000-0000-00000000000b','custo_planejado','Elétrica custo',1);
insert into planilha_itens (id,categoria_id,obra_id,planilha_id,tipo,codigo,descricao,quantidade,unidade,valor_unitario,ordem) values
 ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000c1','${OBRA}','00000000-0000-0000-0000-00000000000a','venda','1.1','Ponto elétrico',100,'un',200,1),
 ('00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-0000000000c2','${OBRA}','00000000-0000-0000-0000-00000000000b','custo_planejado','1.1','CUSTO SECRETO',100,'un',120,1),
 (gen_random_uuid(),null,'${OBRA}','00000000-0000-0000-0000-00000000000c','aditivo','A1','Aditivo fechado',1,'vb',5000,1),
 (gen_random_uuid(),null,'${OBRA}','00000000-0000-0000-0000-00000000000d','aditivo','A2','Aditivo rascunho',1,'vb',7777,1);
insert into medicao_boletins (id,obra_id,numero,status,data_medicao,data_pagamento,observacao) values
 ('00000000-0000-0000-0000-0000000000b1','${OBRA}',1,'pago','2026-11-01','2026-11-05','obs interna'),
 ('00000000-0000-0000-0000-0000000000b2','${OBRA}',2,'aprovado','2026-12-01',null,null),
 ('00000000-0000-0000-0000-0000000000b3','${OBRA}',3,'rascunho','2026-12-10',null,null);
insert into medicao_itens (boletim_id,planilha_item_id,quantidade,valor_unitario) values
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000e1',20,200),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000e1',10,200),
 ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-0000000000e1',50,200);
`)

const sqlUp = readFileSync(up, 'utf8')
const sqlDown = readFileSync(down, 'utf8')
const sqlUp51 = readFileSync(up51, 'utf8')
const sqlDown51 = readFileSync(down51, 'utf8')
const sqlUp54 = readFileSync(up54, 'utf8')
const sqlDown54 = readFileSync(down54, 'utf8')
const sqlUp55 = readFileSync(up55, 'utf8')
const sqlDown55 = readFileSync(down55, 'utf8')
const sqlUp56 = readFileSync(up56, 'utf8')
const sqlDown56 = readFileSync(down56, 'utf8')
const sqlUp57 = readFileSync(up57, 'utf8')
const sqlDown57 = readFileSync(down57, 'utf8')
const sqlUp60 = readFileSync(up60, 'utf8')
const sqlDown60 = readFileSync(down60, 'utf8')
const sqlUp62 = readFileSync(up62, 'utf8')
const sqlDown62 = readFileSync(down62, 'utf8')
await db.exec(sqlUp)
ok(true, 'migration 0048 aplicada')
await db.exec(sqlUp)
ok(true, 'migration 0048 aplicada de novo (idempotente)')
// Defeito real da 0048 sozinha: painel_obra lia documentos.obra_id (não existe)
ok((await como('authenticated', staff, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === '42703', 'só com a 0048: painel_obra falha (documentos sem obra_id)')
await db.exec(sqlUp51)
await db.exec(sqlUp51)
ok(true, 'migration 0051 aplicada duas vezes (idempotente)')
await db.exec(sqlUp54)
await db.exec(sqlUp54)
ok((await q(`select public from storage.buckets where id='obra-fotos'`))[0]?.public === false, 'migration 0054 aplicada duas vezes; bucket obra-fotos privado')
await db.exec(sqlUp55)
await db.exec(sqlUp55)
ok(true, 'migration 0055 aplicada duas vezes (idempotente)')
await db.exec(sqlUp56)
await db.exec(sqlUp56)
ok(true, 'migration 0056 aplicada duas vezes (idempotente)')
await db.exec(sqlUp57)
await db.exec(sqlUp57)
ok(true, 'migration 0057 aplicada duas vezes (idempotente)')
await db.exec(sqlUp60)
await db.exec(sqlUp60)
await db.exec(sqlUp62)
await db.exec(sqlUp62)
ok((await q(`select public, file_size_limit from storage.buckets where id='obra-documentos'`))[0]?.public === false, 'migration 0062 aplicada duas vezes; bucket obra-documentos privado')
ok(true, 'migration 0060 aplicada duas vezes (idempotente)')
ok((await q(`select table_name from information_schema.columns where table_schema='public' and column_name='visivel_cliente' and table_name like 'documentos%'`)).map(r => r.table_name).join() === 'documentos_obras', '0051: visibilidade só em documentos_obras')

// 1.5.02b
ok((await como('authenticated', cliente, () => erro(db.query(`select fechar_venda('${OBRA}')`)))) === '42501', 'cliente não executa fechar_venda')
ok((await como('authenticated', cliente, () => erro(db.query(`select criar_aditivo('${OBRA}')`)))) === '42501', 'cliente não executa criar_aditivo')
ok((await como('authenticated', staff, () => erro(db.query(`select fechar_venda('${OBRA}')`)))) === null, 'equipe executa fechar_venda')
ok((await q(`select status from planilhas where id='00000000-0000-0000-0000-00000000000a'`))[0].status === 'fechada', 'venda fechada pela equipe')
ok((await como('service_role', { role: 'service_role' }, () => erro(db.query(`select fechar_aditivo('${OBRA}')`)))) !== '42501', 'service_role passa pela checagem')

// Antes de ligar o painel
ok((await como('anon', {}, () => q(`select painel_email_autorizado('cliente@x.com') r`)))[0].r === false, 'anon: e-mail sem acesso → false')

// Equipe configura
await como('authenticated', staff, async () => {
  await db.query(`insert into obra_painel (obra_id, ativo) values ('${OBRA}', true)`)
  await db.query(`insert into obra_acessos (obra_id, email, nome, papel, pode_aprovar) values ('${OBRA}', 'cliente@x.com', 'Ana Souza', 'titular', true), ('${OBRA}', 'arq@x.com', 'Bia Arquiteta', 'arquiteto', false)`)
  await db.query(`update documentos_obras set visivel_cliente = true where nome = 'ART'`)
  await db.query(`update diarios_obra set visivel_cliente = false where numero = 13`)
  await db.query(`insert into obra_decisoes (obra_id, titulo, valor, prazo_dias, aditivo_planilha_id, status, decidida_por_nome) values ('${OBRA}', 'Troca do porcelanato', 2300, 2, '00000000-0000-0000-0000-00000000000d', 'aprovada', 'forjado')`)
  await db.query(`insert into obra_decisoes (obra_id, titulo, valor, prazo_dias) values ('${OBRA}', 'Bancada de granito', -800, 0)`)
})
const decs = await q(`select id, titulo, status, decidida_por_nome from obra_decisoes order by titulo`)
ok(decs.every(d => d.status === 'pendente' && d.decidida_por_nome === null), 'inserção não consegue criar decisão já aprovada')
ok((await como('authenticated', staff, () => erro(db.query(`insert into obra_acessos (obra_id, email, nome) values ('${OBRA}', 'MAIUSCULA@X.COM', 'X')`)))) === '23514', 'e-mail precisa estar em minúsculas (check)')

// Anon: pedir código
ok((await como('anon', {}, () => q(`select painel_email_autorizado(' Cliente@X.com ') r`)))[0].r === true, 'anon: e-mail com acesso → true (normaliza)')
ok((await como('anon', {}, () => q(`select painel_email_autorizado('ninguem@x.com') r`)))[0].r === false, 'anon: e-mail desconhecido → false')
for (let i = 0; i < 5; i++) await como('anon', {}, () => q(`select painel_email_autorizado('cliente@x.com') r`))
ok((await como('anon', {}, () => q(`select painel_email_autorizado('cliente@x.com') r`)))[0].r === false, 'limite: 6º pedido na hora → false')
ok((await como('anon', {}, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === '42501', 'anon não executa painel_obra')
ok((await como('anon', {}, () => erro(db.query(`select * from obra_acessos`)))) === '42501', 'anon não lê obra_acessos')

// Cliente: tabelas diretas
ok((await como('authenticated', cliente, () => q(`select * from obra_decisoes`))).length === 0, 'cliente não lê obra_decisoes direto (RLS)')
ok((await como('authenticated', cliente, () => q(`select * from planilha_itens`))).length === 0, 'cliente não lê planilha_itens direto (RLS)')
ok((await como('authenticated', cliente, () => q(`update obra_painel set ativo=false returning *`))).length === 0, 'cliente não altera obra_painel')

// Cliente: funções
const minhas = (await como('authenticated', cliente, () => q(`select painel_minhas_obras() r`)))[0].r
ok(minhas.length === 1 && minhas[0].nome === 'Casa Joá' && minhas[0].pendentes === 2, 'painel_minhas_obras: 1 obra, 2 pendentes')
const p = (await como('authenticated', cliente, () => q(`select painel_obra('${OBRA}') r`)))[0].r
const texto = JSON.stringify(p)
ok(!/CUSTO SECRETO|NOTA INTERNA|ACIDENTE|José|segredo|obs interna|budget|Aditivo rascunho|7777|lucro|interno/.test(texto), 'payload sem custo, observações, ocorrências, nomes da equipe, aditivo aberto')
ok(!texto.includes('javascript:'), 'foto com endereço não https é descartada')
ok(p.financeiro.contratado_inicial == 20000 && p.financeiro.aditivos == 5000 && p.financeiro.contratado == 25000, 'contratado = venda 20.000 + aditivo fechado 5.000')
ok(p.financeiro.medido == 6000 && p.financeiro.pago == 4000, 'medido 6.000 (aprovado+pago, sem rascunho), pago 4.000')
ok(p.financeiro.boletins.length === 2 && p.financeiro.boletins[0].numero === 2, 'boletins sem rascunho, mais recente primeiro')
ok(p.financeiro.categorias.length === 1 && p.financeiro.categorias[0].medido == 6000 && p.financeiro.categorias[0].itens[0].medido_qtd == 30, 'categoria de venda com medido por item')
ok(p.diario.length === 1 && p.diario[0].fotos.length === 1 && p.diario[0].servicos[0].observacao === undefined, 'diário: só o visível, sem observação de serviço')
ok(p.documentos.length === 1 && p.documentos[0].nome === 'ART', 'documentos: só o liberado')
ok(p.usuario.pode_aprovar === true && p.usuario.nome === 'Ana Souza' && p.usuario.equipe === false, 'usuário: titular que aprova')
ok(p.responsavel.crea === 'RJ-2019103029' && p.pessoas.length === 2, 'responsável técnico e pessoas')
ok(p.obra.contrato_numero === 'C-12' && p.etapas.length === 2, 'obra e etapas')
ok((await q(`select ultimo_acesso_em from obra_acessos where email='cliente@x.com'`))[0].ultimo_acesso_em !== null, 'último acesso registrado')
ok((await como('authenticated', cliente, () => erro(db.query(`select painel_obra('${OBRA2}')`)))) === '42501', 'cliente não abre obra de outro')
ok((await como('authenticated', intruso, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === '42501', 'e-mail sem acesso não abre a obra')
ok((await como('authenticated', intruso, () => q(`select painel_minhas_obras() r`)))[0].r.length === 0, 'e-mail sem acesso: nenhuma obra')

// Decidir
const [granito, porcelanato] = decs
ok((await como('authenticated', { ...cliente, email: 'arq@x.com' }, () => erro(db.query(`select painel_decidir('${porcelanato.id}', true, null)`)))) === '42501', 'arquiteta sem permissão não decide')
ok((await como('authenticated', staff, () => erro(db.query(`select painel_decidir('${porcelanato.id}', true, null)`)))) === '42501', 'equipe não decide pelo cliente')
ok((await como('authenticated', staff, () => erro(db.query(`update obra_decisoes set status='aprovada' where id='${porcelanato.id}'`)))) === '42501', 'equipe não aprova por update direto')
const r1 = (await como('authenticated', cliente, () => q(`select painel_decidir('${porcelanato.id}', true, '  pode seguir  ') r`)))[0].r
ok(r1.status === 'aprovada', 'cliente aprova')
const reg = (await q(`select * from obra_decisoes where id='${porcelanato.id}'`))[0]
ok(reg.decidida_por_nome === 'Ana Souza' && reg.decidida_por_email === 'cliente@x.com' && reg.comentario_cliente === 'pode seguir' && reg.decidida_em, 'registro: quem, e-mail, quando, comentário')
ok((await como('authenticated', cliente, () => erro(db.query(`select painel_decidir('${porcelanato.id}', false, null)`)))) === '22023', 'não decide duas vezes')
ok((await como('authenticated', staff, () => erro(db.query(`update obra_decisoes set valor=1 where id='${porcelanato.id}'`)))) === '42501', 'decidida: equipe não altera')
ok((await como('authenticated', staff, () => erro(db.query(`delete from obra_decisoes where id='${porcelanato.id}'`)))) === '42501', 'decidida: equipe não apaga')
ok((await como('authenticated', staff, () => erro(db.query(`update obra_decisoes set titulo='Bancada de granito preto' where id='${granito.id}'`)))) === null, 'pendente: equipe edita')
ok((await como('authenticated', staff, () => erro(db.query(`update obra_decisoes set status='cancelada' where id='${granito.id}'`)))) === null, 'pendente: equipe cancela')
const p2 = (await como('authenticated', cliente, () => q(`select painel_obra('${OBRA}') r`)))[0].r
ok(p2.decisoes.length === 1 && p2.decisoes[0].aditivo_numero === 2, 'cancelada some do painel; aditivo ligado aparece')

// Fotos no bucket privado (0054)
{
  const [d12, d13] = (await q(`select id from diarios_obra where obra_id='${OBRA}' order by numero`)).map(r => r.id)
  const f = (dia, nome) => `${OBRA}/${dia}/${nome}`
  await como('authenticated', staff, () => db.query(`insert into storage.objects (bucket_id, name, metadata, created_at) values
    ('obra-fotos', '${f(d12, 'a.jpg')}', '{"size":300000}', now() - interval '2 hours'),
    ('obra-fotos', '${f(d12, 'a-p.jpg')}', '{"size":40000}', now() - interval '2 hours'),
    ('obra-fotos', '${f(d13, 'b.jpg')}', '{"size":200000}', now() - interval '2 hours'),
    ('obra-fotos', '${f(d12, 'solta.jpg')}', '{"size":100000}', now() - interval '2 hours'),
    ('obra-fotos', '${f(d12, 'enviando.jpg')}', '{"size":50000}', now()),
    ('obra-fotos', '${OBRA2}/x/c.jpg', '{"size":7}', now() - interval '2 hours')`))
  ok((await como('authenticated', cliente, () => erro(db.query(`insert into storage.objects (bucket_id, name) values ('obra-fotos', '${f(d12, 'z.jpg')}')`)))) === '42501', 'fotos: cliente não envia arquivo')
  const vistos = (await como('authenticated', cliente, () => q(`select name from storage.objects where bucket_id='obra-fotos' order by name`))).map(r => r.name)
  ok(vistos.length === 4 && vistos.every(n => n.startsWith(`${OBRA}/${d12}/`)), 'fotos: cliente lê só as do diário liberado da obra dele')
  ok((await como('authenticated', intruso, () => q(`select name from storage.objects where bucket_id='obra-fotos'`))).length === 0, 'fotos: e-mail sem acesso não lê nada')
  ok((await como('authenticated', cliente, () => q(`update storage.objects set name = 'x' where bucket_id='obra-fotos' returning name`))).length === 0, 'fotos: cliente não altera arquivo')

  await como('authenticated', staff, () => db.query(`update diarios_obra set fotos = $1 where id = $2`, [JSON.stringify([
    { url: 'https://x/1.jpg', legenda: 'antiga' },
    { url: `/api/obra-foto/${f(d12, 'a.jpg')}`, path: f(d12, 'a.jpg'), previa: f(d12, 'a-p.jpg'), legenda: 'nova' },
    { url: 'forjada', path: `${OBRA2}/x/c.jpg` },
    { url: 'forjada', path: `${OBRA}/${d13}/b.jpg` },
    { url: 'forjada', path: `${OBRA}/${d12}/../${d13}/b.jpg` },
  ]), d12]))
  const pf = (await como('authenticated', cliente, () => q(`select painel_obra('${OBRA}') r`)))[0].r
  const fotos = pf.diario[0].fotos
  ok(fotos.length === 2 && fotos[1].url === `/api/obra-foto/${f(d12, 'a.jpg')}` && fotos[1].previa === `/api/obra-foto/${f(d12, 'a-p.jpg')}`, 'painel_obra: foto do bucket vira /api/obra-foto com prévia')
  ok(!JSON.stringify(fotos).includes('forjada'), 'painel_obra: caminho de outra obra, de outro diário ou com ".." é descartado')

  const uso = (await como('authenticated', staff, () => q(`select obra_fotos_uso('${OBRA}') r`)))[0].r
  ok(Number(uso.arquivos) === 5 && Number(uso.bytes) === 690000, 'uso: soma só os arquivos da obra')
  // b.jpg é citada (na entrada forjada acima), então não é solta; enviando.jpg é da última hora
  ok(uso.soltas.length === 1 && uso.soltas[0] === f(d12, 'solta.jpg') && Number(uso.soltas_bytes) === 100000, 'uso: soltas = sem diário que cite, fora a última hora')
  ok((await como('authenticated', cliente, () => erro(db.query(`select obra_fotos_uso('${OBRA}')`)))) === '42501', 'uso: cliente não consulta')
}

// Avisos por e-mail (0055)
{
  const pend = (claims, obra = null, resumo = false) => como('authenticated', claims, () => q(`select painel_avisos_pendentes(${obra ? `'${obra}'` : 'null'}, ${resumo}) r`)).then(r => r[0].r)
  // A 0055 foi aplicada antes de a equipe configurar o painel: as decisões criadas depois já entraram na fila
  ok((await q(`select count(*)::int n from obra_avisos where tipo='decisao'`))[0].n === 2 && (await q(`select count(*)::int n from obra_avisos where tipo<>'decisao'`))[0].n === 0, 'avisos: decisões criadas com o painel ligado entram; diário e medição de antes, não')
  await q(`update obra_avisos set enviado_em = now()`)
  await como('authenticated', staff, async () => {
    await db.query(`insert into diarios_obra (obra_id,data,numero,servicos,fotos) values ('${OBRA}','2026-12-14',20,'[{"descricao":"Reboco"},{"descricao":""}]','[{"url":"https://x/9.jpg"}]')`)
    await db.query(`insert into diarios_obra (obra_id,data,numero,servicos,fotos,visivel_cliente) values ('${OBRA}','2026-12-14',21,'[]','[]',false)`)
    await db.query(`update medicao_boletins set status='pago' where numero=2 and obra_id='${OBRA}'`)
    await db.query(`update medicao_boletins set status='aprovado' where numero=3 and obra_id='${OBRA}'`)
  })
  const fila1 = await q(`select tipo from obra_avisos where enviado_em is null order by tipo`)
  ok(fila1.map(r => r.tipo).join() === 'diario,medicao,pagamento', 'avisos: diário visível, medição aprovada e paga entram; diário escondido não')
  ok((await pend(staff)).length === 0, 'avisos: sem decisão, nada urgente')
  const resumo = await pend(staff, null, true)
  ok(resumo.length === 1 && resumo[0].diarios.length === 1 && resumo[0].diarios[0].servicos.join() === 'Reboco' && resumo[0].diarios[0].fotos === 1, 'resumo: diário com serviços e nº de fotos')
  ok(resumo[0].medicoes.length === 2 && resumo[0].medicoes.find(m => m.numero === 2).pago === true && Number(resumo[0].medicoes.find(m => m.numero === 2).valor) === 2000, 'resumo: medição paga e aprovada com valor')
  ok(resumo[0].destinatarios.length === 1 && resumo[0].destinatarios[0].email === 'cliente@x.com', 'resumo: só quem já entrou ou foi convidado')
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_avisos_pendentes(null, true)`)))) === '42501', 'avisos: cliente não lê a fila')
  ok((await como('authenticated', cliente, () => erro(db.query(`select * from obra_avisos`)))) === null && (await como('authenticated', cliente, () => q(`select * from obra_avisos`))).length === 0, 'avisos: RLS esconde a fila do cliente')

  await como('authenticated', staff, () => db.query(`update diarios_obra set visivel_cliente=true where numero=21 and obra_id='${OBRA}'`))
  await como('authenticated', staff, () => db.query(`insert into obra_decisoes (obra_id, titulo, valor, prazo_dias) values ('${OBRA}', 'Troca da louça', 1500, 1), ('${OBRA}', 'Cor do rodapé', 0, 0)`))
  const urg = await pend(staff)
  ok(urg.length === 1 && urg[0].decisoes.length === 2 && urg[0].diarios.length === 2 && urg[0].avisos.length === 6, 'urgente: decisão nova leva tudo junto; diário liberado depois entra')
  const rodape = (await q(`select id from obra_decisoes where titulo='Cor do rodapé'`))[0].id
  await como('authenticated', cliente, () => q(`select painel_decidir('${rodape}', true, null)`))
  ok((await pend(staff))[0].decisoes.length === 1, 'decisão já respondida sai do e-mail')
  ok((await como('authenticated', staff, () => q(`select painel_avisos_marcar($1::uuid[]) r`, [urg[0].avisos])))[0].r === 6, 'marcar: 6 avisos enviados')
  ok((await pend(staff, null, true)).length === 0 && (await pend(staff, OBRA)).length === 0, 'depois de marcar, nada pendente')

  // Preferência do cliente
  ok((await como('authenticated', cliente, () => q(`select painel_avisos_preferencia('${OBRA}') r`)))[0].r.avisos_email === true, 'preferência: padrão é receber')
  ok((await como('authenticated', cliente, () => q(`select painel_avisos_preferencia('${OBRA}', false) r`)))[0].r.avisos_email === false, 'preferência: cliente desliga')
  ok((await como('authenticated', staff, () => q(`select painel_avisos_preferencia('${OBRA}') r`)))[0].r === null, 'preferência: equipe recebe nulo')
  ok((await como('authenticated', intruso, () => erro(db.query(`select painel_avisos_preferencia('${OBRA}', true)`)))) === '42501', 'preferência: e-mail sem acesso não muda nada')
  await como('authenticated', staff, () => db.query(`insert into obra_decisoes (obra_id, titulo) values ('${OBRA}', 'Puxadores')`))
  ok((await pend(staff))[0].destinatarios.length === 0, 'cliente que desligou não está nos destinatários')
  await como('authenticated', cliente, () => q(`select painel_avisos_preferencia('${OBRA}', true) r`))
  await como('authenticated', staff, () => q(`select painel_avisos_marcar(array(select id from obra_avisos where enviado_em is null)) r`))
}

// Entrega da obra (0056)
{
  const arq = { ...cliente, email: 'arq@x.com' }
  const ent = async (quem) => (await como('authenticated', quem, () => q(`select painel_entrega('${OBRA}') r`)))[0].r
  const st = (sql) => como('authenticated', staff, () => erro(db.query(sql)))
  ok((await ent(cliente)) === null, 'entrega: sem linha, cliente recebe nulo')
  ok((await st(`insert into obra_entrega (obra_id) values ('${OBRA}')`)) === null, 'entrega: equipe cria (preparando)')
  ok((await ent(cliente)) === null, 'entrega: preparando, cliente não vê')
  ok((await ent(staff))?.status === 'preparando', 'entrega: preparando, equipe vê (prévia)')
  ok((await como('authenticated', intruso, () => erro(db.query(`select painel_entrega('${OBRA}')`)))) === '42501', 'entrega: e-mail sem acesso é barrado')
  ok((await como('anon', {}, () => erro(db.query(`select painel_entrega('${OBRA}')`)))) === '42501', 'entrega: anon é barrado')
  ok((await como('authenticated', cliente, () => q(`select * from obra_entrega`))).length === 0, 'entrega: cliente não lê a tabela')
  ok((await como('authenticated', cliente, () => erro(db.query(`insert into obra_vistoria_pendencias (obra_id, descricao) values ('${OBRA}', 'Forjada')`)))) === '42501', 'entrega: cliente não grava pendência')
  ok((await st(`update obra_entrega set status='entregue' where obra_id='${OBRA}'`)) === '23514', 'entrega: entregue exige data')
  ok((await st(`update obra_entrega set recebido_em=now() where obra_id='${OBRA}'`)) === '42501', 'entrega: equipe não registra recebimento')
  ok((await st(`insert into obra_entrega_sistemas (obra_id, nome, garantias) values ('${OBRA}', 'X1', '[{"item":"Teste","meses":0}]')`)) === '23514', 'sistemas: garantia de 0 meses recusada')
  ok((await st(`insert into obra_entrega_sistemas (obra_id, nome, garantias) values ('${OBRA}', 'X2', '[{"item":"Teste","meses":1.5}]')`)) === '23514', 'sistemas: meses quebrados recusados')
  ok((await st(`insert into obra_entrega_sistemas (obra_id, nome, manutencoes) values ('${OBRA}', 'X3', '[{"atividade":"Limpar ralos","meses":3,"quem":"vizinho"}]')`)) === '23514', 'sistemas: responsável inválido recusado')
  ok((await st(`insert into obra_entrega_sistemas (obra_id, nome, garantias) values ('${OBRA}', 'X4', '{"item":"x"}')`)) === '23514', 'sistemas: lista precisa ser array')
  ok((await st(`insert into obra_entrega_sistemas (obra_id, nome, cuidados, garantias, manutencoes, ordem) values
    ('${OBRA}', 'Impermeabilização', 'Não perfure pisos de áreas molhadas.', '[{"item":"Estanqueidade","meses":60}]', '[{"atividade":"Revisar rejuntes e ralos","meses":12,"quem":"proprietario"}]', 1),
    ('${OBRA}', 'Instalações elétricas', null, '[{"item":"Instalação","meses":36},{"item":"Equipamentos","meses":12}]', '[{"atividade":"Testar o DR","meses":1,"quem":"proprietario"},{"atividade":"Reapertar o quadro","meses":24,"quem":"especializada"}]', 2)`)) === null, 'sistemas: equipe grava sistemas válidos')
  await st(`insert into obra_vistoria_pendencias (obra_id, ambiente, descricao, prazo, ordem) values ('${OBRA}', 'Suíte', 'Ajustar porta do armário', '2026-12-20', 1), ('${OBRA}', 'Varanda', 'Retocar pintura do guarda-corpo', null, 2)`)
  await st(`insert into documentos_obras (id, obra_id, nome, tipo, url, visivel_cliente) values
    ('00000000-0000-0000-0000-0000000000f1', '${OBRA}', 'Termo assinado', 'outro', 'https://x/termo.pdf', false),
    ('00000000-0000-0000-0000-0000000000f2', '${OBRA}', 'Manual do proprietário', 'outro', 'https://x/manual.pdf', true),
    ('00000000-0000-0000-0000-0000000000f3', '${OBRA2}', 'De outra obra', 'outro', 'https://x/outra.pdf', true)`)
  await st(`update obra_entrega set status='vistoria', vistoria_em='2026-12-18', termo_documento_id='00000000-0000-0000-0000-0000000000f1', manual_documento_id='00000000-0000-0000-0000-0000000000f2' where obra_id='${OBRA}'`)
  let e = await ent(cliente)
  ok(e?.status === 'vistoria' && e.pendencias.length === 2, 'vistoria: cliente vê as pendências')
  ok(e.sistemas.length === 0 && e.manual === null && e.manual_publicado === false, 'vistoria: garantias e manual só depois de publicados')
  ok((await ent(staff)).sistemas.length === 2, 'vistoria: equipe vê os sistemas antes de publicar (prévia)')
  ok(e.termo === null, 'termo: documento escondido do cliente não aparece')
  ok(e.pode_receber === false, 'vistoria: ainda não dá para confirmar recebimento')
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_entrega_receber('${OBRA}')`)))) === '22023', 'vistoria: confirmar recebimento é recusado')
  await st(`update obra_entrega set manual_publicado_em=now() where obra_id='${OBRA}'`)
  await st(`update documentos_obras set visivel_cliente=true where id='00000000-0000-0000-0000-0000000000f1'`)
  e = await ent(cliente)
  ok(e.sistemas.length === 2 && e.sistemas[1].garantias.length === 2 && e.sistemas[1].manutencoes[1].quem === 'especializada', 'publicado: cliente vê sistemas, garantias e manutenções')
  ok(e.manual?.url === 'https://x/manual.pdf' && e.termo?.nome === 'Termo assinado', 'publicado: manual e termo liberados aparecem')
  await st(`update obra_entrega set termo_documento_id='00000000-0000-0000-0000-0000000000f3' where obra_id='${OBRA}'`)
  ok((await ent(cliente)).termo === null, 'termo: documento de outra obra não aparece')
  await st(`update obra_vistoria_pendencias set resolvida_em='2026-12-19' where descricao like 'Ajustar%'`)
  await st(`update obra_entrega set status='entregue', entregue_em='2026-12-20' where obra_id='${OBRA}'`)
  ok((await ent(cliente)).pode_receber === true && (await ent(arq)).pode_receber === false, 'entregue: só quem decide pode confirmar')
  ok((await ent(cliente)).pendencias[0].resolvida_em === null, 'pendências abertas vêm primeiro')
  ok((await como('authenticated', arq, () => erro(db.query(`select painel_entrega_receber('${OBRA}')`)))) === '42501', 'recebimento: arquiteta sem permissão é barrada')
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_entrega_receber('${OBRA}', repeat('x', 1001))`)))) === '22023', 'recebimento: comentário longo recusado')
  const r = (await como('authenticated', cliente, () => q(`select painel_entrega_receber('${OBRA}', 'Tudo certo, obrigada') r`)))[0].r
  ok(r.ressalvas === 1, 'recebimento gravado com 1 ressalva (pendência aberta)')
  e = await ent(cliente)
  ok(e.recebido?.nome === 'Ana Souza' && e.recebido.comentario === 'Tudo certo, obrigada' && e.recebido.ressalvas[0].descricao.startsWith('Retocar') && e.pode_receber === false, 'recebimento: quem, comentário e ressalvas no painel')
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_entrega_receber('${OBRA}')`)))) === '22023', 'recebimento: não confirma duas vezes')
  ok((await st(`update obra_entrega set entregue_em='2026-12-01' where obra_id='${OBRA}'`)) === '42501', 'recebida: data da entrega não muda')
  ok((await st(`update obra_entrega set recebido_comentario='editado' where obra_id='${OBRA}'`)) === '42501', 'recebida: recebimento não é editado')
  ok((await st(`update obra_entrega set status='vistoria' where obra_id='${OBRA}'`)) === '42501', 'recebida: situação não volta')
  ok((await st(`delete from obra_entrega where obra_id='${OBRA}'`)) === '42501', 'recebida: não é apagada')
  ok((await st(`update obra_entrega set mensagem='Bem-vindos à casa nova.' where obra_id='${OBRA}'`)) === null, 'recebida: mensagem ainda pode mudar')
  await st(`update obra_vistoria_pendencias set resolvida_em='2026-12-22' where resolvida_em is null`)
  e = await ent(cliente)
  ok(e.recebido.ressalvas.length === 1 && e.pendencias.every(p => p.resolvida_em), 'ressalvas guardadas não mudam quando a pendência é resolvida')
}

// Pessoas: o titular convida e remove (0057)
{
  const arq = { ...cliente, email: 'arq@x.com' }
  const mae = { ...cliente, sub: '55555555-5555-5555-5555-555555555555', email: 'mae@x.com' }
  const cli = (quem, sql) => como('authenticated', quem, () => erro(db.query(sql)))
  const idDe = async (email) => (await q(`select id from obra_acessos where email='${email}' and obra_id='${OBRA}'`))[0]?.id
  const val = async (quem, sql) => (await como('authenticated', quem, () => q(sql)))[0].r
  ok((await cli(arq, `select painel_pessoas('${OBRA}')`)) === '42501', 'pessoas: quem não é titular não vê a lista com e-mails')
  ok((await cli(intruso, `select painel_pessoas('${OBRA}')`)) === '42501', 'pessoas: e-mail sem acesso é barrado')
  ok((await como('anon', {}, () => erro(db.query(`select painel_pessoas('${OBRA}')`)))) === '42501', 'pessoas: anon é barrado')
  let lista = await val(cliente, `select painel_pessoas('${OBRA}') r`)
  ok(lista[0].papel === 'titular' && lista[0].eu === true && lista[0].pode_remover === false && lista.some(p => p.email === 'arq@x.com' && p.pode_remover), 'pessoas: titular vê a lista, ele primeiro, e quem pode remover')
  ok((await val(staff, `select painel_pessoas('${OBRA}') r`)).length === lista.length, 'pessoas: equipe vê a mesma lista (prévia)')
  ok((await cli(cliente, `select painel_convidar('${OBRA}', 'novo@x.com', 'Novo', 'titular')`)) === '22023', 'convidar: não cria outro titular')
  ok((await cli(cliente, `select painel_convidar('${OBRA}', 'sem-arroba', 'Fulano', 'familia')`)) === '22023', 'convidar: e-mail inválido')
  ok((await cli(cliente, `select painel_convidar('${OBRA}', 'x@x.com', 'F', 'familia')`)) === '22023', 'convidar: nome curto')
  ok((await cli(cliente, `select painel_convidar('${OBRA}', 'arq@x.com', 'Bia', 'arquiteto')`)) === '22023', 'convidar: e-mail que já acompanha')
  ok((await cli(arq, `select painel_convidar('${OBRA}', 'x@x.com', 'Fulano', 'familia')`)) === '42501', 'convidar: só o titular convida')
  ok((await cli(cliente, `select painel_convidar('${OBRA2}', 'x@x.com', 'Fulano', 'familia')`)) === '42501', 'convidar: titular não convida em obra que não é dele')
  const idMae = await val(cliente, `select painel_convidar('${OBRA}', '  Mae@X.com ', '  Maria   Souza ', 'familia') r`)
  const m1 = (await q(`select email, nome, papel, pode_aprovar, ativo, convidado_por = (select id from obra_acessos where email='cliente@x.com' and obra_id='${OBRA}') por_titular from obra_acessos where id='${idMae}'`))[0]
  ok(m1.email === 'mae@x.com' && m1.nome === 'Maria Souza' && m1.papel === 'familia' && m1.pode_aprovar === false && m1.ativo && m1.por_titular, 'convidar: e-mail e nome normalizados, sem poder decidir, com quem convidou')
  ok((await como('anon', {}, () => q(`select painel_email_autorizado('mae@x.com') r`)))[0].r === true, 'convidada já pode pedir o código de acesso')
  ok((await cli(mae, `select painel_obra('${OBRA}')`)) === null, 'convidada abre o painel')
  ok((await cli(mae, `select painel_convidar('${OBRA}', 'y@x.com', 'Fulano', 'familia')`)) === '42501', 'convidada (família) não convida')
  const prep = await val(cliente, `select painel_convite_preparar('${idMae}') r`)
  ok(prep.email === 'mae@x.com' && prep.convidado_por === 'Ana Souza' && prep.obra_nome === 'Casa Joá', 'convite: dados para o e-mail (quem convidou e a obra)')
  await val(cliente, `select painel_convite_preparar('${idMae}') r`)
  await val(cliente, `select painel_convite_preparar('${idMae}') r`)
  ok((await cli(cliente, `select painel_convite_preparar('${idMae}')`)) === '22023', 'convite: no máximo 3 por pessoa por dia')
  ok((await cli(arq, `select painel_convite_preparar('${idMae}')`)) === '42501', 'convite: só o titular dispara')
  ok((await cli(cliente, `select painel_convite_preparar('${await idDe('cliente@x.com')}')`)) === '22023', 'convite: não para o próprio titular')
  await cli(cliente, `select painel_convite_enviado('${idMae}')`)
  ok((await q(`select convite_enviado_em from obra_acessos where id='${idMae}'`))[0].convite_enviado_em !== null, 'convite: envio registrado')
  ok((await cli(cliente, `update obra_acessos set pode_aprovar=true where id='${idMae}'`)) === null && (await q(`select pode_aprovar from obra_acessos where id='${idMae}'`))[0].pode_aprovar === false, 'titular não muda permissões direto na tabela (RLS)')
  await cli(staff, `insert into obra_acessos (obra_id, email, nome, papel, pode_aprovar) values ('${OBRA}', 'socio@x.com', 'Sócio', 'familia', true)`)
  ok((await cli(cliente, `select painel_remover_pessoa('${await idDe('socio@x.com')}')`)) === '42501', 'remover: quem decide só sai pela equipe')
  ok((await cli(cliente, `select painel_remover_pessoa('${await idDe('cliente@x.com')}')`)) === '42501', 'remover: titular não remove a si mesmo')
  ok((await cli(mae, `select painel_remover_pessoa('${await idDe('arq@x.com')}')`)) === '42501', 'remover: só o titular remove')
  const idArq = (await q(`select id from obra_acessos where email='arq@x.com' and obra_id='${OBRA}'`))[0].id
  ok((await cli(cliente, `select painel_remover_pessoa('${idArq}')`)) === null, 'remover: titular remove a arquiteta')
  const a1 = (await q(`select ativo, removido_em, removido_por from obra_acessos where id='${idArq}'`))[0]
  ok(a1.ativo === false && a1.removido_em !== null && a1.removido_por === CLI, 'remover: desativa e registra quem e quando')
  ok((await cli(arq, `select painel_obra('${OBRA}')`)) === '42501', 'removida não abre mais o painel')
  ok((await como('anon', {}, () => q(`select painel_email_autorizado('arq@x.com') r`)))[0].r === false, 'removida não recebe código de acesso')
  ok((await cli(cliente, `select painel_remover_pessoa('${idArq}')`)) === '22023', 'remover: duas vezes, avisa')
  ok(!(await val(cliente, `select painel_pessoas('${OBRA}') r`)).some(p => p.email === 'arq@x.com'), 'removida sai da lista')
  ok((await val(cliente, `select painel_convidar('${OBRA}', 'arq@x.com', 'Bia Arquiteta', 'arquiteto') r`)) === idArq, 'convidar de novo reativa o mesmo acesso')
  ok((await q(`select ativo and removido_em is null and not pode_aprovar ok from obra_acessos where id='${idArq}'`))[0].ok, 'reativada sem marca de remoção e sem poder decidir')
  const antes = (await q(`select count(*)::int n from obra_acessos where obra_id='${OBRA}' and ativo and papel<>'titular'`))[0].n
  for (let i = antes; i < 12; i++) await val(cliente, `select painel_convidar('${OBRA}', 'p${i}@x.com', 'Pessoa ${i}', 'outro') r`)
  ok((await cli(cliente, `select painel_convidar('${OBRA}', 'p99@x.com', 'Pessoa 99', 'outro')`)) === '22023', 'convidar: limite de 12 pessoas')
  const ps = (await q(`select id from obra_acessos where email ~ '^p[0-9]+@x.com$' order by email`)).map(r => r.id)
  for (const id of [...ps, ...ps]) await como('authenticated', cliente, () => erro(db.query(`select painel_convite_preparar('${id}')`)))
  ok((await q(`select count(*)::int n from bastidores.painel_convites where obra_id='${OBRA}'`))[0].n === 15, 'convite: até 15 por obra por dia (os demais recusados)')
  ok((await como('authenticated', cliente, () => erro(db.query(`select * from bastidores.painel_convites`)))) === '42501', 'cliente não lê o registro de convites')
  await q(`delete from obra_acessos where email ~ '^p[0-9]+@x.com$' or email = 'socio@x.com'`)
  await q(`delete from bastidores.painel_convites`)
}

// Avisos no celular (0060)
{
  const servico = { role: 'service_role' }
  const filho = { ...cliente, sub: '66666666-6666-6666-6666-666666666666', email: 'filho@x.com' }
  const P = 'B' + 'A'.repeat(86) // 65 bytes em base64url
  const A = 'k'.repeat(22) // 16 bytes
  const ep = n => `https://fcm.googleapis.com/fcm/send/aparelho-${n}`
  const insc = (quem, endpoint, p = P, a = A) => como(quem.role === 'anon' ? 'anon' : 'authenticated', quem, () => erro(db.query(`select painel_push_inscrever($1, $2, $3, 'Android')`, [endpoint, p, a])))
  const val = async (quem, sql, params) => (await como(quem.role === 'service_role' ? 'service_role' : 'authenticated', quem, () => q(sql, params)))[0].r
  const pend = () => val(servico, `select painel_push_pendentes() r`)

  ok((await insc(intruso, ep(1))) === '42501', 'push: quem não acompanha obra não inscreve aparelho')
  ok((await insc({ role: 'anon' }, ep(1))) === '42501', 'push: anon barrado')
  ok((await insc(cliente, 'https://evil.example.com/push/1')) === '22023', 'push: endpoint fora dos serviços de push recusado')
  ok((await insc(cliente, 'http://fcm.googleapis.com/fcm/send/x')) === '22023', 'push: endpoint sem https recusado')
  ok((await insc(cliente, ep(1), 'curta')) === '22023', 'push: chave inválida recusada')
  ok((await insc(cliente, ep(1))) === null, 'push: cliente inscreve aparelho (Google)')
  ok((await insc(cliente, 'https://web.push.apple.com/QGx1')) === null && (await insc(cliente, 'https://updates.push.services.mozilla.com/wpush/v2/x')) === null
    && (await insc(cliente, 'https://wns2-bn3p.notify.windows.com/w/?token=x')) === null, 'push: Apple, Mozilla e Microsoft aceitos')
  const r1 = (await q(`select email, user_id from painel_push where endpoint=$1`, [ep(1)]))[0]
  ok(r1.email === 'cliente@x.com' && r1.user_id === CLI, 'push: linha guarda e-mail e usuário de quem inscreveu')
  ok((await insc(cliente, ep(1))) === null && (await q(`select count(*)::int n from painel_push where endpoint=$1`, [ep(1)]))[0].n === 1, 'push: inscrever de novo não duplica')
  ok((await val(cliente, `select painel_push_ativo($1) r`, [ep(1)])) === true && (await val(intruso, `select painel_push_ativo($1) r`, [ep(1)])) === false, 'push: "ativo" só para o dono do aparelho')
  ok((await como('authenticated', cliente, () => q(`select * from painel_push`))).length === 0, 'push: cliente não lê a tabela (RLS)')
  ok((await como('authenticated', cliente, () => erro(db.query(`update painel_push set email='x@x.com'`)))) === null && (await q(`select count(*)::int n from painel_push where email='x@x.com'`))[0].n === 0, 'push: cliente não altera a tabela direto')

  // Limite de 10 aparelhos por e-mail: sai o mais antigo
  for (let i = 2; i <= 7; i++) await insc(cliente, ep(i))
  await q(`update painel_push set criado_em = now() - (row_number_ * interval '1 minute') from (select id i, row_number() over (order by endpoint) row_number_ from painel_push) x where x.i = painel_push.id`)
  const maisAntigo = (await q(`select endpoint from painel_push where email='cliente@x.com' order by criado_em limit 1`))[0].endpoint
  await insc(cliente, ep(8))
  const n10 = await q(`select endpoint from painel_push where email='cliente@x.com'`)
  ok(n10.length === 10 && !n10.some(r => r.endpoint === maisAntigo), 'push: até 10 aparelhos; o mais antigo sai')

  // Aparelho que troca de dono
  await q(`insert into obra_acessos (obra_id, email, nome, papel, pode_aprovar, convite_enviado_em) values ('${OBRA}', 'filho@x.com', 'Filho', 'familia', false, now())`)
  ok((await insc(filho, ep(8))) === null && (await q(`select email from painel_push where endpoint=$1`, [ep(8)]))[0].email === 'filho@x.com', 'push: mesmo aparelho inscrito por outra pessoa passa para ela')
  ok((await insc(filho, ep(9))) === null, 'push: segundo aparelho do filho')

  // Teste e cancelamento
  const t1 = await val(cliente, `select painel_push_teste($1) r`, [ep(1)])
  ok(t1.endpoint === ep(1) && t1.p256dh === P && t1.auth === A, 'push teste: devolve as chaves do próprio aparelho')
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_push_teste($1)`, [ep(1)])))) === '22023', 'push teste: no máximo um a cada 30 s')
  ok((await como('authenticated', intruso, () => erro(db.query(`select painel_push_teste($1)`, [ep(2)])))) === '22023', 'push teste: aparelho de outra pessoa não')
  ok((await val(intruso, `select painel_push_cancelar($1) r`, [ep(2)])) === 0 && (await val(cliente, `select painel_push_cancelar($1) r`, [ep(2)])) === 1, 'push: só o dono desliga o aparelho')

  // Fila: o push é independente do e-mail
  ok((await pend()).length === 1, 'push: avisos criados depois da 0060 entram na fila do push')
  await db.exec(sqlUp60) // como aplicar a 0060 com a fila do e-mail já cheia
  ok((await pend()).length === 0, 'push: aplicar a 0060 não dispara o passado')
  await como('authenticated', staff, async () => {
    await db.query(`insert into obra_decisoes (obra_id, titulo) values ('${OBRA}', 'Cor da fachada')`)
    await db.query(`insert into diarios_obra (obra_id,data,numero,fotos) values ('${OBRA}','2026-12-16',30,'[{"url":"a"},{"url":"b"}]')`)
    await db.query(`insert into diarios_obra (obra_id,data,numero,fotos) values ('${OBRA}','2026-12-10',31,'[{"url":"c"}]')`)
  })
  await q(`update obra_avisos set criado_em = now() - interval '4 days' where ref_id = (select id from diarios_obra where numero=31)`)
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_push_pendentes()`)))) === '42501', 'push: cliente não lê a fila')
  const f1 = await pend()
  ok(f1.length === 1 && f1[0].obra_nome === 'Casa Joá' && f1[0].decisoes.join() === 'Cor da fachada' && f1[0].diarios === 1 && f1[0].fotos === 2 && f1[0].avisos.length === 3,
    'push: decisão e diário novos; aviso de mais de 3 dias sai do texto mas é marcado')
  const emails = f1[0].aparelhos.map(a => a.endpoint)
  ok(f1[0].aparelhos.length === 10 && emails.includes(ep(8)) && !emails.includes(ep(2)), 'push: aparelhos de quem acompanha a obra')
  await q(`update obra_acessos set ativo=false where email='filho@x.com'`)
  ok((await pend())[0].aparelhos.length === 8, 'push: quem perdeu o acesso não recebe')
  ok((await como('authenticated', filho, () => erro(db.query(`select painel_push_inscrever($1, $2, $3)`, [ep(10), P, A])))) === '42501', 'push: sem acesso ativo não inscreve')
  const fachada = (await q(`select id from obra_decisoes where titulo='Cor da fachada'`))[0].id
  await como('authenticated', cliente, () => q(`select painel_decidir('${fachada}', true, null)`))
  ok((await pend())[0].decisoes.length === 0, 'push: decisão já respondida sai do texto')
  ok((await val(servico, `select painel_push_marcar($1::uuid[]) r`, [f1[0].avisos])) === 3 && (await pend()).length === 0, 'push: marcar esvazia a fila do push')
  ok((await q(`select count(*)::int n from obra_avisos where enviado_em is null`))[0].n === 3, 'push: a fila do e-mail continua pendente')
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_push_marcar('{}'::uuid[])`)))) === '42501', 'push: cliente não marca a fila')

  // Resultado do envio
  const [ok1, falha1, sumiu] = [ep(1), ep(3), ep(4)]
  const idEp = async e => (await q(`select id from painel_push where endpoint=$1`, [e]))[0]?.id
  const ids = [await idEp(ok1), await idEp(falha1), await idEp(sumiu)]
  await val(servico, `select painel_push_resultado($1::uuid[], $2::uuid[], $3::uuid[]) r`, [[ids[0]], [ids[1]], [ids[2]]])
  const r2 = (await q(`select ultimo_envio_em is not null enviado, falhas from painel_push where id=$1`, [ids[0]]))[0]
  ok(r2.enviado && r2.falhas === 0 && (await idEp(sumiu)) === undefined && (await q(`select falhas from painel_push where id=$1`, [ids[1]]))[0].falhas === 1, 'push: entregue registra, aparelho inexistente sai, falha conta')
  for (let i = 0; i < 4; i++) await val(servico, `select painel_push_resultado('{}'::uuid[], $1::uuid[], '{}'::uuid[]) r`, [[ids[1]]])
  ok((await idEp(falha1)) === undefined, 'push: 5 falhas seguidas apagam o aparelho')
  ok((await como('authenticated', cliente, () => erro(db.query(`select painel_push_resultado('{}', '{}', '{}')`)))) === '42501', 'push: cliente não registra resultado')

  // Reaplicar a migration marca o que estiver pendente (não dispara o passado)
  await como('authenticated', staff, () => db.query(`insert into obra_decisoes (obra_id, titulo) values ('${OBRA}', 'Cor do portão')`))
  ok((await pend()).length === 1, 'push: decisão nova entra na fila')
  await db.exec(sqlUp60)
  ok((await pend()).length === 0 && (await q(`select count(*)::int n from painel_push`))[0].n > 0, 'push: reaplicar a 0060 não reenvia nem apaga aparelhos')
  await q(`update obra_avisos set enviado_em = now() where enviado_em is null`)
}

// Documentos da obra enviados pelo sistema (0062)
{
  const st = sql => como('authenticated', staff, () => erro(db.query(sql)))
  const id = n => `00000000-0000-0000-0000-0000000000d${n}`
  const A = (n, arq = 'contrato.pdf') => `/api/arquivo/obra-documentos/${OBRA}/${id(n)}/${arq}`
  ok((await st(`insert into documentos_obras (id, obra_id, nome, tipo, url, tamanho_kb, visivel_cliente) values
    ('${id(1)}', '${OBRA}', 'Contrato assinado', 'contrato', '${A(1)}', 812, true),
    ('${id(2)}', '${OBRA}', 'Orçamento interno', 'planilha', '${A(2)}', 40, false),
    ('${id(3)}', '${OBRA}', 'Comprovante antigo', 'outro', '/api/arquivo/documentos/u/x.pdf', null, true),
    ('${id(4)}', '${OBRA}', 'Forjado', 'outro', '/api/arquivo/obra-documentos/${OBRA2}/x/y.pdf', null, true),
    ('${id(5)}', '${OBRA}', 'Escapando', 'outro', '/api/arquivo/obra-documentos/${OBRA}/../${OBRA2}/x/y.pdf', null, true)`)) === null, 'documentos: equipe registra documentos com arquivo')
  ok((await st(`insert into storage.objects (bucket_id, name, metadata, created_at) values
    ('obra-documentos', '${OBRA}/${id(1)}/contrato.pdf', '{"size":831488}', now() - interval '2 hours'),
    ('obra-documentos', '${OBRA}/${id(2)}/contrato.pdf', '{"size":40960}', now() - interval '2 hours'),
    ('obra-documentos', '${OBRA}/${id(9)}/solto.pdf', '{"size":1000}', now() - interval '2 hours'),
    ('obra-documentos', '${OBRA}/${id(1)}/enviando.pdf', '{"size":5}', now()),
    ('obra-documentos', '${OBRA2}/x/y.pdf', '{"size":7}', now() - interval '2 hours')`)) === null, 'documentos: equipe envia arquivos')
  ok((await como('authenticated', cliente, () => erro(db.query(`insert into storage.objects (bucket_id, name) values ('obra-documentos', '${OBRA}/${id(1)}/z.pdf')`)))) === '42501', 'documentos: cliente não envia arquivo')
  const vistos = async quem => (await como('authenticated', quem, () => q(`select name from storage.objects where bucket_id='obra-documentos' order by name`))).map(r => r.name)
  ok((await vistos(cliente)).join() === `${OBRA}/${id(1)}/contrato.pdf`, 'documentos: cliente lê só o arquivo do documento liberado (não o escondido, o solto, outro arquivo da mesma pasta nem de outra obra)')
  ok((await vistos(intruso)).length === 0, 'documentos: e-mail sem acesso não lê nada')
  ok((await vistos(staff)).length === 5, 'documentos: equipe lê tudo')
  ok((await como('authenticated', cliente, () => q(`delete from storage.objects where bucket_id='obra-documentos' returning name`))).length === 0, 'documentos: cliente não apaga arquivo')

  const docs = (await como('authenticated', cliente, () => q(`select painel_obra('${OBRA}') r`)))[0].r.documentos
  const d1 = docs.find(d => d.id === id(1))
  ok(d1?.url === A(1) && d1.tamanho_kb === 812, 'painel: documento com arquivo aparece, com tamanho')
  ok(![2, 3, 4, 5].some(n => docs.some(d => d.id === id(n))), 'painel: escondido, link só da equipe, arquivo de outra obra e caminho com .. ficam fora')
  ok(docs.some(d => d.url?.startsWith('https://')), 'painel: documento com link https continua aparecendo')

  await st(`update obra_entrega set termo_documento_id='${id(1)}' where obra_id='${OBRA}'`)
  ok((await como('authenticated', cliente, () => q(`select painel_entrega('${OBRA}') r`)))[0].r.termo?.url === A(1), 'entrega: termo pode ser arquivo enviado')
  await st(`update obra_entrega set termo_documento_id='${id(3)}' where obra_id='${OBRA}'`)
  ok((await como('authenticated', cliente, () => q(`select painel_entrega('${OBRA}') r`)))[0].r.termo === null, 'entrega: termo com link só da equipe não aparece')

  await st(`update documentos_obras set visivel_cliente=false where id='${id(1)}'`)
  ok((await vistos(cliente)).length === 0, 'documentos: esconder o documento corta o arquivo na hora')
  await st(`update documentos_obras set visivel_cliente=true where id='${id(1)}'`)

  const uso = (await como('authenticated', staff, () => q(`select obra_documentos_uso('${OBRA}') r`)))[0].r
  ok(uso.arquivos === 4 && uso.bytes === 831488 + 40960 + 1000 + 5, 'uso: soma só os arquivos desta obra')
  ok(uso.soltos.join() === `${OBRA}/${id(9)}/solto.pdf` && uso.soltos_bytes === 1000, 'uso: solto é o arquivo sem documento (o envio da última hora não conta)')
  ok((await como('authenticated', cliente, () => erro(db.query(`select obra_documentos_uso('${OBRA}')`)))) === '42501', 'uso: cliente não consulta')

  const lk = async (u, o = OBRA) => (await q(`select painel_link_documento_ok($1, $2) r`, [u, o]))[0].r
  ok(await lk('https://drive.google.com/x') && await lk('http://x') && !(await lk(null)) && !(await lk('')) && !(await lk('javascript:alert(1)')), 'link: https sim; vazio e javascript não')
  ok(await lk(A(1)) && !(await lk(A(1), OBRA2)) && !(await lk(`/api/arquivo/obra-documentos/${OBRA}/./x.pdf`)), 'link: arquivo só vale na própria obra e sem . ou ..')
}

// Painel desligado
await como('authenticated', staff, () => db.query(`update obra_painel set ativo=false where obra_id='${OBRA}'`))
ok((await como('authenticated', cliente, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === '42501', 'painel desligado: cliente não abre')
ok((await como('authenticated', staff, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === null, 'painel desligado: equipe ainda vê (prévia)')
ok((await como('authenticated', staff, () => q(`select painel_minhas_obras() r`)))[0].r.length === 1, 'equipe lista obras com painel configurado')
ok((await como('authenticated', cliente, () => q(`select name from storage.objects where bucket_id='obra-fotos'`))).length === 0, 'painel desligado: cliente não lê fotos')
ok((await como('authenticated', cliente, () => q(`select name from storage.objects where bucket_id='obra-documentos'`))).length === 0, 'painel desligado: cliente não lê documentos')
await como('authenticated', staff, () => db.query(`insert into diarios_obra (obra_id,data,numero) values ('${OBRA}','2026-12-15',22)`))
ok((await q(`select count(*)::int n from obra_avisos where enviado_em is null`))[0].n === 0, 'painel desligado: nada entra na fila de avisos')

ok((await como('authenticated', cliente, () => erro(db.query(`select painel_entrega('${OBRA}')`)))) === '42501', 'painel desligado: cliente não abre a entrega')
ok((await como('authenticated', cliente, () => erro(db.query(`select painel_push_inscrever('https://fcm.googleapis.com/fcm/send/z', $1, $2)`, ['B' + 'A'.repeat(86), 'k'.repeat(22)])))) === '42501', 'painel desligado: cliente não inscreve aparelho')

// Reverter e reaplicar
await db.exec(sqlDown62)
ok((await q(`select count(*)::int n from pg_proc where proname in ('obra_documentos_uso','obra_documento_visivel','painel_link_documento_ok')`))[0].n === 0, 'down 0062: funções removidas')
ok((await como('authenticated', staff, () => erro(db.query(`select painel_entrega('${OBRA}')`)))) === null && (await como('authenticated', staff, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === null, 'down 0062: painel_obra e painel_entrega voltam à versão anterior')
await db.exec(sqlDown60)
ok((await q(`select to_regclass('public.painel_push') r`))[0].r === null && (await q(`select count(*)::int n from information_schema.columns where table_name='obra_avisos' and column_name='push_enviado_em'`))[0].n === 0, 'down 0060: aparelhos e coluna removidos')
await db.exec(sqlDown57)
ok((await q(`select count(*)::int n from information_schema.columns where table_name='obra_acessos' and column_name in ('convidado_por','removido_em','removido_por')`))[0].n === 0, 'down 0057: colunas removidas')
await db.exec(sqlDown56)
ok((await q(`select to_regclass('public.obra_entrega') r`))[0].r === null, 'down 0056: entrega removida')
await db.exec(sqlDown55)
ok((await q(`select to_regclass('public.obra_avisos') r`))[0].r === null, 'down 0055: fila removida')
await db.exec(sqlDown54)
ok((await q(`select count(*)::int n from pg_proc where proname in ('obra_fotos_uso','obra_foto_visivel')`))[0].n === 0, 'down 0054: funções removidas')
await db.exec(sqlDown51)
ok((await q(`select count(*)::int n from information_schema.columns where table_name='documentos_obras' and column_name='visivel_cliente'`))[0].n === 0, 'down 0051: coluna sai de documentos_obras')
await db.exec(sqlDown)
ok((await q(`select to_regclass('public.obra_decisoes') r`))[0].r === null, 'down: tabelas removidas')
ok((await como('authenticated', cliente, () => erro(db.query(`select fechar_aditivo('${OBRA}')`)))) !== '42501', 'down: RPC volta ao original (sem checagem)')
await db.exec(sqlUp)
await db.exec(sqlUp51)
await db.exec(sqlUp54)
await db.exec(sqlUp55)
await db.exec(sqlUp56)
await db.exec(sqlUp57)
await db.exec(sqlUp60)
await db.exec(sqlUp62)
ok((await como('authenticated', staff, () => erro(db.query(`select obra_documentos_uso('${OBRA}')`)))) === null, 'up 0062 de novo depois do down: obra_documentos_uso funciona')
ok((await como('service_role', { role: 'service_role' }, () => erro(db.query(`select painel_push_pendentes()`)))) === null, 'up 0060 de novo depois do down: painel_push_pendentes funciona')
ok((await como('authenticated', staff, () => erro(db.query(`select painel_pessoas('${OBRA}')`)))) === null, 'up 0057 de novo depois do down: painel_pessoas funciona')
ok((await como('authenticated', staff, () => erro(db.query(`select painel_entrega('${OBRA}')`)))) === null, 'up 0056 de novo depois do down: painel_entrega funciona')
ok((await como('authenticated', staff, () => erro(db.query(`select painel_obra('${OBRA}')`)))) === null, 'up 0048 + 0051 + 0054 + 0055 de novo depois do down: painel_obra funciona')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
