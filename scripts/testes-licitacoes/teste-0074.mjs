// Teste da 0074 (2.101 · relatórios por período, cidade, órgão e categoria), com o filtro comum.
// Uso: node teste-0074.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql', '0041_licitacao_eventos.sql'])
await db.exec(`
  create function public.is_staff() returns boolean language sql stable security definer set search_path = '' as
    $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','gestor','funcionario')) $$;
  grant execute on function public.is_staff() to authenticated;
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), user_id uuid, titulo text not null,
    orgao text, local text, valor_estimado numeric, data_entrega date, data_disputa date, hora_disputa text,
    status text not null default 'analise' check (status in ('analise','preparacao','enviada','ganhou','perdeu')),
    modalidade text, processo text, lote text, plataforma text, responsavel text, observacoes text,
    created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy equipe_tudo on public.licitacoes for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));`)
for (const m of ['0043_licitacoes_resultado.sql', '0044_licitacao_vinculo_oportunidade.sql', '0046_licitacao_filtros_completos.sql',
  '0049_licitacao_mapa.sql', '0050_licitacao_sede_raio.sql', '0051_licitacao_etapas_kanban.sql', '0063_licitacao_filtro_alteracoes.sql',
  '0064_licitacao_filtro_interno.sql']) {
  await db.exec(migracao(repo, m))
}

let n = 0
const op = o => db.query(`insert into public.licitacao_oportunidades (chave, fontes, dados, atualizada, primeira_observacao, objeto, orgao,
    orgao_cnpj, valor_estimado, encerramento_em, publicada_em, localidade, busca)
  values ($1, '{PNCP}', '{}', now(), now(), $2, $3, $4, $5, $6, $7, $8, to_tsvector('x'))`,
  [`c${++n}`, o.objeto, o.orgao ?? null, o.cnpj ?? null, o.valor ?? null, o.prazo ?? null, o.pub ?? null, o.cidade ?? null])
const FUTURO = '2099-01-01T12:00:00Z', PASSADO = '2020-01-01T12:00:00Z'
// Publicações: 01/12 às 02:00 UTC é 30/11 23:00 em Brasília (vale o dia de Brasília).
await op({ objeto: 'Obra de reforma da escola', orgao: 'PREFEITURA A', cnpj: '11111111000111', valor: 100, prazo: FUTURO, pub: '2026-12-01T02:00:00Z', cidade: 'NITERÓI' })
await op({ objeto: 'Pavimentação de ruas', orgao: 'Prefeitura A (nome antigo)', cnpj: '11111111000111', valor: 200, prazo: PASSADO, pub: '2026-12-02T15:00:00Z', cidade: 'NITERÓI' })
await op({ objeto: 'REFORMA e pavimentação', orgao: 'Fundo C', valor: null, prazo: FUTURO, pub: '2026-12-08T15:00:00Z', cidade: 'MARICÁ' })
await op({ objeto: 'Compra de papel', orgao: 'fundo c ', valor: 50, prazo: FUTURO, pub: '2025-06-10T15:00:00Z', cidade: null })
await op({ objeto: 'Construção de creche', orgao: null, valor: 1000.5, prazo: null, pub: null, cidade: 'MARICÁ' })

const subir = () => db.exec(migracao(repo, '0074_licitacao_relatorios.sql'))
await subir(); await subir()
const rel = async (agrupar, escala = 'mes', termos = null, filtro = {}) => (await comoUsuario(db, ADMIN, 'authenticated',
  () => db.query('select * from public.licitacao_relatorio($1, $2, $3, $4)', [filtro, agrupar, escala, termos]))).rows
  .map(r => ({ ...r, quantidade: Number(r.quantidade), abertas: Number(r.abertas), sem_valor: Number(r.sem_valor), valor: Number(r.valor) }))
const resumo = linhas => linhas.map(r => [r.grupo, r.rotulo, r.quantidade, r.abertas, r.sem_valor, r.valor, r.de, r.ate])
console.log('aplicação repetível')

const total = ['total', 'Total', 5, 3, 1, 1350.5]
let r = await rel('periodo', 'mes')
assert.deepEqual(resumo(r).map(x => x.slice(0, 6)), [total, ['2026-12-01', '2026-12-01', 2, 1, 1, 200], ['2026-11-01', '2026-11-01', 1, 1, 0, 100],
  ['2025-06-01', '2025-06-01', 1, 1, 0, 50], ['', 'Sem data de publicação', 1, 0, 0, 1000.5]])
assert.deepEqual(resumo(r).map(x => x.slice(6)), [['2025-06-10', '2026-12-08'], ['2026-12-01', '2026-12-31'], ['2026-11-01', '2026-11-30'],
  ['2025-06-01', '2025-06-30'], [null, null]])
console.log('período por mês: dia de Brasília (30/11 23h fica em novembro), mais recente primeiro, sem data por último, de/até do mês')

r = await rel('periodo', 'semana')
assert.deepEqual(resumo(r).slice(1, 4).map(x => [x[0], x[2], x[6], x[7]]), [['2026-12-07', 1, '2026-12-07', '2026-12-13'],
  ['2026-11-30', 2, '2026-11-30', '2026-12-06'], ['2025-06-09', 1, '2025-06-09', '2025-06-15']])
r = await rel('periodo', 'dia')
assert.deepEqual(resumo(r).slice(1, 3).map(x => [x[0], x[6], x[7]]), [['2026-12-08', '2026-12-08', '2026-12-08'], ['2026-12-02', '2026-12-02', '2026-12-02']])
r = await rel('periodo', 'ano')
assert.deepEqual(resumo(r).slice(1).map(x => [x[0], x[2], x[6], x[7]]), [['2026-01-01', 3, '2026-01-01', '2026-12-31'], ['2025-01-01', 1, '2025-01-01', '2025-12-31'], ['', 1, null, null]])
console.log('período por semana (segunda a domingo), dia e ano')

r = await rel('cidade')
assert.deepEqual(resumo(r).map(x => x.slice(0, 6)), [total, ['MARICÁ', 'MARICÁ', 2, 1, 1, 1000.5], ['NITERÓI', 'NITERÓI', 2, 1, 0, 300], ['', 'Cidade não informada', 1, 1, 0, 50]])
console.log('cidade: localidade da fonte, mais registros primeiro, sem cidade à parte')

r = await rel('orgao')
assert.deepEqual(resumo(r).map(x => x.slice(0, 6)), [total, ['FUNDO C', 'Fundo C', 2, 2, 1, 50], ['11111111000111', 'PREFEITURA A', 2, 1, 0, 300], ['', 'Órgão não informado', 1, 0, 0, 1000.5]])
console.log('órgão: pelo CNPJ ou pelo nome sem caixa, nome mais frequente, empate pelo nome, sem órgão por último')

r = await rel('categoria', 'mes', ['reforma', 'pavimentação', 'drenagem'])
assert.deepEqual(resumo(r).map(x => x.slice(0, 6)), [total, ['termo:reforma', 'reforma', 2, 2, 1, 100], ['termo:pavimentação', 'pavimentação', 2, 1, 1, 200],
  ['nenhum', 'Nenhum dos termos', 2, 1, 0, 1050.5]])
console.log('categoria: cada termo (sem acento e caixa), oportunidade em mais de um termo, termo sem nada fora, "Nenhum dos termos"')

r = await rel('cidade', 'mes', null, { termos: ['reforma'] })
assert.deepEqual(resumo(r).map(x => x.slice(0, 3)), [['total', 'Total', 2], ['MARICÁ', 'MARICÁ', 1], ['NITERÓI', 'NITERÓI', 1]])
r = await rel('periodo', 'mes', null, { abertas: true })
assert.equal(r[0].quantidade, 3)
r = await rel('orgao', 'mes', null, { termos: ['inexistente'] })
assert.deepEqual(resumo(r), [['total', 'Total', 0, 0, 0, 0, null, null]])
console.log('respeita o filtro comum; filtro sem resultado devolve só o total zerado')

const erro = async (...a) => { try { await rel(...a); return null } catch (e) { return [e.code, e.message] } }
assert.deepEqual(await erro('modalidade'), ['22023', 'Agrupamento inválido: use período, cidade, órgão ou categoria.'])
assert.equal((await erro('periodo', 'hora'))?.[0], '22023')
assert.equal((await erro('categoria', 'mes', null))?.[0], '22023')
assert.equal((await erro('categoria', 'mes', ['a']))?.[0], '22023')
assert.equal((await erro('categoria', 'mes', Array.from({ length: 51 }, (_, i) => 'termo' + i)))?.[0], '22023')
assert.equal((await erro('cidade', 'mes', null, { inventado: 1 }))?.[0], '22023', 'filtro inválido recusado pelo filtro comum')
console.log('entradas inválidas recusadas com mensagem legível')

// Permissões: anônimo não executa; leitura com as permissões de quem chama.
const anon = await comoUsuario(db, null, 'anon', async () => { try { await db.query(`select * from public.licitacao_relatorio('{}', 'cidade')`); return 'ok' } catch (e) { return e.code } })
assert.equal(anon, '42501')
const info = (await db.query(`select prosecdef, proconfig from pg_proc where proname = 'licitacao_relatorio'`)).rows[0]
assert.equal(info.prosecdef, false)
assert.deepEqual(info.proconfig, ['search_path=""'])
console.log('anônimo sem acesso; security invoker com search_path vazio')

// Volta: remove a função.
await db.exec(migracao(repo, '0074_licitacao_relatorios.down.sql'))
assert.equal((await db.query(`select count(*)::int n from pg_proc where proname = 'licitacao_relatorio'`)).rows[0].n, 0)
await subir()
console.log('volta (down) remove a função e a migração aplica de novo')
console.log('OK — todos os testes passaram')
