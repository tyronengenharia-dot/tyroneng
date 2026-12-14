// Teste da 0047 (documentos guardados sob pedido e espaço usado). O schema storage do Supabase é
// simulado com as colunas usadas (buckets; objects com bucket_id, name e metadata.size).
// Uso: node teste-0047.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const GESTOR = '00000000-0000-0000-0000-000000000003'
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql'])
await db.exec(`
  insert into auth.users values ('${GESTOR}', 'g@x'), ('${FUNCIONARIO}', 'f@x');
  insert into public.profiles values ('${GESTOR}', 'gestor'), ('${FUNCIONARIO}', 'funcionario');
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), titulo text not null, status text not null default 'analise',
    data_entrega date, data_disputa date, hora_disputa text, orgao text, local text, valor_estimado numeric, modalidade text, processo text,
    plataforma text, observacoes text, created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy equipe on public.licitacoes for all to authenticated using (true) with check (true);
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text not null,
    owner uuid, metadata jsonb, unique (bucket_id, name));
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated, anon, service_role;
  grant select, insert, update, delete on storage.objects to authenticated;
  grant all on storage.objects, storage.buckets to service_role;
  insert into storage.buckets values ('acervo', 'acervo', true, null), ('comprovantes', 'comprovantes', true, null);
  insert into storage.objects (bucket_id, name, metadata) values ('acervo', 'a/1.pdf', '{"size": 200000}'), ('acervo', 'a/2.pdf', '{"size": 100000}'),
    ('comprovantes', 'c/1.jpg', '{"size": 100000}'), ('comprovantes', 'c/sem-tamanho', null);
  insert into public.licitacao_oportunidades (chave, fontes, dados, atualizada, primeira_observacao, objeto, orgao, encerramento_em, busca) values
    ('33787094000140-1-000627/2026', '{PNCP}', '{}', now(), now(), 'Storage All Flash', 'IBGE', '2026-12-21T13:00:00Z', to_tsvector('x')),
    ('12345678000199-1-000001/2025', '{PNCP}', '{}', now(), now(), 'Reforma antiga', 'PREFEITURA', '2025-03-01T13:00:00Z', to_tsvector('x'));`)
await db.exec(migracao(repo, '0043_licitacoes_resultado.sql'))
await db.exec(migracao(repo, '0044_licitacao_vinculo_oportunidade.sql'))
const subir = () => db.exec(migracao(repo, '0047_licitacao_documentos_guardados.sql'))
await subir(); await subir()

assert.deepEqual((await db.query(`select id, public, file_size_limit from storage.buckets where id = 'licitacoes'`)).rows, [{ id: 'licitacoes', public: false, file_size_limit: 52428800 }])
await db.exec(`update storage.buckets set public = true where id = 'licitacoes'`); await subir()
assert.equal((await db.query(`select public from storage.buckets where id = 'licitacoes'`)).rows[0].public, false)
assert.equal(await contar(db, 'select limite_bytes n from public.licitacao_armazenamento'), 1073741824)
console.log('bucket privado com até 50 MB por arquivo, mesmo se alguém o tornou público; limite padrão 1 GB; repetível')

const como = (u, sql, p) => comoUsuario(db, u, 'authenticated', () => db.query(sql, p))
const doc = (seq, sha, extra = '') => `insert into public.licitacao_documentos_guardados (chave, identificador, sequencial, titulo, tipo, nome_arquivo,
  tipo_conteudo, bytes, sha256, caminho, publicado_em${extra ? ', retirado_em' : ''}) values ('33787094000140-1-000627/2026', '33787094000140-1-000627/2026', ${seq},
  'Edital ${seq}.pdf', 'Edital', 'Edital ${seq}.pdf', 'application/pdf', ${seq * 1000000}, '${sha.repeat(64)}',
  'pncp/33787094000140-2026-627/${seq}-${sha.repeat(12)}.pdf', '2026-12-07T04:01:14-03:00'${extra ? `, '${extra}'` : ''})`
await como(GESTOR, `insert into public.licitacao_guardas (chave) values ('33787094000140-1-000627/2026')`)
await como(GESTOR, doc(1, 'a', '2026-12-07T04:01:14-03:00'))
await como(GESTOR, doc(2, 'b'))
await como(ADMIN, `insert into storage.objects (bucket_id, name, metadata) values
  ('licitacoes', 'pncp/33787094000140-2026-627/1-aaaaaaaaaaaa.pdf', '{"size": 1000000}'),
  ('licitacoes', 'pncp/33787094000140-2026-627/2-bbbbbbbbbbbb.pdf', '{"size": 2000000}')`)
assert.deepEqual((await como(GESTOR, `select pedida_por, verificada_em from public.licitacao_guardas`)).rows, [{ pedida_por: GESTOR, verificada_em: null }])
const uso = async u => (await (u ? como(u, 'select public.licitacao_uso_armazenamento() r') : db.query('select public.licitacao_uso_armazenamento() r'))).rows[0].r
assert.deepEqual(await uso(GESTOR), { limite: 1073741824, orfaos: { bytes: 0, arquivos: 0, caminhos: [] }, buckets: [
  { bucket: 'licitacoes', bytes: 3000000, arquivos: 2 }, { bucket: 'acervo', bytes: 300000, arquivos: 2 }, { bucket: 'comprovantes', bytes: 100000, arquivos: 2 }] })
await como(GESTOR, `insert into storage.objects (bucket_id, name, metadata) values ('licitacoes', 'pncp/x/perdido.pdf', '{"size": 500}')`)
assert.deepEqual((await uso(ADMIN)).orfaos, { bytes: 500, arquivos: 1, caminhos: ['pncp/x/perdido.pdf'] })
console.log('espaço: todos os buckets do projeto, maior primeiro, arquivo sem tamanho conta zero; órfãos da Central listados para limpar')

await db.exec('set role service_role')
assert.equal((await db.query('select public.licitacao_uso_armazenamento() r')).rows[0].r.buckets.length, 3)
assert.equal(await contar(db, 'select count(*)::int n from public.licitacao_guardas'), 1)
await db.exec('reset role')
for (const u of [SEM_PERFIL, FUNCIONARIO]) {
  await assert.rejects(() => uso(u), e => e.code === '42501')
  assert.equal((await como(u, 'select count(*)::int n from public.licitacao_documentos_guardados')).rows[0].n, 0)
  assert.equal((await como(u, 'select count(*)::int n from public.licitacao_guardados_resumo')).rows[0].n, 0)
  assert.equal((await como(u, `select count(*)::int n from storage.objects where bucket_id = 'licitacoes'`)).rows[0].n, 0)
  await assert.rejects(() => como(u, `insert into public.licitacao_guardas (chave) values ('x')`), /row-level security/)
  await assert.rejects(() => como(u, `insert into storage.objects (bucket_id, name) values ('licitacoes', 'pncp/invasor.pdf')`), /row-level security/)
}
await assert.rejects(() => comoUsuario(db, '', 'anon', () => db.query('select public.licitacao_uso_armazenamento()')), /permission denied/)
await assert.rejects(() => comoUsuario(db, '', 'anon', () => db.query('select * from public.licitacao_guardados_resumo')), /permission denied/)
console.log('acesso: gestão e coleta (serviço) leem e gravam; funcionário, sem perfil e anônimo não veem nem gravam arquivo no bucket')

assert.equal((await como(GESTOR, 'update public.licitacao_armazenamento set limite_bytes = 107374182400 returning id')).rows.length, 0)
assert.equal((await como(ADMIN, 'update public.licitacao_armazenamento set limite_bytes = 107374182400 returning alterado_por')).rows[0].alterado_por, ADMIN)
await assert.rejects(() => como(ADMIN, 'update public.licitacao_armazenamento set limite_bytes = 1000'), /check constraint/)
await assert.rejects(() => como(ADMIN, 'insert into public.licitacao_armazenamento (id) values (2)'), /permission denied|check constraint/)
console.log('limite: só o admin muda (gestor não altera nada), mínimo de 100 MB, uma linha só')

await assert.rejects(() => como(GESTOR, doc(2, 'b')), /duplicate key/)
await assert.rejects(() => como(GESTOR, doc(3, 'c').replace("'pncp/", "'../")), /check constraint/)
await assert.rejects(() => como(GESTOR, doc(3, 'z')), /check constraint/)   // sha256 inválido
await assert.rejects(() => como(GESTOR, doc(3, 'c').replace("'33787094000140-1-000627/2026', 3", "'TCE-RJ:abc', 3")), /check constraint/)
await como(GESTOR, doc(2, 'c'))   // mesmo documento com conteúdo novo: outra versão
console.log('registro: mesma versão não repete; nova versão do mesmo documento entra; caminho, SHA-256 e identificador do PNCP validados')

await como(ADMIN, `insert into public.licitacoes (titulo, status, oportunidade_chave) values ('IBGE', 'perdeu', '33787094000140-1-000627/2026')`)
await db.exec(`insert into public.licitacao_documentos_guardados (chave, identificador, sequencial, titulo, nome_arquivo, tipo_conteudo, bytes, sha256, caminho)
  values ('12345678000199-1-000001/2025', '12345678000199-1-000001/2025', 1, 'TR.zip', 'TR.zip', 'application/zip', 5000000, '${'d'.repeat(64)}',
  'pncp/12345678000199-2025-1/1-dddddddddddd.zip')`)
const resumo = (await como(GESTOR, 'select chave, objeto, guardando, status, arquivos, bytes, substituidos, bytes_substituidos from public.licitacao_guardados_resumo order by chave')).rows
assert.deepEqual(resumo, [
  { chave: '12345678000199-1-000001/2025', objeto: 'Reforma antiga', guardando: false, status: null, arquivos: 1, bytes: 5000000, substituidos: 0, bytes_substituidos: 0 },
  { chave: '33787094000140-1-000627/2026', objeto: 'Storage All Flash', guardando: true, status: 'perdeu', arquivos: 3, bytes: 5000000, substituidos: 1, bytes_substituidos: 1000000 }])
console.log('resumo por licitação: arquivos, espaço, versões substituídas, situação em Minhas licitações e se ainda está guardando')

await db.exec(migracao(repo, '0047_licitacao_documentos_guardados.down.sql'))
assert.equal(await contar(db, `select count(*)::int n from pg_tables where tablename like 'licitacao_%guard%' or tablename = 'licitacao_armazenamento'`), 0)
assert.equal(await contar(db, `select count(*)::int n from storage.objects where bucket_id = 'licitacoes'`), 3)   // arquivos ficam
await subir()
assert.equal(await contar(db, 'select count(*)::int n from public.licitacao_documentos_guardados'), 0)
console.log('reversão sem apagar arquivos do bucket e reaplicação')
console.log('OK — todos os testes passaram')
