// Teste da 0044 (2.068 · levar uma oportunidade para Minhas licitações uma única vez).
// A tabela licitacoes é anterior às migrações; o teste cria uma versão com as colunas que o código
// usa e a regra de acesso de produção (0027: toda a equipe logada), e repete com as datas em texto,
// porque os tipos reais não estão no repositório.
// Uso: node teste-0044.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const MIGRACOES = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql']
const GESTOR = '00000000-0000-0000-0000-000000000003'
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const db = await criarBanco(repo, MIGRACOES)
await db.exec(`
  insert into auth.users values ('${GESTOR}', 'g@x'), ('${FUNCIONARIO}', 'f@x');
  insert into public.profiles values ('${GESTOR}', 'gestor'), ('${FUNCIONARIO}', 'funcionario');
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), user_id uuid, titulo text not null,
    orgao text, local text, valor_estimado numeric, data_entrega date, data_disputa date, hora_disputa text,
    status text not null default 'analise', modalidade text, processo text, lote text, plataforma text,
    responsavel text, observacoes text, created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy equipe_tudo on public.licitacoes for all to authenticated
    using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','gestor','funcionario')))
    with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin','gestor','funcionario')));
  insert into public.licitacoes (titulo, status) values ('Cadastro manual antigo', 'preparacao');`)
const oportunidade = (chave, extra = {}) => {
  const o = { objeto: 'Reforma da escola municipal', orgao: 'PREFEITURA DE NITEROI', municipio_unidade: 'Niterói', localidade: 'NITEROI',
    modalidade: 'PREGÃO - ELETRÔNICO', valor_estimado: 1234567.89, encerramento_em: '2026-12-20T13:30:00Z', processo: '12/2026',
    numero_compra: '90001/2026', plataforma: 'https://cnetmobile.estaleiro.serpro.gov.br', link: 'https://pncp.gov.br/app/editais/x', ...extra }
  return db.query(`insert into public.licitacao_oportunidades (chave, fontes, dados, atualizada, primeira_observacao, objeto, orgao,
      municipio_unidade, localidade, modalidade, valor_estimado, encerramento_em, processo, numero_compra, plataforma, link, busca)
    values ($1, '{PNCP,Compras.gov.br}', $2, now(), now(), $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, to_tsvector('x'))`,
    [chave, { modalidade: 'Pregão - Eletrônico' }, o.objeto, o.orgao, o.municipio_unidade, o.localidade, o.modalidade, o.valor_estimado,
      o.encerramento_em, o.processo, o.numero_compra, o.plataforma, o.link])
}
await oportunidade('12345678000199-1-000001/2026')
await oportunidade('sem-dados', { objeto: null, orgao: null, municipio_unidade: null, localidade: null, valor_estimado: null,
  encerramento_em: null, processo: null, numero_compra: null, plataforma: null, link: null })

await db.exec(migracao(repo, '0043_licitacoes_resultado.sql'))
const subir = () => db.exec(migracao(repo, '0044_licitacao_vinculo_oportunidade.sql'))
await subir(); await subir()   // repetível
const levar = async (usuario, chave) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select public.licitacao_levar_oportunidade($1) r', [chave]))).rows[0].r
const linha = id => db.query('select * from public.licitacoes where id = $1', [id]).then(r => r.rows[0])

const C1 = '12345678000199-1-000001/2026'
const primeira = await levar(GESTOR, C1)
assert.equal(primeira.criada, true)
const l = await linha(primeira.id)
assert.deepEqual(
  [l.titulo, l.orgao, l.local, Number(l.valor_estimado), l.data_entrega, l.data_disputa, l.hora_disputa, l.status, l.modalidade, l.processo, l.lote, l.plataforma, l.responsavel, l.user_id, l.oportunidade_chave, l.resultado_em],
  ['Reforma da escola municipal', 'PREFEITURA DE NITEROI', 'Niterói', 1234567.89, '2026-12-20', '2026-12-20', '10:30', 'analise', 'Pregão - Eletrônico',
    '12/2026 · Compra 90001/2026', '', 'https://cnetmobile.estaleiro.serpro.gov.br', '', GESTOR, C1, null])
assert.match(l.observacoes, /^Trazida da procura de oportunidades em \d{2}\/\d{2}\/\d{4} \(PNCP, Compras\.gov\.br\)\. Edital: https:\/\/pncp\.gov\.br\/app\/editais\/x$/)
console.log('cadastro: objeto, órgão, unidade, valor, prazo em Brasília (data e hora), modalidade da fonte, processo e compra, plataforma, origem nas observações, etapa Em análise')

assert.deepEqual(await levar(ADMIN, C1), { id: primeira.id, criada: false })   // outra pessoa: mesmo cadastro
assert.deepEqual(await levar(GESTOR, C1), { id: primeira.id, criada: false })
assert.equal(await contar(db, `select count(*)::int n from public.licitacoes where oportunidade_chave = $1`, [C1]), 1)
await assert.rejects(db.query(`insert into public.licitacoes (titulo, oportunidade_chave) values ('Duplicada', $1)`, [C1]), /licitacoes_oportunidade_unica|duplicate key/)
console.log('uma única vez: repetir, por qualquer pessoa, devolve o mesmo cadastro; o índice único barra duplicata direta')

const vazia = await levar(ADMIN, 'sem-dados')
const v = await linha(vazia.id)
assert.deepEqual([v.titulo, v.orgao, v.local, Number(v.valor_estimado), v.data_entrega, v.hora_disputa, v.processo, v.plataforma],
  ['Oportunidade sem-dados', '', '', 0, null, '', '', ''])
assert.match(v.observacoes, /Edital: sem link$/)
console.log('oportunidade sem dados: título com a chave, textos vazios e datas em branco, como no formulário')

await assert.rejects(levar(FUNCIONARIO, C1), /restrito a administradores e gestores/)
await assert.rejects(levar(SEM_PERFIL, C1), /restrito/)
await assert.rejects(levar(ADMIN, 'inexistente'), /não encontrada/)
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query(`select public.licitacao_levar_oportunidade('x')`)), /permission denied/)
console.log('acesso: só gestão (admin e gestor); funcionário, sem perfil e anônimo recusados; chave inexistente avisada')

// Tipos de produção desconhecidos: com as datas em texto, o mesmo cadastro.
await db.exec(`alter table public.licitacoes alter column data_entrega type text, alter column data_disputa type text`)
await oportunidade('outra', { encerramento_em: '2027-01-05T02:00:00Z' })
const t = await linha((await levar(GESTOR, 'outra')).id)
assert.deepEqual([t.data_entrega, t.data_disputa, t.hora_disputa], ['2027-01-04', '2027-01-04', '23:00'])
console.log('datas gravadas com o tipo real da coluna (data ou texto); virada de dia em Brasília')

// Cadastros manuais seguem sem vínculo; reversão mantém os cadastros.
assert.equal(await contar(db, `select count(*)::int n from public.licitacoes where oportunidade_chave is null`), 1)
await db.exec(migracao(repo, '0044_licitacao_vinculo_oportunidade.down.sql'))
await db.exec(migracao(repo, '0044_licitacao_vinculo_oportunidade.down.sql'))
assert.equal(await contar(db, `select count(*)::int n from public.licitacoes`), 4)
await subir()
console.log('reversão repetível mantém os cadastros; reaplicação limpa')
console.log('OK — todos os testes passaram')
