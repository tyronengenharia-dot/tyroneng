// Teste da migração 0031 em PGlite com dados reais das fontes.
// Uso: copie para uma pasta temporária, instale o PGlite ali e rode apontando para o repositório:
//   npm i @electric-sql/pglite && node teste-0031.mjs C:/Projetos/TyronGestão
// Baixa uma amostra real de PNCP, Compras.gov.br e TCE-RJ (cache em dados.json na pasta atual).
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const mig = n => readFileSync(`${repo}/supabase/migrations/${n}`, 'utf8')
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; consulta-licitacoes)' }
const espera = ms => new Promise(r => setTimeout(r, ms))

async function json(url) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { headers: UA })
    if (r.ok) return r.json()
    await espera(3000 * (i + 1))
  }
  throw new Error('falha ' + url)
}

// ── Dados reais (cache local) ───────────────────────────────────────────────
async function dadosReais() {
  if (existsSync('dados.json')) return JSON.parse(readFileSync('dados.json', 'utf8'))
  const pncp = []
  for (let p = 1; p <= 4; p++) {
    const d = await json(`https://pncp.gov.br/api/consulta/v1/contratacoes/proposta?dataFinal=20270312&uf=RJ&pagina=${p}&tamanhoPagina=50`)
    pncp.push(...d.data); await espera(2200)
  }
  const compras = await json('https://dadosabertos.compras.gov.br/modulo-contratacoes/1_consultarContratacoes_PNCP_14133?pagina=1&tamanhoPagina=100&codigoModalidade=6&unidadeOrgaoUfSigla=RJ&dataPublicacaoPncpInicial=2026-12-05&dataPublicacaoPncpFinal=2026-12-11')
  const tce = await json('https://dados.tcerj.tc.br/api/v1/licitacoes?ano=2026&inicio=0&limite=500')
  const dados = { pncp, compras: compras.resultado, tce: tce.Licitacoes }
  writeFileSync('dados.json', JSON.stringify(dados))
  return dados
}

// Mesma normalização de src/lib/pncp.ts e src/lib/coletasComplementares.ts.
function normalizarPncp(r) {
  const partes = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(r.numeroControlePNCP)
  if (!partes || r.situacaoCompraId !== 1 || !r.objetoCompra) return null
  const [, cnpj, seq, ano] = partes
  return { id: r.numeroControlePNCP, objeto: r.objetoCompra, orgao: r.orgaoEntidade.razaoSocial, cnpj,
    municipio: r.unidadeOrgao.municipioNome, modalidade: r.modalidadeNome,
    valor: (r.valorTotalEstimado ?? 0) > 0 ? r.valorTotalEstimado : null,
    publicada: r.dataPublicacaoPncp, abertura: r.dataAberturaProposta, prazo: r.dataEncerramentoProposta,
    link: `https://pncp.gov.br/app/editais/${cnpj}/${ano}/${Number(seq)}` }
}
const mapaCompras = r => {
  const controle = String(r.numeroControlePNCP ?? '')
  const partes = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(controle)
  return { id: String(r.idCompra), controlePncp: partes ? controle : null, objeto: r.objetoCompra,
    municipio: r.unidadeOrgaoMunicipioNome, orgao: r.orgaoEntidadeRazaoSocial, modalidade: r.modalidadeNome,
    publicada: r.dataPublicacaoPncp, prazo: r.dataEncerramentoPropostaPncp, valor: r.valorTotalEstimado,
    original: r, link: partes ? `https://pncp.gov.br/app/editais/${partes[1]}/${partes[3]}/${Number(partes[2])}` : 'https://dadosabertos.compras.gov.br/x' }
}
const mapaTce = r => ({ id: createHash('sha256').update(JSON.stringify([r.Ente,r.Unidade,r.Ano,r.Modalidade,r.ProcessoLicitatorio,r.NumeroEdital])).digest('hex'),
  orgao: r.Unidade, municipio: r.Ente, objeto: r.Objeto, modalidade: r.Modalidade,
  publicada: r.DataPublicacaoEdital, valor: r.ValorEstimado, original: r, link: 'https://dados.tcerj.tc.br/api/v1/licitacoes' })

// ── Banco ───────────────────────────────────────────────────────────────────
const db = new PGlite()
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users(id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
  grant usage on schema auth to authenticated, anon, service_role;
  grant execute on function auth.uid() to public;
  create table public.profiles(id uuid primary key, role text);
  grant select on public.profiles to authenticated;
  grant usage on schema public to authenticated, anon, service_role;
  insert into auth.users values ('00000000-0000-0000-0000-000000000001','admin@x'),('00000000-0000-0000-0000-000000000002','sem@x');
  insert into public.profiles values ('00000000-0000-0000-0000-000000000001','admin');
`)
for (const m of ['0018_monitoramento_pncp.sql','0019_licitacao_versoes_fonte.sql','0020_coletas_complementares.sql',
  '0021_indicadores_catalogo.sql','0022_licitacao_municipios_ibge.sql','0023_licitacao_regioes_ibge.sql',
  '0024_licitacao_papeis_territoriais.sql','0025_licitacao_evidencia_execucao.sql','0026_licitacao_revisao_local.sql']) {
  await db.exec(mig(m))
}

// Visões de referência: definições antigas copiadas do .down da 0031.
const down = mig('0031_licitacao_oportunidades.down.sql')
const visoes = down.slice(down.indexOf('create or replace view public.licitacao_catalogo'), down.indexOf('drop function'))
await db.exec('create schema ref;' + visoes
  .replaceAll('create or replace view public.licitacao_', 'create view ref.')
  .replaceAll('from public.licitacao_catalogo c', 'from ref.catalogo c'))

const D = await dadosReais()
const pncp1 = D.pncp.map(normalizarPncp).filter(Boolean)
const compras = D.compras.map(mapaCompras)
const tce = D.tce.map(mapaTce)
console.log(`dados reais: pncp ${pncp1.length}, compras ${compras.length} (${compras.filter(c=>c.controlePncp).length} com controle), tce ${tce.length}`)

async function salvarPncp(instante, lista) {
  await db.query('select public.salvar_coleta_pncp($1,$2)', [instante, JSON.stringify(lista)])
}
async function pagina(fonte, referencia, itens) {
  const { rows: [c] } = await db.query(
    `insert into public.licitacao_coletas(fonte,referencia) values($1,$2) returning id,cursor`, [fonte, referencia])
  const { rows: [r] } = await db.query('select public.confirmar_pagina_licitacoes($1,$2,null,$3) ok', [c.id, c.cursor, JSON.stringify(itens)])
  assert.equal(r.ok, true)
}

// Garante conciliação: um registro do Compras com o controle de um item PNCP.
const alvo = pncp1[0]
const conciliado = { ...mapaCompras({ idCompra: 'T-CONC', objetoCompra: alvo.objeto + ' (compras)', numeroControlePNCP: alvo.id,
  unidadeOrgaoMunicipioNome: 'Niterói', orgaoEntidadeRazaoSocial: 'ORG', modalidadeNome: 'Pregão', dataPublicacaoPncp: '2026-12-01T10:00:00', valorTotalEstimado: '1234.50' }) }
const semControle = mapaCompras({ idCompra: 'T-MUDA', objetoCompra: 'Reforma de escola', numeroControlePNCP: null,
  unidadeOrgaoMunicipioNome: 'Volta Redonda', orgaoEntidadeRazaoSocial: 'PREF', modalidadeNome: 'Concorrência', dataPublicacaoPncp: '2026-12-02T09:30:00', valorTotalEstimado: 500000 })

await salvarPncp('2026-12-10T10:00:00Z', pncp1)
await pagina('Compras.gov.br', '2026-12-10', [...compras, conciliado, semControle])
await pagina('TCE-RJ', '2026-12-10', tce)

// Evidência de execução na versão vigente de um PNCP e numa versão que será superada.
const comEvid = pncp1[1], superada = pncp1[2]
for (const [item, municipio] of [[comEvid, 3303302], [superada, 3304557]]) {
  await db.query(`insert into public.licitacao_execucao_municipios(fonte,identificador,observada_em,codigo_ibge,documento,url_documento,trecho,pagina,verificado_em)
    values('PNCP',$1,'2026-12-10T10:00:00Z',$2,'Edital','https://pncp.gov.br/x','trecho',2,now())`, [item.id, municipio])
}

const consultas = {
  catalogo: 'select * from %s.%scatalogo order by chave',
  consulta: 'select * from %s.%sconsulta order by chave',
  fontes_revisao: 'select * from %s.%sfontes_revisao order by fonte, identificador',
  evidencias: 'select * from %s.%sevidencias_execucao order by chave, fonte, identificador, codigo_ibge',
}
async function comparar(etapa) {
  for (const [nome, sql] of Object.entries(consultas)) {
    const a = (await db.query(sql.replace('%s', 'public').replace('%s', 'licitacao_'))).rows
    const b = (await db.query(sql.replace('%s', 'ref').replace('%s', ''))).rows
    assert.deepEqual(a, b, `${etapa}: ${nome} divergiu`)
    console.log(`  ${etapa} · ${nome}: ${a.length} linhas idênticas`)
  }
}

const indicadoresAntes = (await db.query('select * from public.indicadores_licitacoes() order by 1,2')).rows
await comparar('antes da 0031 (sanidade)')

// ── Aplica 0031 ─────────────────────────────────────────────────────────────
const t0 = Date.now()
await db.exec(mig('0031_licitacao_oportunidades.sql'))
console.log(`0031 aplicada em ${Date.now() - t0} ms`)
await comparar('após 0031')
assert.deepEqual((await db.query('select * from public.indicadores_licitacoes() order by 1,2')).rows, indicadoresAntes)
console.log('  indicadores idênticos')

// ── Novas coletas depois da migração ────────────────────────────────────────
const pncp2 = pncp1.slice(3).map((o, i) => i === 0 ? { ...o, objeto: o.objeto + ' — RETIFICADO' } : o)
pncp2.push({ ...pncp1[5], id: '12345678000190-1-000099/2026', objeto: 'Pavimentação asfáltica e drenagem', prazo: '2026-12-30T08:00:00' })
pncp2.push({ ...superada, valor: 999 }) // nova versão da que tinha evidência
await salvarPncp('2026-12-11T10:00:00Z', pncp2)
await pagina('Compras.gov.br', '2026-12-11', [{ ...semControle, controlePncp: pncp1[4].id }]) // ganha controle → muda de chave
await pagina('TCE-RJ', '2026-12-11', tce) // repetição idêntica, sem novas versões
await comparar('após novas coletas')

const { rows: checagens } = await db.query(`
  select
    (select count(*) from public.licitacao_oportunidades where chave = 'Compras.gov.br:T-MUDA')::int as chave_antiga,
    (select fontes from public.licitacao_oportunidades where chave = $1) as fontes_conciliadas,
    (select primeira_observacao from public.licitacao_oportunidades where chave = '12345678000190-1-000099/2026') as primeira_nova,
    (select primeira_observacao from public.licitacao_oportunidades where chave = $2) as primeira_antiga,
    (select count(*) from public.licitacao_oportunidades where 'PNCP' = any(fontes) and encerramento_em is null)::int as pncp_sem_prazo,
    (select count(*) from public.licitacao_oportunidades where 'TCE-RJ' = any(fontes) and dados->>'publicada' is not null and publicada_em is null)::int as tce_data_invalida,
    (select valor_estimado from public.licitacao_oportunidades where chave = $1) as valor_texto,
    (select count(*) from public.licitacao_oportunidades where busca @@ websearch_to_tsquery('portuguese', public.licitacao_sem_acento('pavimentação drenagem')))::int as busca_texto,
    (select count(*) from public.licitacao_oportunidades)::int as total,
    (select count(*) from public.licitacao_fonte_atual)::int as fontes_atuais`, [alvo.id, pncp1[3].id])
console.log('checagens', checagens[0])
const c = checagens[0]
assert.equal(c.chave_antiga, 0)
assert.deepEqual(c.fontes_conciliadas, ['Compras.gov.br', 'PNCP'])
assert.equal(new Date(c.primeira_nova).toISOString(), '2026-12-11T10:00:00.000Z')
assert.equal(new Date(c.primeira_antiga).toISOString(), '2026-12-10T10:00:00.000Z')
assert.equal(c.pncp_sem_prazo, 0)
assert.equal(c.tce_data_invalida, 0)
assert.equal(Number(c.valor_texto), 1234.5) // valor em texto vindo do Compras.gov.br
assert.ok(c.busca_texto >= 1)

// Datas sem fuso interpretadas em Brasília.
const { rows: [dt] } = await db.query(`select public.licitacao_instante('2026-12-14T08:00:00') a, public.licitacao_instante('2026-02-30') b,
  public.licitacao_instante('lixo') c, public.licitacao_instante('2026-08-10') d`)
assert.equal(dt.a.toISOString(), '2026-12-14T11:00:00.000Z'); assert.equal(dt.b, null); assert.equal(dt.c, null)
assert.equal(dt.d.toISOString(), '2026-08-10T03:00:00.000Z')
console.log('  datas e fuso conferidos')

// ── Permissões ──────────────────────────────────────────────────────────────
async function comoUsuario(sub, papel = 'authenticated') {
  await db.exec(`set role ${papel}; select set_config('request.jwt.claim.sub', '${sub}', false);`)
  try {
    const consulta = (await db.query('select count(*)::int n from public.licitacao_consulta')).rows[0].n
    const tabela = (await db.query('select count(*)::int n from public.licitacao_oportunidades')).rows[0].n
    return { consulta, tabela }
  } catch (e) { return { erro: e.message } } finally { await db.exec('reset role') }
}
const admin = await comoUsuario('00000000-0000-0000-0000-000000000001')
const semPerfil = await comoUsuario('00000000-0000-0000-0000-000000000002')
const anonimo = await comoUsuario('', 'anon')
console.log('permissões', { admin, semPerfil, anonimo })
assert.equal(admin.consulta, c.total); assert.equal(admin.tabela, c.total)
assert.deepEqual(semPerfil, { consulta: 0, tabela: 0 })
assert.ok(anonimo.erro)
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);`)
await assert.rejects(db.query(`insert into public.licitacao_oportunidades(chave,fontes,dados,atualizada,primeira_observacao,busca) values('x','{}','{}',now(),now(),'')`))
await assert.rejects(db.query(`select public.licitacao_recalcular_oportunidades(array['x'])`))
await db.exec('reset role')
console.log('  escrita bloqueada para usuário autenticado')

// Gravação pelo papel do robô (cron com service_role).
await db.exec('set role service_role')
await salvarPncp('2026-12-12T10:00:00Z', [...pncp2, { ...pncp1[6], id: '12345678000190-1-000100/2026', objeto: 'Recapeamento pelo robô' }])
await db.exec('reset role')
assert.equal((await db.query(`select count(*)::int n from public.licitacao_oportunidades where chave='12345678000190-1-000100/2026'`)).rows[0].n, 1)
await comparar('após coleta como service_role')

// ── Volume: histórico com muitas versões ────────────────────────────────────
await db.exec(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados)
  select 'TCE-RJ', 'vol'||i, timestamptz '2026-01-01' + (v||' days')::interval,
    jsonb_build_object('id','vol'||i,'objeto','Obra '||i||' versão '||v,'municipio','NITEROI','modalidade','CONCORRÊNCIA','publicada','2026-03-01','valor',i)
  from generate_series(1,4000) i, generate_series(1,5) v`)
for (const [rotulo, sql] of [['nova', 'select count(*) from public.licitacao_consulta'], ['antiga', 'select count(*) from ref.consulta']]) {
  const t = performance.now(); await db.query(sql); await db.query(sql)
  console.log(`  contagem do catálogo (${rotulo}) com 20 mil versões extras: ${((performance.now() - t) / 2).toFixed(0)} ms`)
}
await comparar('após carga de volume')

// ── Reversão e reaplicação ──────────────────────────────────────────────────
await db.exec(down)
await comparar('após reversão (.down)')
await db.exec(mig('0031_licitacao_oportunidades.sql'))
await comparar('após reaplicar 0031')
console.log('OK — todos os testes passaram')
