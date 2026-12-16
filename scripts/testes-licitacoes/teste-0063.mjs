// Teste da 0063 (2.048 · filtro por alteração publicada: retificação, suspensão, revogação, anulação, reabertura).
// Os eventos saem do gatilho real da 0041, a partir de versões novas das fontes.
// Uso: node teste-0063.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql', '0041_licitacao_eventos.sql',
  '0046_licitacao_filtros_completos.sql', '0049_licitacao_mapa.sql', '0050_licitacao_sede_raio.sql'])
await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-000000000003','g@x'); insert into public.profiles values ('00000000-0000-0000-0000-000000000003','gestor')`)
const GESTOR = '00000000-0000-0000-0000-000000000003'

// Versões com data relativa a agora (o evento vale pela data de observação quando a fonte não traz a atualização).
const diasAtras = d => new Date(Date.now() - d * 86_400_000).toISOString()
const base = { situacaoId: 1, situacao: 'Divulgada no PNCP', prazo: '2027-03-10T10:00:00', abertura: '2027-02-01T08:00:00', valor: 1000, municipio: 'X', modalidade: 'PREGÃO', publicada: '2026-10-01' }
async function versao(id, dias, mudanca = {}) {
  await db.query(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados) values ('PNCP',$1,$2,$3)`,
    [id, diasAtras(dias), { id, objeto: id === 'obra' ? 'Obra de reforma' : 'Serviço ' + id, ...base, ...mudanca }])
}
// ret: valor retificado há 3 dias · sus: suspensa há 40 dias · rea: suspensa há 50, reaberta há 2 · nada: sem alteração
// rev: revogada há 10 dias · obra: retificada há 20 dias (objeto com "reforma")
for (const id of ['ret', 'sus', 'rea', 'nada', 'rev', 'obra']) await versao(id, 60)
await versao('ret', 3, { valor: 1500 })
await versao('sus', 40, { situacaoId: 4, situacao: 'Suspensa' })
await versao('rea', 50, { situacaoId: 4, situacao: 'Suspensa' })
await versao('rea', 2)
await versao('nada', 5)
await versao('rev', 10, { situacaoId: 2, situacao: 'Revogada' })
await versao('obra', 20, { prazo: '2027-03-20T10:00:00' })
const eventos = (await db.query(`select identificador, tipo from public.licitacao_eventos order by identificador, ocorrido_em`)).rows
assert.deepEqual(eventos.map(e => `${e.identificador}:${e.tipo}`),
  ['obra:retificação', 'rea:suspensão', 'rea:reabertura', 'ret:retificação', 'rev:revogação', 'sus:suspensão'])
console.log('eventos do gatilho da 0041: retificação, suspensão, suspensão seguida de reabertura, revogação; versão igual não gera evento')

const chaves = async (filtro, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select chave from public.licitacao_oportunidades_filtradas($1) order by chave', [filtro]))).rows.map(r => r.chave)
const erro = async filtro => {
  try { await chaves(filtro); return null } catch (e) { return [e.code, e.message] }
}
const ANTIGOS = [{}, { termos: ['reforma'] }, { situacoes: [2] }, { novasDias: 365 }, { raioKm: 1000 }]
const antes = []; for (const f of ANTIGOS) antes.push(await chaves(f))
assert.deepEqual((await erro({ alteracoes: ['retificacao'] }))?.[0], '22023')   // antes da 0063: chave desconhecida

const subir = () => db.exec(migracao(repo, '0063_licitacao_filtro_alteracoes.sql'))
await subir(); await subir()
for (const [i, f] of ANTIGOS.entries()) assert.deepEqual(await chaves(f), antes[i], JSON.stringify(f))
console.log('aplicação repetível; filtros antigos devolvem o mesmo que antes')

assert.deepEqual(await chaves({ alteracoes: ['retificacao'] }), ['obra', 'ret'])
assert.deepEqual(await chaves({ alteracoes: ['suspensao'] }), ['rea', 'sus'])
assert.deepEqual(await chaves({ alteracoes: ['revogacao'] }), ['rev'])
assert.deepEqual(await chaves({ alteracoes: ['anulacao'] }), [])
assert.deepEqual(await chaves({ alteracoes: ['reabertura'] }), ['rea'])
assert.deepEqual(await chaves({ alteracoes: ['suspensao', 'revogacao'] }), ['rea', 'rev', 'sus'])
console.log('por tipo: qualquer um dos pedidos; reaberta conta também pela suspensão anterior')

assert.deepEqual(await chaves({ alteracoesDias: 7 }), ['rea', 'ret'])
assert.deepEqual(await chaves({ alteracoesDias: 30 }), ['obra', 'rea', 'ret', 'rev'])
assert.deepEqual(await chaves({ alteracoes: ['suspensao'], alteracoesDias: 30 }), [])        // as suspensões são de 40 e 50 dias
assert.deepEqual(await chaves({ alteracoes: ['suspensao'], alteracoesDias: 45 }), ['sus'])
assert.deepEqual(await chaves({ alteracoes: ['retificacao', 'reabertura'], alteracoesDias: 7 }), ['rea', 'ret'])
assert.deepEqual(await chaves({ alteracoes: ['retificacao'], termos: ['reforma'] }), ['obra'])
assert.deepEqual(await chaves({ alteracoesDias: 365, situacoes: [1] }), ['obra', 'rea', 'ret'])   // situação atual: divulgada
console.log('período: só o tipo e a data pedidos; sozinho vale qualquer tipo; combina com os outros filtros')

for (const f of [{ alteracoes: ['retificação'] }, { alteracoes: [] }, { alteracoes: 'retificacao' }, { alteracoes: [1] },
  { alteracoesDias: 0 }, { alteracoesDias: 366 }, { alteracoesDias: 1.5 }, { alteracoesDias: '7' }]) {
  assert.equal((await erro(f))?.[0], '22023', JSON.stringify(f))
}
console.log('valores inválidos recusados com 22023 (tipo com acento, lista vazia, texto, período fora de 1–365)')

assert.deepEqual(await chaves({ alteracoes: ['retificacao'] }, GESTOR), ['obra', 'ret'])
assert.deepEqual(await chaves({ alteracoes: ['retificacao'] }, SEM_PERFIL), [])
console.log('gestão vê; sem perfil não vê nada')

const descer = () => db.exec(migracao(repo, '0063_licitacao_filtro_alteracoes.down.sql'))
await descer(); await descer()
for (const [i, f] of ANTIGOS.entries()) assert.deepEqual(await chaves(f), antes[i], JSON.stringify(f))
assert.match((await erro({ alteracoesDias: 7 }))?.[1] ?? '', /chave desconhecida/)
await subir()
assert.deepEqual(await chaves({ alteracoesDias: 7 }), ['rea', 'ret'])
console.log('down repetível volta à 0050; reaplicação devolve o filtro')

// Tela: URL, objeto do banco e rótulos.
const F = await carregarTs(repo)('src/lib/licitacaoFiltros.ts')
const ler = q => F.lerFiltro(new URLSearchParams(q))
assert.deepEqual(ler('alteracao=retificacao,xx,suspensao,retificacao&alteracaoDias=30'), { alteracoes: ['retificacao', 'suspensao'], alteracoesDias: 30 })
assert.deepEqual(ler('alteracao=retificacao&alteracao=reabertura'), { alteracoes: ['retificacao', 'reabertura'] })   // caixas do formulário
assert.deepEqual(ler('alteracao=toString&alteracaoDias=0'), {})
assert.deepEqual(ler('alteracaoDias=400'), {})
const f = ler('busca=reforma&alteracao=suspensao,revogacao&alteracaoDias=7')
assert.deepEqual(F.lerFiltro(F.filtroParaParams(f)), f)
assert.deepEqual(F.filtroParaBanco(f), { termos: ['reforma'], alteracoes: ['suspensao', 'revogacao'], alteracoesDias: 7 })
assert.deepEqual(await chaves(F.filtroParaBanco(ler('alteracao=retificacao&alteracaoDias=30'))), ['obra', 'ret'])
const rotulos = d => F.descreverFiltro(ler(d)).filter(r => /lteraç|etifica|uspens|evoga|nula|eabert/.test(r))
assert.deepEqual(rotulos('alteracao=retificacao'), ['Com retificação'])
assert.deepEqual(rotulos('alteracao=suspensao,revogacao&alteracaoDias=7'), ['Com suspensão ou revogação nos últimos 7 dias'])
assert.deepEqual(rotulos('alteracaoDias=1'), ['Com alteração nas últimas 24 horas'])
assert.deepEqual(rotulos('alteracao=retificacao,suspensao,revogacao,anulacao,reabertura&alteracaoDias=30'), ['Com alteração nos últimos 30 dias'])
console.log('tela: URL lida e gravada, objeto do banco aceito pela função, rótulos legíveis')

console.log('OK — todos os testes passaram')
