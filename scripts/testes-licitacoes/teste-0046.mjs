// Teste da 0046 (filtros completos: 2.039, 2.040, 2.044, 2.045, 2.047) e do registro de visualizações.
// Uso: node teste-0046.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql'])
const OBS = '2026-12-10T10:00:00Z'
// Versões de fonte (o gatilho consolida as oportunidades); os campos oficiais são ajustados em seguida.
const itens = {
  a: { objeto: 'Reforma da escola', processo: 'SEI-330001/000123/2026', numero: '90012/2026', plataforma: 'https://www.bll.org.br/x', ibge: 3303302, abertura: '2026-12-01T13:00:00Z', primeira: 'now()' },
  b: { objeto: 'Pavimentação de rua', processo: '45/2026', numero: '00007/2026', plataforma: 'https://cnetmobile.estaleiro.serpro.gov.br/y', ibge: 3304201, abertura: '2026-12-05T02:30:00Z', primeira: "now() - interval '10 days'" },
  c: { objeto: 'Obra de drenagem', processo: null, numero: null, plataforma: null, ibge: null, abertura: null, primeira: "now() - interval '40 days'" },
}
for (const [id, i] of Object.entries(itens)) {
  await db.query(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados) values ('PNCP',$1,$2,$3)`,
    [id, OBS, { id, objeto: i.objeto, municipio: 'X', modalidade: 'PREGÃO', publicada: '2026-12-01' }])
  await db.query(`update public.licitacao_oportunidades set processo=$2, numero_compra=$3, plataforma=$4, unidade_ibge=$5, abertura_em=$6,
    primeira_observacao=${i.primeira} where chave=$1`, [id, i.processo, i.numero, i.plataforma, i.ibge, i.abertura])
}
assert.equal((await db.query('select count(*)::int n from public.licitacao_oportunidades')).rows[0].n, 3)
// Execução confirmada de "c" em Petrópolis (outra região que a da unidade de "a" e "b").
await db.query(`insert into public.licitacao_execucao_municipios(fonte,identificador,observada_em,codigo_ibge,documento,url_documento,trecho,pagina,verificado_em)
  values('PNCP','c',$1,3303906,'Edital','https://pncp.gov.br/x','trecho',2,now())`, [OBS])
const regiao = async ibge => (await db.query(`select r.intermediaria from public.licitacao_municipios m join public.licitacao_regioes_imediatas r on r.codigo=m.regiao_imediata where m.codigo_ibge=$1`, [ibge])).rows[0].intermediaria
const [rNiteroi, rResende, rPetropolis] = [await regiao(3303302), await regiao(3304201), await regiao(3303906)]
assert.deepEqual([rNiteroi, rResende, rPetropolis], [3301, 3302, 3303])

const subir = () => db.exec(migracao(repo, '0046_licitacao_filtros_completos.sql'))
await subir(); await subir()
const chaves = async (filtro, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select chave from public.licitacao_oportunidades_filtradas($1) order by chave', [filtro]))).rows.map(r => r.chave)

assert.deepEqual(await chaves({}), ['a', 'b', 'c'])
assert.deepEqual(await chaves({ termos: ['reforma'] }), ['a'])   // chaves antigas iguais
assert.deepEqual(await chaves({ numeros: ['90012/2026'] }), ['a'])
assert.deepEqual(await chaves({ numeros: ['sei-330001'] }), ['a'])   // processo, sem diferença de caixa
assert.deepEqual(await chaves({ numeros: ['45/2026', 'nada'] }), ['b'])
assert.deepEqual(await chaves({ numeros: ['c'] }), ['c'])           // também a chave (TCE-RJ guarda processo e edital nela)
assert.deepEqual(await chaves({ numeros: ['100%'] }), [])          // % é literal
console.log('número do edital, processo, compra ou chave, qualquer um, sem diferença de caixa (2.039)')

assert.deepEqual(await chaves({ plataformas: ['bll'] }), ['a'])
assert.deepEqual(await chaves({ plataformas: ['serpro', 'bll'] }), ['a', 'b'])
console.log('plataforma de disputa por trecho do endereço (2.045)')

assert.deepEqual(await chaves({ execucao: ['petropolis'] }), ['c'])  // sem acento
assert.deepEqual(await chaves({ execucao: ['niteroi'] }), [])         // a unidade fica em Niterói, mas não há execução confirmada
assert.deepEqual(await chaves({ regioes: [3301] }), ['a'])            // unidade em Niterói
assert.deepEqual(await chaves({ regioes: [3302, 3303] }), ['b', 'c'])  // unidade em Resende; execução em Petrópolis
assert.deepEqual(await chaves({ regioes: [3304] }), [])
console.log('município de execução confirmado e região intermediária do IBGE pela unidade ou pela execução (2.040)')

assert.deepEqual(await chaves({ aberturaDe: '2026-12-04' }), ['b'])   // 02h30 UTC do dia 5 ainda é dia 4 em Brasília
assert.deepEqual(await chaves({ aberturaAte: '2026-12-03' }), ['a'])
assert.deepEqual(await chaves({ aberturaDe: '2026-12-01', aberturaAte: '2026-12-01' }), ['a'])
console.log('período de abertura em dias de Brasília, inclusivo (2.044)')

assert.deepEqual(await chaves({ novasDias: 1 }), ['a'])
assert.deepEqual(await chaves({ novasDias: 30 }), ['a', 'b'])
assert.deepEqual(await chaves({ naoVistas: true }), ['a', 'b', 'c'])
await comoUsuario(db, ADMIN, 'authenticated', () => db.query(`select public.licitacao_marcar_vista('b')`))
await comoUsuario(db, ADMIN, 'authenticated', () => db.query(`select public.licitacao_marcar_vista('b')`))   // de novo: só atualiza a hora
assert.deepEqual(await chaves({ naoVistas: true }), ['a', 'c'])
assert.deepEqual(await chaves({ naoVistas: true, novasDias: 30 }), ['a'])
assert.equal((await db.query('select count(*)::int n from public.licitacao_visualizacoes')).rows[0].n, 1)
console.log('novas pelos dias desde a primeira coleta; não visualizadas por pessoa, marcação repetível (2.047)')

// Outra pessoa da gestão não herda as visualizações de quem já abriu.
await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-000000000003','g@x'); insert into public.profiles values ('00000000-0000-0000-0000-000000000003','gestor')`)
const GESTOR = '00000000-0000-0000-0000-000000000003'
assert.deepEqual(await chaves({ naoVistas: true }, GESTOR), ['a', 'b', 'c'])
assert.equal((await comoUsuario(db, GESTOR, 'authenticated', () => db.query('select count(*)::int n from public.licitacao_visualizacoes'))).rows[0].n, 0)
await assert.rejects(comoUsuario(db, SEM_PERFIL, 'authenticated', () => db.query(`select public.licitacao_marcar_vista('a')`)), /row-level security/)
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query(`select public.licitacao_marcar_vista('a')`)), /permission denied/)
await assert.rejects(comoUsuario(db, GESTOR, 'authenticated', () => db.query(`insert into public.licitacao_visualizacoes(usuario_id,chave) values ($1,'a')`, [ADMIN])), /row-level security/)
console.log('visualizações próprias de cada pessoa; sem perfil e anônimo recusados; não grava em nome de outro')

for (const invalido of [{ numeros: [] }, { numeros: [' '] }, { regioes: ['3301'] }, { regioes: [33] }, { regioes: [3301.5] }, { novasDias: 0 }, { novasDias: 400 },
  { novasDias: 1.5 }, { naoVistas: 'sim' }, { aberturaDe: '2026-02-30' }, { plataformas: 'bll' }, { execucao: [1] }])
  await assert.rejects(chaves(invalido), /inválid|invalid|out of range/i, JSON.stringify(invalido))
console.log('filtro inválido recusado para cada chave nova')

// A tela: o formulário manda caixas de marcar repetidas; lerFiltro junta, valida e o banco aceita o resultado.
const F = await carregarTs(repo)("src/lib/licitacaoFiltros.ts")
const url = new URLSearchParams('numero=90012%2F2026&plataforma=bll&execucao=Petrópolis&regiao=3301&regiao=3303&regiao=9999'
  + '&situacao=1&situacao=4&esfera=M&esfera=e&aberturaDe=2026-12-01&aberturaAte=2026-12-31&novas=7&naoVistas=1&busca=a,b')
const lido = F.lerFiltro(url)
assert.deepEqual(lido, { termos: ['a', 'b'], situacoes: [1, 4], esferas: ['M', 'E'], aberturaDe: '2026-12-01', aberturaAte: '2026-12-31',
  numeros: ['90012/2026'], plataformas: ['bll'], execucao: ['Petrópolis'], regioes: [3301, 3303], novasDias: 7, naoVistas: true })
assert.deepEqual(F.lerFiltro(F.filtroParaParams(lido)), lido)   // ida e volta pela forma com vírgulas
assert.deepEqual(F.lerFiltro({ regiao: ['3302', '3305'], situacao: ['2'] }), { situacoes: [2], regioes: [3302, 3305] })   // forma do Next
assert.deepEqual(F.lerFiltro({ novas: '0' }), {}); assert.deepEqual(F.lerFiltro({ novas: '2.5' }), {}); assert.deepEqual(F.lerFiltro({ naoVistas: 'sim', regiao: '33' }), {})
assert.deepEqual(F.lerFiltro({ busca: 'obra', municipio: 'Resende' }), { termos: ['obra'], municipios: ['Resende'] })   // campos antigos iguais
await chaves(F.filtroParaBanco(lido))   // o banco aceita tudo o que a URL produz
assert.deepEqual(await chaves(F.filtroParaBanco(F.lerFiltro(new URLSearchParams('regiao=3302&regiao=3303')))), ['b', 'c'])
const descricao = F.descreverFiltro(lido)
for (const t of ['Número ou processo: 90012/2026', 'Situação: Divulgada no PNCP, Suspensa', 'Esfera: Municipal, Estadual', 'Região: Rio de Janeiro, Petrópolis',
  'Execução em: Petrópolis', 'Plataforma: bll', 'Novas nos últimos 7 dias', 'Ainda não abertas por mim', 'Abertura de 01/12/2026 até 31/12/2026'])
  assert.ok(descricao.includes(t), t)
console.log('tela: caixas de marcar repetidas e vírgulas dão o mesmo filtro, valores inválidos ignorados, descrição legível, banco aceita')

// Reversão: as funções voltam às da 0035 (chave nova passa a ser desconhecida) e a tabela sai.
await db.exec(migracao(repo, '0046_licitacao_filtros_completos.down.sql'))
await db.exec(migracao(repo, '0046_licitacao_filtros_completos.down.sql'))
await assert.rejects(chaves({ numeros: ['a'] }), /chave desconhecida/)
assert.deepEqual(await chaves({ termos: ['reforma'] }), ['a'])
assert.equal((await db.query(`select to_regclass('public.licitacao_visualizacoes') t`)).rows[0].t, null)
await subir()
assert.deepEqual(await chaves({ numeros: ['90012'] }), ['a'])
console.log('reversão repetível e reaplicação')
console.log('OK — todos os testes passaram')
