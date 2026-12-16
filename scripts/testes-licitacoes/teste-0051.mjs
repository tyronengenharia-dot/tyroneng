// Teste da 0051 (2.069, 2.071 · etapas do Kanban, status derivado, histórico de movimentações e mover
// com conferência de concorrência). A tabela licitacoes é anterior às migrações: o teste roda duas vezes,
// com status em texto com regra de valores e com status em tipo enumerado, porque o tipo real não está
// no repositório. Também confere as regras da tela (licitacaoKanban.ts) e o Painel com descartadas.
// Uso: node teste-0051.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const MIGRACOES = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql']
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const K = await carregarTs(repo)('src/lib/licitacaoKanban.ts')

async function montar(tipoStatus) {
  const db = await criarBanco(repo, MIGRACOES)
  const status = tipoStatus === 'enum'
    ? `create type public.situacao_licitacao as enum ('analise','preparacao','enviada','ganhou','perdeu');`
    : ''
  await db.exec(`${status}
    insert into auth.users values ('${FUNCIONARIO}', 'f@x');
    insert into public.profiles values ('${FUNCIONARIO}', 'funcionario');
    create function public.is_staff() returns boolean language sql stable security definer set search_path = '' as
      $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','gestor','funcionario')) $$;
    grant execute on function public.is_staff() to authenticated;
    create table public.licitacoes (id uuid primary key default gen_random_uuid(), user_id uuid, titulo text not null,
      orgao text, local text, valor_estimado numeric, data_entrega date, data_disputa date, hora_disputa text,
      status ${tipoStatus === 'enum' ? `public.situacao_licitacao not null default 'analise'` : `text not null default 'analise' check (status in ('analise','preparacao','enviada','ganhou','perdeu'))`},
      modalidade text, processo text, lote text, plataforma text, responsavel text, observacoes text,
      created_at timestamptz not null default now());
    alter table public.licitacoes enable row level security;
    grant select, insert, update, delete on public.licitacoes to authenticated;
    create policy equipe_tudo on public.licitacoes for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
    insert into public.licitacoes (id, titulo, status, created_at) values
      ('00000000-0000-0000-0000-0000000000b1', 'Antiga em preparação', 'preparacao', '2026-11-01T12:00:00Z'),
      ('00000000-0000-0000-0000-0000000000b2', 'Antiga ganha', 'ganhou', '2026-10-01T12:00:00Z'),
      ('00000000-0000-0000-0000-0000000000b3', 'Antiga em análise', 'analise', '2026-12-01T12:00:00Z');
    insert into public.licitacao_oportunidades (chave, fontes, dados, atualizada, primeira_observacao, objeto, orgao, busca)
      values ('op-1', '{PNCP}', '{}', now(), now(), 'Pavimentação de ruas', 'PREFEITURA X', to_tsvector('x'));`)
  await db.exec(migracao(repo, '0043_licitacoes_resultado.sql'))
  await db.exec(migracao(repo, '0044_licitacao_vinculo_oportunidade.sql'))
  return db
}

for (const tipo of ['texto', 'enum']) {
  const db = await montar(tipo)
  // Como na produção: 0051 e depois 0052 (conflito com PT409, que o PostgREST não repete; 40001 ele repetia sem parar).
  const subir = async () => { await db.exec(migracao(repo, '0051_licitacao_etapas_kanban.sql')); await db.exec(migracao(repo, '0052_licitacao_mover_conflito.sql')) }
  await subir(); await subir()
  const corpo = (await db.query(`select prosrc from pg_proc where proname = 'licitacao_mover'`)).rows[0].prosrc
  assert.ok(!corpo.includes('40001') && (corpo.match(/'PT409'/g) ?? []).length === 2)
  const linha = id => db.query('select etapa, etapa_desde, status::text status, resultado_em from public.licitacoes where id = $1', [id]).then(r => r.rows[0])
  const [B1, B2, B3] = ['b1', 'b2', 'b3'].map(s => `00000000-0000-0000-0000-0000000000${s}`)
  assert.deepEqual([(await linha(B1)).etapa, (await linha(B2)).etapa, (await linha(B3)).etapa], ['documentacao', 'vencida', 'em_analise'])
  assert.equal(new Date((await linha(B1)).etapa_desde).toISOString(), '2026-11-01T12:00:00.000Z')
  assert.equal(await contar(db, 'select count(*)::int n from public.licitacao_movimentacoes'), 0)
  console.log(`[${tipo}] aplicação repetível; cadastros antigos na etapa da situação, desde a criação, sem histórico inventado`)

  const como = (usuario, sql, p) => comoUsuario(db, usuario, 'authenticated', () => db.query(sql, p))
  const mover = (usuario, id, de, para, motivo = null) => como(usuario, 'select public.licitacao_mover($1, $2, $3, $4) r', [id, de, para, motivo]).then(r => r.rows[0].r)
  const movs = id => db.query('select de, para, motivo, autor from public.licitacao_movimentacoes where licitacao_id = $1 order by id', [id]).then(r => r.rows)

  assert.deepEqual(await mover(FUNCIONARIO, B3, 'em_analise', 'analise_tecnica'), { id: B3, etapa: 'analise_tecnica', mudou: true })
  assert.deepEqual([(await linha(B3)).etapa, (await linha(B3)).status], ['analise_tecnica', 'analise'])
  await mover(FUNCIONARIO, B3, 'analise_tecnica', 'proposta_enviada')
  assert.equal((await linha(B3)).status, 'enviada')
  await mover(ADMIN, B3, 'proposta_enviada', 'vencida')
  assert.deepEqual([(await linha(B3)).status, (await linha(B3)).resultado_em], ['ganhou', hoje])
  await mover(ADMIN, B3, 'vencida', 'em_recurso')   // retorno de etapa
  assert.deepEqual([(await linha(B3)).status, (await linha(B3)).resultado_em], ['enviada', null])
  assert.deepEqual(await movs(B3), [
    { de: 'em_analise', para: 'analise_tecnica', motivo: null, autor: FUNCIONARIO },
    { de: 'analise_tecnica', para: 'proposta_enviada', motivo: null, autor: FUNCIONARIO },
    { de: 'proposta_enviada', para: 'vencida', motivo: null, autor: ADMIN },
    { de: 'vencida', para: 'em_recurso', motivo: null, autor: ADMIN }])
  assert.deepEqual(await mover(ADMIN, B3, 'em_recurso', 'em_recurso'), { id: B3, etapa: 'em_recurso', mudou: false })
  console.log(`[${tipo}] mover: status antigo acompanha a etapa, data do resultado ao vencer e limpa ao voltar; histórico com de, para e autor`)

  // Concorrência: a tela mostrava outra etapa.
  await assert.rejects(mover(FUNCIONARIO, B3, 'em_disputa', 'perdida'), e => e.code === 'PT409' && /"em_recurso"/.test(e.message))
  assert.equal((await linha(B3)).etapa, 'em_recurso'); assert.equal((await movs(B3)).length, 4)
  await assert.rejects(mover(ADMIN, B3, 'em_recurso', 'descartada'), e => e.code === '22023' && /motivo/.test(e.message))
  await assert.rejects(mover(ADMIN, B3, 'em_recurso', 'descartada', '  ab '), e => e.code === '22023')
  await assert.rejects(mover(ADMIN, B3, 'em_recurso', 'qualquer'), e => e.code === '22023')
  await assert.rejects(mover(ADMIN, '00000000-0000-0000-0000-00000000ffff', 'em_analise', 'orcamento'), e => e.code === 'P0002')
  await mover(ADMIN, B3, 'em_recurso', 'descartada', 'Fora da capacidade técnica')
  assert.deepEqual([(await linha(B3)).etapa, (await linha(B3)).status], ['descartada', 'perdeu'])
  assert.equal((await movs(B3)).at(-1).motivo, 'Fora da capacidade técnica')
  await mover(ADMIN, B3, 'descartada', 'em_analise')
  assert.equal((await movs(B3)).at(-1).motivo, null)   // o motivo não vaza para a próxima
  console.log(`[${tipo}] conflito quando outra pessoa já moveu (nada muda), descarte exige motivo e o guarda, etapa e cadastro inválidos recusados`)

  // Telas antigas mudam só o status.
  await como(FUNCIONARIO, `update public.licitacoes set status = 'preparacao' where id = $1`, [B3])
  assert.equal((await linha(B3)).etapa, 'documentacao')
  assert.deepEqual((await movs(B3)).at(-1), { de: 'em_analise', para: 'documentacao', motivo: null, autor: FUNCIONARIO })
  await mover(ADMIN, B3, 'documentacao', 'orcamento')
  await como(ADMIN, `update public.licitacoes set status = 'preparacao', titulo = 'Novo título' where id = $1`, [B3])
  assert.equal((await linha(B3)).etapa, 'orcamento')   // mesma situação: a etapa fina fica
  await como(ADMIN, `update public.licitacoes set status = 'ganhou' where id = $1`, [B3])
  assert.deepEqual([(await linha(B3)).etapa, (await linha(B3)).resultado_em], ['vencida', hoje])
  const n = (await movs(B3)).length
  await como(ADMIN, `update public.licitacoes set observacoes = 'x' where id = $1`, [B3])
  assert.equal((await movs(B3)).length, n)
  console.log(`[${tipo}] status antigo move a etapa (com histórico) só quando muda de situação; outras edições não registram movimentação`)

  const nova = (await como(ADMIN, `insert into public.licitacoes (titulo, status) values ('Manual', 'enviada') returning id`)).rows[0].id
  assert.equal((await linha(nova)).etapa, 'proposta_enviada')
  const outra = (await como(ADMIN, `insert into public.licitacoes (titulo, etapa) values ('Pela etapa', 'aguardando_resultado') returning id`)).rows[0].id
  assert.equal((await linha(outra)).status, 'enviada')
  assert.deepEqual(await movs(outra), [{ de: null, para: 'aguardando_resultado', motivo: null, autor: ADMIN }])
  await assert.rejects(como(ADMIN, `insert into public.licitacoes (titulo, etapa) values ('Errada', 'lixo')`), e => e.code === '23514' && /Etapa inválida: lixo/.test(e.message))
  const levada = (await como(ADMIN, `select public.licitacao_levar_oportunidade('op-1') r`)).rows[0].r
  assert.equal((await linha(levada.id)).etapa, 'em_analise')
  console.log(`[${tipo}] cadastro novo pelo status ou pela etapa, "Levar para Minhas licitações" entra em Em análise; etapa inválida recusada`)

  await assert.rejects(mover(SEM_PERFIL, B1, 'documentacao', 'orcamento'), e => e.code === 'P0002')
  assert.equal((await linha(B1)).etapa, 'documentacao')
  assert.equal((await como(SEM_PERFIL, 'select count(*)::int n from public.licitacao_movimentacoes')).rows[0].n, 0)
  assert.ok((await como(FUNCIONARIO, 'select count(*)::int n from public.licitacao_movimentacoes')).rows[0].n > 0)
  await assert.rejects(como(ADMIN, `insert into public.licitacao_movimentacoes (licitacao_id, para) values ($1, 'nova')`, [B1]), /permission denied/)
  await assert.rejects(como(ADMIN, `delete from public.licitacao_movimentacoes`), /permission denied/)
  await assert.rejects(comoUsuario(db, '', 'anon', () => db.query(`select public.licitacao_mover($1,'a','b')`, [B1])), /permission denied/)
  console.log(`[${tipo}] acesso: equipe move e lê o histórico; sem perfil não vê nem move; histórico não se edita; anônimo recusado`)

  await db.query(`delete from public.licitacoes where id = $1`, [outra])
  assert.equal(await contar(db, 'select count(*)::int n from public.licitacao_movimentacoes where licitacao_id = $1', [outra]), 0)
  const down = () => db.exec(migracao(repo, '0051_licitacao_etapas_kanban.down.sql'))
  await down(); await down()
  assert.equal((await db.query(`select status::text s from public.licitacoes where id = $1`, [B3])).rows[0].s, 'ganhou')
  assert.equal(await contar(db, `select count(*)::int n from information_schema.columns where table_name = 'licitacoes' and column_name like 'etapa%'`), 0)
  await como(ADMIN, `update public.licitacoes set status = 'perdeu' where id = $1`, [B1])   // 0043 segue sozinha
  assert.equal((await db.query('select resultado_em from public.licitacoes where id = $1', [B1])).rows[0].resultado_em, hoje)
  await subir()
  assert.equal((await linha(B1)).etapa, 'perdida')
  console.log(`[${tipo}] apagar a licitação leva o histórico; reversão repetível mantém o status e a 0043; reaplicação`)
  await db.close()
}

// Regras da tela iguais às do banco.
const SQL = {
  analise: ['nova', 'favoritada', 'em_analise', 'aguardando_decisao', 'analise_tecnica', 'analise_financeira'],
  preparacao: ['documentacao', 'orcamento', 'proposta_preparada'],
  enviada: ['proposta_enviada', 'em_disputa', 'em_habilitacao', 'em_recurso', 'aguardando_resultado'],
  ganhou: ['vencida'], perdeu: ['perdida', 'descartada'],
}
assert.equal(K.ETAPAS.length, 17)
for (const [status, etapas] of Object.entries(SQL)) for (const e of etapas) assert.equal(K.statusDaEtapa(e), status, e)
assert.deepEqual(['analise', 'preparacao', 'enviada', 'ganhou', 'perdeu', 'x'].map(K.etapaDoStatus),
  ['em_analise', 'documentacao', 'proposta_enviada', 'vencida', 'perdida', 'em_analise'])
const op = { tipo: 'oportunidade', chave: 'c', etapa: 'nova', titulo: 't' }
const reg = { tipo: 'registro', id: 'i', etapa: 'em_analise', titulo: 't' }
assert.deepEqual(K.acaoDeMover(op, 'favoritada'), { tipo: 'favoritar', chave: 'c' })
assert.deepEqual(K.acaoDeMover({ ...op, etapa: 'favoritada' }, 'nova'), { tipo: 'desfavoritar', chave: 'c' })
assert.deepEqual(K.acaoDeMover(op, 'orcamento'), { tipo: 'levar', chave: 'c', para: 'orcamento' })
assert.deepEqual(K.acaoDeMover(reg, 'descartada'), { tipo: 'mover', id: 'i', de: 'em_analise', para: 'descartada', pedeMotivo: true })
assert.deepEqual(K.acaoDeMover(reg, 'em_analise'), { tipo: 'nada' })
assert.equal(K.mensagemErroMover({ code: 'PT409', message: 'Outra pessoa já moveu esta licitação para "em_disputa".' }),
  'Outra pessoa já moveu esta licitação para "Em disputa". O quadro foi atualizado.')
assert.equal(K.mensagemErroMover({ code: 'PGRST202' }), 'Falta aplicar a migração 0051 no banco para mover entre etapas.')
assert.equal(K.mensagemErroMover({ code: '22023', message: 'Diga o motivo do descarte.' }), 'Diga o motivo do descarte.')
assert.equal(K.diasNaEtapa(new Date(Date.now() - 3.5 * 86_400_000).toISOString()), 3); assert.equal(K.diasNaEtapa(null), null)
assert.equal(K.linkKanban({}), '/admin/licitacao/monitoramento/kanban?todas=1')
assert.equal(K.linkKanban({ abertas: true }), '/admin/licitacao/monitoramento/kanban?abertas=1')
assert.equal(K.rotuloEtapa('analise_tecnica'), 'Análise técnica'); assert.equal(K.rotuloEtapa(null), 'Sem etapa')
console.log('tela: 17 etapas com a mesma situação do banco, ações de mover (favoritar, levar, mover, motivo), mensagens, dias e link')

const P = await carregarTs(repo)('src/lib/licitacaoPainel.ts')
const base = { titulo: 't', orgao: null, data_entrega: null, data_disputa: null, hora_disputa: null, responsavel: null }
const r = P.resumirLicitacoes([
  { ...base, id: '1', status: 'ganhou', etapa: 'vencida', valor_estimado: 10, valor_contratado: 9 },
  { ...base, id: '2', status: 'perdeu', etapa: 'perdida', valor_estimado: 10, valor_proposta: 8 },
  { ...base, id: '3', status: 'perdeu', etapa: 'descartada', valor_estimado: 10 },
  { ...base, id: '4', status: 'perdeu', valor_estimado: 10 },   // antes da 0051, sem etapa
], [], hoje)
assert.deepEqual([r.perdidas, r.descartadas, r.propostas, r.taxaExito], [2, 1, 3, 1 / 3])
console.log('Painel: descartada não conta como perdida, proposta nem na taxa de êxito; sem etapa continua como antes')
console.log('OK — todos os testes passaram')
