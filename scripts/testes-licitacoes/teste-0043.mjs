// Teste da 0043 (2.018–2.019 · valores do resultado em Minhas licitações).
// A tabela licitacoes é anterior às migrações; o teste cria uma versão mínima com as colunas usadas
// pelo código e a mesma regra de acesso (cada usuário lê e altera as suas).
// Uso: node teste-0043.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { ADMIN, SEM_PERFIL, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [])
await db.exec(`
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), user_id uuid, titulo text not null,
    status text not null default 'analise', valor_estimado numeric, created_at timestamptz default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy proprias on public.licitacoes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
  insert into public.licitacoes (id, user_id, titulo, status, valor_estimado) values
    ('00000000-0000-0000-0000-0000000000a1', '${ADMIN}', 'Antiga ganha', 'ganhou', 500000),
    ('00000000-0000-0000-0000-0000000000a2', '${ADMIN}', 'Em análise', 'analise', 100000);`)
const subir = () => db.exec(migracao(repo, '0043_licitacoes_resultado.sql'))
await subir()
await subir()   // pode ser rodada de novo
const colunas = (await db.query(`select column_name, data_type from information_schema.columns where table_name = 'licitacoes' and column_name in ('valor_proposta','valor_contratado','resultado_em') order by 1`)).rows
assert.deepEqual(colunas.map(c => [c.column_name, c.data_type]), [['resultado_em', 'date'], ['valor_contratado', 'numeric'], ['valor_proposta', 'numeric']])
const linha = async id => (await db.query('select * from public.licitacoes where id = $1', [id])).rows[0]
assert.equal((await linha('00000000-0000-0000-0000-0000000000a1')).resultado_em, null)   // antigas sem data
console.log('migração: três colunas, repetível, licitações antigas intactas')

const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const como = (sql, params, usuario = ADMIN) => comoUsuario(db, usuario, 'authenticated', () => db.query(sql, params))
const A2 = '00000000-0000-0000-0000-0000000000a2'
await como(`update public.licitacoes set valor_proposta = 95000.25, status = 'enviada' where id = $1`, [A2])
assert.deepEqual([Number((await linha(A2)).valor_proposta), (await linha(A2)).resultado_em], [95000.25, null])
await como(`update public.licitacoes set status = 'ganhou' where id = $1`, [A2])
assert.equal((await linha(A2)).resultado_em, hoje)
await como(`update public.licitacoes set resultado_em = '2026-12-01', valor_contratado = 94000 where id = $1`, [A2])
assert.deepEqual([(await linha(A2)).resultado_em, Number((await linha(A2)).valor_contratado)], ['2026-12-01', 94000])
await como(`update public.licitacoes set resultado_em = null where id = $1`, [A2])
assert.equal((await linha(A2)).resultado_em, hoje)   // decidida nunca fica sem data
await como(`update public.licitacoes set status = 'preparacao', resultado_em = '2026-12-01' where id = $1`, [A2])
assert.equal((await linha(A2)).resultado_em, null)   // voltou para andamento
assert.equal(Number((await linha(A2)).valor_contratado), 94000)   // o valor fica, o Painel só conta o das ganhas
const nova = (await como(`insert into public.licitacoes (user_id, titulo, status) values ($1, 'Lançada já perdida', 'perdeu') returning resultado_em`, [ADMIN])).rows[0]
assert.equal(nova.resultado_em, hoje)
await assert.rejects(como(`update public.licitacoes set valor_proposta = -1 where id = $1`, [A2]), /check constraint/)
await assert.rejects(como(`update public.licitacoes set valor_contratado = -1 where id = $1`, [A2]), /check constraint/)
assert.equal((await como(`update public.licitacoes set valor_proposta = 1 where id = $1 returning id`, [A2], SEM_PERFIL)).rows.length, 0)
await assert.rejects(como(`select public.licitacoes_data_resultado()`), /permission denied|trigger functions can only be called as triggers/)
console.log('data do resultado: preenchida ao ganhar ou perder, corrigível, nunca vazia quando decidida, limpa ao voltar; valores negativos recusados; cada usuário só altera as suas')

await db.exec(migracao(repo, '0043_licitacoes_resultado.down.sql'))
assert.equal((await db.query(`select count(*)::int n from information_schema.columns where table_name = 'licitacoes' and column_name in ('valor_proposta','valor_contratado','resultado_em')`)).rows[0].n, 0)
await db.exec(migracao(repo, '0043_licitacoes_resultado.down.sql'))   // reversão repetível
await subir()
console.log('reversão e reaplicação limpas')
console.log('OK — todos os testes passaram')
