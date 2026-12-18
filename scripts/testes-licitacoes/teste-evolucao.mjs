// Teste do 2.022 (Indicadores: evolução do valor estimado e comparação pelo mesmo trecho). Datas, trechos (com os
// meses curtos e o 29 de fevereiro), variação, série com períodos vazios, corte da coluna fora da escala, links,
// a série e os totais pela função real da 0074 no PGlite (chaves de semana e mês iguais às do banco) e a tela.
// Uso: node teste-evolucao.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MIGRACOES_BASE, ADMIN, carregarTs, criarBanco, comoUsuario, migracao } from './apoio.mjs'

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

const ts = carregarTs(repo)
const E = await ts('src/lib/licitacaoEvolucao.ts')
const F = await ts('src/lib/licitacaoFiltros.ts')
const filtroDe = link => F.lerFiltro(Object.fromEntries(new URL('http://x' + link).searchParams))

// ── Datas ───────────────────────────────────────────────────────────────────
assert.equal(E.inicioPeriodo('2026-12-16', 'semana'), '2026-12-14', 'quarta → segunda')
assert.equal(E.inicioPeriodo('2026-12-14', 'semana'), '2026-12-14')
assert.equal(E.inicioPeriodo('2026-12-20', 'semana'), '2026-12-14', 'domingo fecha a semana')
assert.equal(E.inicioPeriodo('2026-12-16', 'mes'), '2026-12-01')
assert.equal(E.inicioPeriodo('2026-12-16', 'ano'), '2026-01-01')
assert.equal(E.deslocarPeriodo('2026-01-01', 'mes', -1), '2025-12-01')
assert.equal(E.deslocarPeriodo('2026-12-01', 'mes', -12), '2025-12-01')
assert.equal(E.deslocarPeriodo('2026-12-01', 'mes', 1), '2027-01-01')
assert.equal(E.fimPeriodo('2028-02-01', 'mes'), '2028-02-29')
assert.equal(E.fimPeriodo('2026-12-14', 'semana'), '2026-12-20')
assert.equal(E.fimPeriodo('2026-01-01', 'ano'), '2026-12-31')
assert.deepEqual(['dia', 'semana', 'mes', 'ano'].map(e => E.rotuloEixo('2026-12-14', e)), ['14/12', '14/12', 'dez/26', '2026'])
assert.equal(E.nomeTrecho('2026-12-01', '2026-12-16'), '01/12 a 16/12/2026')
assert.equal(E.nomeTrecho('2025-12-29', '2026-01-02'), '29/12/2025 a 02/01/2026')
assert.equal(E.nomeTrecho('2026-12-15', '2026-12-15'), '15/12/2026')
console.log('datas: semana de segunda a domingo, meses e anos, fevereiro bissexto, rótulos do eixo e dos trechos')

// ── Variação ────────────────────────────────────────────────────────────────
assert.equal(E.variacao(132, 100), 0.32)
assert.equal(E.variacao(5, 0), null)
assert.deepEqual([0.32, -0.15, 0, 0.004, null, 25].map(v => E.formatarVariacao(v === null ? null : v)), ['+32%', '−15%', '0%', '0%', '—', '+2.500%'])
console.log('variação: sinal, zero, sem base e milhares')

// ── Trechos ─────────────────────────────────────────────────────────────────
const trechos = (e, hoje) => E.trechosComparacao(e, hoje).map(t => [t.id, t.de, t.ate])
assert.deepEqual(trechos('mes', '2026-12-16'), [['atual', '2026-12-01', '2026-12-16'], ['anterior', '2026-11-01', '2026-11-16'], ['anoAntes', '2025-12-01', '2025-12-16']])
assert.deepEqual(trechos('mes', '2026-03-31'), [['atual', '2026-03-01', '2026-03-31'], ['anterior', '2026-02-01', '2026-02-28'], ['anoAntes', '2025-03-01', '2025-03-31']], 'fevereiro sem dia 31')
assert.deepEqual(trechos('mes', '2028-02-29')[2], ['anoAntes', '2027-02-01', '2027-02-28'], '29 de fevereiro um ano antes')
assert.deepEqual(trechos('semana', '2026-12-16'), [['atual', '2026-12-14', '2026-12-16'], ['anterior', '2026-12-07', '2026-12-09'], ['anoAntes', '2025-12-15', '2025-12-17']])
assert.deepEqual(trechos('dia', '2026-12-16'), [['atual', '2026-12-15', '2026-12-15'], ['anterior', '2026-12-08', '2026-12-08'], ['anoAntes', '2025-12-16', '2025-12-16']], 'ontem; mesmo dia da semana')
assert.deepEqual(trechos('ano', '2026-12-16'), [['atual', '2026-01-01', '2026-12-16'], ['anterior', '2025-01-01', '2025-12-16']])
assert.deepEqual(E.trechosComparacao('mes', '2026-12-16').map(t => t.titulo), ['Este mês até hoje', 'Mesmo trecho do mês anterior', 'Mesmo trecho, um ano antes'])
const t0 = { de: '2026-12-01', ate: '2026-12-16' }
assert.deepEqual(E.filtroDoTrecho({ termos: ['obras'] }, t0), { termos: ['obras'], publicadaDe: '2026-12-01', publicadaAte: '2026-12-16' })
assert.deepEqual(E.filtroDoTrecho({ publicadaDe: '2026-12-10' }, t0), { publicadaDe: '2026-12-10', publicadaAte: '2026-12-16' })
assert.equal(E.filtroDoTrecho({ publicadaAte: '2026-11-30' }, t0), null, 'fora do filtro de publicação')
console.log('trechos: mesmo número de dias desde o início, sem passar do fim do período; dia compara ontem com o mesmo dia da semana; filtro de publicação recorta')

// ── Série, com a função real da 0074 ────────────────────────────────────────
await db.exec(migracao(repo, '0074_licitacao_relatorios.sql'))
await op({ objeto: 'Obra grande', orgao: 'PREFEITURA B', valor: 100000, prazo: FUTURO, pub: '2026-10-20T15:00:00Z', cidade: 'NITERÓI' })
await op({ objeto: 'Obra da semana', orgao: 'PREFEITURA B', valor: 40, prazo: FUTURO, pub: '2026-12-15T15:00:00Z', cidade: 'NITERÓI' })
const HOJE = '2026-12-16'
const leitura = async (escala, filtro = {}) => (await comoUsuario(db, ADMIN, 'authenticated',
  () => db.query('select * from public.licitacao_relatorio($1, $2, $3, null)', [F.filtroParaBanco(filtro), 'periodo', escala]))).rows

let s = E.serieEvolucao(await leitura('mes'), {}, 'mes', HOJE)
assert.equal(s.colunas.length, 12)
assert.deepEqual(s.colunas.map(c => c.inicio).slice(-3), ['2026-10-01', '2026-11-01', '2026-12-01'])
assert.deepEqual(s.colunas.slice(-3).map(c => [c.quantidade, c.valor, c.semValor, c.parcial]), [[1, 100000, 0, false], [1, 100, 0, false], [3, 240, 1, true]])
assert.equal(s.colunas[0].inicio, '2026-01-01')
assert.ok(s.colunas.slice(0, 9).every(c => c.quantidade === 0 && c.valor === 0 && c.link === null), 'meses sem publicação aparecem vazios')
assert.equal(s.cortada, '2026-10-01', '100.000 é mais de 3× 240')
assert.equal(s.topo, 300)
assert.equal(s.ultimoCompleto.inicio, '2026-11-01')
assert.equal(s.ultimoCompleto.variacao, 100 / 100000 - 1)
assert.equal(s.colunas.at(-1).variacao, 1.4)
assert.equal(s.colunas.at(-1).rotulo, 'dezembro de 2026')
assert.deepEqual(filtroDe(s.colunas.at(-1).link), { publicadaDe: '2026-12-01', publicadaAte: '2026-12-31' })
console.log('mês: 12 colunas com os vazios, última parcial, coluna fora da escala cortada, variação e link de cada mês')

s = E.serieEvolucao(await leitura('semana', { termos: ['obra'] }), { termos: ['obra'] }, 'semana', HOJE)
assert.deepEqual(s.colunas.slice(-3).map(c => [c.inicio, c.quantidade]), [['2026-11-30', 1], ['2026-12-07', 0], ['2026-12-14', 1]], 'filtro "obra" na leitura')
assert.deepEqual(filtroDe(s.colunas.at(-1).link), { termos: ['obra'], publicadaDe: '2026-12-14', publicadaAte: '2026-12-20' }, 'link leva o filtro')
s = E.serieEvolucao(await leitura('semana'), {}, 'semana', HOJE)
assert.deepEqual(s.colunas.slice(-3).map(c => [c.inicio, c.quantidade, c.valor]), [['2026-11-30', 2, 300], ['2026-12-07', 1, 0], ['2026-12-14', 1, 40]],
  'semanas do banco caem nas mesmas segundas')
assert.deepEqual(filtroDe(s.colunas.at(-1).link), { publicadaDe: '2026-12-14', publicadaAte: '2026-12-20' })
s = E.serieEvolucao(await leitura('dia'), {}, 'dia', HOJE)
assert.equal(s.colunas.length, 30)
assert.deepEqual([s.colunas.at(-1).inicio, s.colunas.at(-1).parcial, s.colunas.at(-2).valor], ['2026-12-16', true, 40])
s = E.serieEvolucao(await leitura('ano'), {}, 'ano', HOJE)
assert.deepEqual(s.colunas.map(c => [c.inicio, c.quantidade]), [['2025-01-01', 1], ['2026-01-01', 5]], 'ano começa no primeiro com publicação')
assert.equal(s.ultimoCompleto.inicio, '2025-01-01')
const vazia = E.serieEvolucao([], {}, 'ano', HOJE)
assert.deepEqual([vazia.colunas.length, vazia.topo, vazia.cortada, vazia.ultimoCompleto, vazia.vazia], [1, 1, null, null, true])
const mesVazio = E.serieEvolucao([], {}, 'mes', HOJE)
assert.deepEqual([mesVazio.colunas.length, mesVazio.ultimoCompleto, mesVazio.vazia], [12, null, true])
assert.equal(E.serieEvolucao(await leitura('mes'), {}, 'mes', HOJE).vazia, false)
console.log('semana, dia e ano: chaves iguais às do banco, filtro respeitado, ano a partir do primeiro com publicação, vazio sem erro')

// ── Totais dos trechos, com a função real ───────────────────────────────────
const tr = E.trechosComparacao('mes', HOJE)
const totais = []
for (const t of tr) { const f = E.filtroDoTrecho({}, t); totais.push(f ? E.totalDaLeitura(await leitura('ano', f)) : null) }
assert.deepEqual(totais, [{ quantidade: 3, valor: 240, semValor: 1 }, { quantidade: 0, valor: 0, semValor: 0 }, { quantidade: 0, valor: 0, semValor: 0 }],
  '01–16/12: 3 (uma sem valor); 01–16/11: a de 30/11 23h não entra; 01–16/12/2025: nenhuma')
const c = E.montarComparacao(tr, {}, totais)
assert.deepEqual(c.map(x => [x.id, x.variacaoValor, x.variacaoQuantidade]), [['atual', null, null], ['anterior', null, null], ['anoAntes', null, null]], 'sem base')
const c2 = E.montarComparacao(tr, {}, [totais[0], { quantidade: 1, valor: 100, semValor: 0 }, { quantidade: 4, valor: 480, semValor: 0 }])
assert.deepEqual(c2.map(x => [x.variacaoValor, x.variacaoQuantidade]), [[null, null], [1.4, 2], [-0.5, -0.25]])
assert.deepEqual(filtroDe(c2[1].link), { publicadaDe: '2026-11-01', publicadaAte: '2026-11-16' })
assert.deepEqual(filtroDe(c[0].link), { publicadaDe: '2026-12-01', publicadaAte: '2026-12-16' })
assert.equal(c[2].link, null, 'nada para abrir')
const fora = E.montarComparacao(tr, { publicadaAte: '2026-11-30' }, [null, totais[1], null])
assert.deepEqual([fora[0].total, fora[0].link, fora[1].variacaoValor], [null, null, null])
assert.equal(E.totalDaLeitura(null), null)
console.log('comparação: totais pela função real, variação do atual sobre cada trecho, sem base vira "—", fora do filtro sem link')

// ── Tela ────────────────────────────────────────────────────────────────────
const tela = readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/dashboard/page.tsx`, 'utf8')
assert.match(tela, /const trechos = trechosComparacao\(escala, hoje\)/)
assert.match(tela, /\.\.\.trechos\.map\(t => totalDoTrecho\(filtroDoTrecho\(filtro, t\)\)\)/)
assert.match(tela, /\{evolucao && <EvolucaoValor serie=\{evolucao\}/)
const cartao = readFileSync(`${repo}/src/components/licitacoes/EvolucaoValor.tsx`, 'utf8')
assert.match(cartao, /aria-label="Escala da evolução"/)
assert.match(cartao, /role="tooltip"/)
assert.match(cartao, /group-focus-visible:block/)
assert.match(cartao, /<div className="sr-only"><table>/)
assert.doesNotMatch(cartao, /'use client'/)
console.log('tela: trechos e totais na mesma leitura da página, cartão só com a 0074, dica no mouse e no teclado, tabela para leitor de tela')

console.log('OK — todos os testes passaram')
