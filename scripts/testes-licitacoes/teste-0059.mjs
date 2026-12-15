// Teste da 0059 (2.072 · prazos internos como tarefas marcadas e custos de participação) e das regras da tela.
// Uso: node teste-0059.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const GESTOR = '00000000-0000-0000-0000-000000000005'
const L1 = '00000000-0000-0000-0000-0000000000b1', L2 = '00000000-0000-0000-0000-0000000000b2'

const db = await criarBanco(repo, MIGRACOES_BASE)
await db.exec(`
  alter table auth.users add column raw_user_meta_data jsonb;
  insert into auth.users values ('${FUNCIONARIO}', 'ana@tyron.com', '{}'), ('${GESTOR}', 'gil@tyron.com', '{}');
  insert into public.profiles values ('${FUNCIONARIO}', 'funcionario'), ('${GESTOR}', 'gestor');
  create function public.is_staff() returns boolean language sql stable security definer set search_path = '' as
    $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','gestor','funcionario')) $$;
  grant execute on function public.is_staff() to authenticated;
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), titulo text not null,
    status text not null default 'analise', created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy equipe_tudo on public.licitacoes for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
  insert into public.licitacoes (id, titulo) values ('${L1}', 'Drenagem'), ('${L2}', 'Escola');`)
await db.exec(migracao(repo, '0054_licitacao_tarefas.sql'))
// Tarefa criada antes da 0059 continua igual depois dela.
await comoUsuario(db, ADMIN, 'authenticated', () => db.query(`insert into public.licitacao_tarefas (licitacao_id, titulo) values ($1, 'antiga')`, [L1]))
const subir = () => db.exec(migracao(repo, '0059_licitacao_prazos_custos.sql'))
await subir(); await subir()
const como = (sub, sql, params) => comoUsuario(db, sub, sub ? 'authenticated' : 'anon', () => db.query(sql, params))
const um = (sub, sql, params) => como(sub, sql, params).then(r => r.rows[0])

// Prazos internos: marca opcional, uma de cada por licitação, fixa depois de criada; o resto das tarefas igual.
assert.equal((await um(ADMIN, `select marco from public.licitacao_tarefas where titulo = 'antiga'`)).marco, null)
const p1 = await um(FUNCIONARIO, `insert into public.licitacao_tarefas (licitacao_id, titulo, marco, vence_em) values ($1, 'Decidir se participa', 'decisao', '2026-12-20') returning *`, [L1])
assert.equal(p1.marco, 'decisao')
await assert.rejects(como(FUNCIONARIO, `insert into public.licitacao_tarefas (licitacao_id, titulo, marco) values ($1, 'de novo', 'decisao')`, [L1]), e => e.code === '23505' && /marco/.test(e.message))
await um(FUNCIONARIO, `insert into public.licitacao_tarefas (licitacao_id, titulo, marco) values ($1, 'outra licitação', 'decisao') returning id`, [L2])
await um(FUNCIONARIO, `insert into public.licitacao_tarefas (licitacao_id, titulo) values ($1, 'comum 2') returning id`, [L1])
await assert.rejects(como(FUNCIONARIO, `insert into public.licitacao_tarefas (licitacao_id, titulo, marco) values ($1, 'x', 'almoço')`, [L1]), e => e.code === '23514')
const p1b = await um(ADMIN, `update public.licitacao_tarefas set marco = 'revisao', titulo = 'Decidir até sexta', concluida_em = now() where id = $1 returning *`, [p1.id])
assert.deepEqual([p1b.marco, p1b.titulo, p1b.concluida_por], ['decisao', 'Decidir até sexta', ADMIN])
const comum = await um(ADMIN, `update public.licitacao_tarefas set marco = 'orcamento' where titulo = 'antiga' returning marco`)
assert.equal(comum.marco, null)
// Apagar o prazo libera a marca para criar de novo.
assert.equal((await como(FUNCIONARIO, `delete from public.licitacao_tarefas where id = $1 returning id`, [p1.id])).rows.length, 1)
await um(FUNCIONARIO, `insert into public.licitacao_tarefas (licitacao_id, titulo, marco) values ($1, 'Decidir', 'decisao') returning id`, [L1])
console.log('prazos internos: marca opcional e válida, uma de cada por licitação (outra licitação pode), fixa ao editar e concluir, tarefa antiga sem marca, apagar libera')

// Custos.
const lancar = (sub, campos) => {
  const c = { licitacao_id: L1, categoria: 'documentos', descricao: 'Certidões', valor: 120.5, ...campos }
  const nomes = Object.keys(c)
  return um(sub, `insert into public.licitacao_custos (${nomes.join(', ')}) values (${nomes.map((_, i) => `$${i + 1}`).join(', ')}) returning *`, Object.values(c))
}
const hoje = (await db.query(`select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD') d`)).rows[0].d
const c1 = await lancar(FUNCIONARIO, { descricao: '  Certidões federais  ', editado_em: '2020-01-01' })
assert.deepEqual([c1.descricao, Number(c1.valor), c1.data, c1.criado_por, c1.editado_em, c1.devolvida_em], ['Certidões federais', 120.5, hoje, FUNCIONARIO, null, null])
await assert.rejects(lancar(FUNCIONARIO, { valor: 0 }), /check constraint/)
await assert.rejects(lancar(FUNCIONARIO, { valor: -5 }), /check constraint/)
await assert.rejects(lancar(FUNCIONARIO, { descricao: '  ' }), /check constraint/)
await assert.rejects(lancar(FUNCIONARIO, { categoria: 'almoço' }), /check constraint/)
await assert.rejects(lancar(FUNCIONARIO, { devolvida_em: hoje }), /licitacao_custos_devolucao/)            // só garantia
await assert.rejects(lancar(FUNCIONARIO, { categoria: 'garantia', data: '2026-12-10', devolvida_em: '2026-12-09' }), /licitacao_custos_devolucao/)
await assert.rejects(lancar(FUNCIONARIO, { criado_por: ADMIN }), /row-level security/)
await assert.rejects(lancar(SEM_PERFIL, {}), /row-level security/)
await assert.rejects(lancar(null, {}), /permission denied/)
assert.equal(Number((await lancar(FUNCIONARIO, { valor: '1234.567' })).valor), 1234.57)            // centavos
assert.equal(await comoUsuario(db, SEM_PERFIL, 'authenticated', () => contar(db, 'select count(*)::int n from public.licitacao_custos')), 0)
assert.equal(await comoUsuario(db, GESTOR, 'authenticated', () => contar(db, 'select count(*)::int n from public.licitacao_custos')), 2)
console.log('custos: equipe lança e vê, lançador sempre quem está logado, descrição aparada, valor positivo em centavos, data de hoje em Brasília, devolução só de garantia e depois do lançamento; fora da equipe nada')

const g = await lancar(GESTOR, { categoria: 'garantia', descricao: 'Caução 1%', valor: 15000, data: '2026-12-01' })
// Alterar: só quem lançou ou admin; licitação, lançador e criação fixos; editado_em só quando muda algo.
assert.equal((await como(FUNCIONARIO, `update public.licitacao_custos set valor = 1 where id = $1 returning id`, [g.id])).rows.length, 0)
const g2 = await um(GESTOR, `update public.licitacao_custos set devolvida_em = '2026-12-14', licitacao_id = $2, criado_por = $3 where id = $1 returning *`, [g.id, L2, ADMIN])
assert.deepEqual([g2.devolvida_em, g2.licitacao_id, g2.criado_por], ['2026-12-14', L1, GESTOR]); assert.ok(g2.editado_em)
const g3 = await um(ADMIN, `update public.licitacao_custos set descricao = descricao where id = $1 returning *`, [g.id])
assert.equal(new Date(g3.editado_em).getTime(), new Date(g2.editado_em).getTime())
await assert.rejects(como(GESTOR, `update public.licitacao_custos set categoria = 'viagem' where id = $1`, [g.id]), /licitacao_custos_devolucao/)
const c1b = await um(ADMIN, `update public.licitacao_custos set valor = 130 where id = $1 returning *`, [c1.id])
assert.equal(Number(c1b.valor), 130)
console.log('alterar: quem lançou ou admin; licitação e lançador fixos; marca de edição só quando algo muda; garantia devolvida não vira outra categoria')

assert.equal((await como(GESTOR, `delete from public.licitacao_custos where id = $1 returning id`, [c1.id])).rows.length, 0)
assert.equal((await como(FUNCIONARIO, `delete from public.licitacao_custos where id = $1 returning id`, [c1.id])).rows.length, 1)
assert.equal((await como(ADMIN, `delete from public.licitacao_custos where id = $1 returning id`, [g.id])).rows.length, 1)
await lancar(FUNCIONARIO, { licitacao_id: L2, descricao: 'Viagem', categoria: 'viagem' })
await db.exec(`delete from public.licitacoes where id = '${L2}'`)
assert.equal(await contar(db, `select count(*)::int n from public.licitacao_custos where licitacao_id = '${L2}'`), 0)
console.log('apagar: quem lançou ou admin; custos somem com a licitação')

// Desfazer e refazer: custos e marcas saem, tarefas ficam.
const tarefasAntes = await contar(db, 'select count(*)::int n from public.licitacao_tarefas')
await db.exec(migracao(repo, '0059_licitacao_prazos_custos.down.sql'))
assert.equal(await contar(db, `select count(*)::int n from information_schema.tables where table_name = 'licitacao_custos'`), 0)
assert.equal(await contar(db, `select count(*)::int n from information_schema.columns where table_name = 'licitacao_tarefas' and column_name = 'marco'`), 0)
assert.equal(await contar(db, 'select count(*)::int n from public.licitacao_tarefas'), tarefasAntes)
const depois = await um(ADMIN, `update public.licitacao_tarefas set concluida_em = now() where titulo = 'antiga' returning concluida_por`)
assert.equal(depois.concluida_por, ADMIN)                                         // função da 0054 de volta
await subir()
console.log('down e up: custos e marcas saem, tarefas ficam e a regra de conclusão continua')

// Regras da tela.
const carregar = carregarTs(repo)
const T = await carregar('src/lib/licitacaoTarefas.ts')
const C = await carregar('src/lib/licitacaoCustos.ts')
assert.equal(T.voltarDiasUteis('2026-12-21', 3), '2026-12-16')                     // segunda → quarta anterior
assert.equal(T.voltarDiasUteis('2026-12-21', 1), '2026-12-18')                     // segunda → sexta
assert.equal(T.voltarDiasUteis('2026-12-19', 1), '2026-12-18')                     // sábado → sexta
assert.equal(T.voltarDiasUteis('2027-01-04', 7), '2026-12-24')                     // atravessa o ano
const s = T.sugerirPrazos({ data_entrega: '2026-12-28T00:00:00', data_disputa: '2026-12-30' }, '2026-12-17', ['orcamento', null])
assert.deepEqual(s.map(p => [p.marco, p.venceEm, p.ajustadoParaHoje]), [
  ['esclarecimento', '2026-12-25', false],   // 30/12 (quarta) − 3 úteis = 25/12 (sexta; feriado não entra: a tela avisa)
  ['decisao', '2026-12-17', false],          // 28/12 (segunda) − 7 úteis = 17/12, que é hoje: não ajusta
  ['documentacao', '2026-12-23', false],
  ['revisao', '2026-12-25', false],
])
assert.equal(T.sugerirPrazos({ data_entrega: '2026-12-18', data_disputa: null }, '2026-12-17')[1].ajustadoParaHoje, true)
assert.equal(T.sugerirPrazos({ data_entrega: '2026-12-18', data_disputa: null }, '2026-12-17')[1].venceEm, '2026-12-17')
assert.deepEqual(T.sugerirPrazos({ data_entrega: '2026-12-18', data_disputa: null }, '2026-12-17')[0], { marco: 'esclarecimento', titulo: 'Pedir esclarecimento ou impugnar o edital',
  venceEm: '2026-12-17', ajustadoParaHoje: true, explica: 'Até 3 dias úteis antes da abertura (Lei 14.133, art. 164). Confira o prazo do edital.' })   // abertura = entrega; 15/12 já passou
assert.deepEqual(T.sugerirPrazos({ data_entrega: null, data_disputa: null }, '2026-12-17').map(p => p.venceEm), [null, null, null, null, null])
assert.equal(T.sugerirPrazos({ data_entrega: null, data_disputa: null }, '2026-12-17', T.MARCOS.map(m => m.id)).length, 0)
assert.equal(T.mensagemErroTarefas({ code: '23505', message: 'duplicate key value violates unique constraint "licitacao_tarefas_marco_unico"' }), 'Esse prazo interno já existe nesta licitação.')
console.log('prazos sugeridos: dias úteis sem fim de semana, esclarecimento pela abertura, demais pela entrega, passado vira hoje, sem data fica sem prazo, criados não voltam')

const r = C.resumoCustos([
  { categoria: 'documentos', valor: '120.50', devolvida_em: null }, { categoria: 'documentos', valor: 30, devolvida_em: null },
  { categoria: 'viagem', valor: 200.1, devolvida_em: null }, { categoria: 'garantia', valor: 15000, devolvida_em: null },
  { categoria: 'garantia', valor: 5000, devolvida_em: '2026-12-10' },
])
assert.deepEqual([r.gasto, r.garantias, r.aDevolver], [350.6, 20000, 15000])
assert.deepEqual(r.porCategoria.map(c => [c.id, c.valor]), [['documentos', 150.5], ['viagem', 200.1]])
const p = C.custosDoPeriodo([
  { categoria: 'documentos', valor: 10, data: '2026-12-15', devolvida_em: null }, { categoria: 'viagem', valor: 20, data: '2025-12-16', devolvida_em: null },
  { categoria: 'viagem', valor: 40, data: '2025-12-15', devolvida_em: null }, { categoria: 'garantia', valor: 99, data: '2024-01-01', devolvida_em: null },
], '2026-12-15')
assert.deepEqual([p.gasto, p.aDevolver, p.desde], [30, 99, '2025-12-15'])
assert.deepEqual(['1.234,56', '1234.56', 'R$ 1.234', '150', '0,5', '12.345.678,9', ''].map(C.lerValor), [1234.56, 1234.56, 1234, 150, 0.5, 12345678.9, null])
assert.deepEqual(['0', '-3', 'abc', '1,234', '1.2.3', '1,999'].map(C.lerValor), [null, null, null, null, null, null])
const ok = C.validarCusto({ categoria: 'viagem', descricao: ' Visita técnica ', valor: '350,00', data: '2026-12-15' }, '2026-12-15')
assert.deepEqual(ok, { ok: true, custo: { categoria: 'viagem', descricao: 'Visita técnica', valor: 350, data: '2026-12-15' } })
assert.deepEqual([
  C.validarCusto({ categoria: '', descricao: 'x', valor: '1', data: '2026-12-15' }, '2026-12-15').erro,
  C.validarCusto({ categoria: 'viagem', descricao: ' ', valor: '1', data: '2026-12-15' }, '2026-12-15').erro,
  C.validarCusto({ categoria: 'viagem', descricao: 'x', valor: '0', data: '2026-12-15' }, '2026-12-15').erro,
  C.validarCusto({ categoria: 'viagem', descricao: 'x', valor: '1', data: '2026-12-16' }, '2026-12-15').erro,
], ['Escolha a categoria.', 'Descreva o custo.', 'Informe um valor maior que zero, como 150,00.', 'A data do custo não pode ser no futuro.'])
assert.match(C.mensagemErroCustos({ code: 'PGRST205', message: 'Could not find the table' }), /migração 0059/)
assert.match(C.mensagemErroCustos({ code: '23514', message: 'violates check constraint "licitacao_custos_devolucao"' }), /garantia/)
assert.equal(C.reais(1234.5), 'R$\u00a01.234,50')
console.log('custos na tela: gasto sem garantias, a devolver, por categoria, período de 12 meses, leitura de valores em reais, validação e mensagens')
console.log('OK — todos os testes passaram')
