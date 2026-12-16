// Teste da 0049 (mapa por município: 1.058, 2.074–2.076, 2.078).
// Uso: node teste-0049.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql', '0046_licitacao_filtros_completos.sql'])
const OBS = '2026-12-10T10:00:00Z'
const codigo = async nome => (await db.query(`select codigo_ibge from public.licitacao_municipios where nome=$1`, [nome])).rows[0].codigo_ibge
const [NITEROI, RESENDE, PETROPOLIS, TRAJANO, PARATY] = [await codigo('Niterói'), await codigo('Resende'), await codigo('Petrópolis'), await codigo('Trajano de Moraes'), await codigo('Paraty')]

// a: unidade com código do IBGE (Niterói) · b: unidade só com o nome (Resende) · c: execução confirmada em Petrópolis e Niterói,
// unidade em Resende · d e g: TCE-RJ, ente com grafia antiga · e: TCE-RJ do governo do estado (sem município) · f: unidade em São Paulo.
const itens = {
  a: { objeto: 'Reforma da escola', ibge: NITEROI, uf: 'RJ', unidade: 'Niterói', ente: null, valor: 100, aberta: true, orgao: 'PREFEITURA NITEROI', cnpj: '11111111000111' },
  b: { objeto: 'Pavimentação', ibge: null, uf: 'RJ', unidade: '  RESENDE ', ente: null, valor: null, aberta: false, orgao: 'PREFEITURA RESENDE', cnpj: null },
  c: { objeto: 'Obra de drenagem', ibge: RESENDE, uf: 'RJ', unidade: 'Resende', ente: null, valor: 50, aberta: true, orgao: 'DER', cnpj: '22222222000122' },
  d: { objeto: 'Reforma de praça', ibge: null, uf: null, unidade: null, ente: 'TRAJANO DE MORAIS', valor: 30, aberta: false, orgao: 'PREFEITURA TRAJANO', cnpj: null },
  g: { objeto: 'Cais', ibge: null, uf: null, unidade: null, ente: ' PARATI ', valor: null, aberta: false, orgao: 'PREFEITURA PARATY', cnpj: null },
  e: { objeto: 'Obra estadual', ibge: null, uf: null, unidade: null, ente: 'ESTADO DO RIO DE JANEIRO', valor: 70, aberta: true, orgao: 'SEOBRAS', cnpj: null },
  f: { objeto: 'Obra federal', ibge: 3550308, uf: 'SP', unidade: 'São Paulo', ente: null, valor: 10, aberta: true, orgao: 'MINISTERIO', cnpj: '33333333000133' },
}
for (const [id, i] of Object.entries(itens)) {
  await db.query(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados) values ('PNCP',$1,$2,$3)`,
    [id, OBS, { id, objeto: i.objeto, municipio: 'X', modalidade: 'PREGÃO', publicada: '2026-12-01' }])
  await db.query(`update public.licitacao_oportunidades set unidade_ibge=$2, uf=$3, municipio_unidade=$4, ente_informante=$5, valor_estimado=$6,
    encerramento_em = now() + case when $7 then interval '5 days' else interval '-5 days' end, orgao=$8, orgao_cnpj=$9 where chave=$1`,
    [id, i.ibge, i.uf, i.unidade, i.ente, i.valor, i.aberta, i.orgao, i.cnpj])
}
for (const ibge of [PETROPOLIS, NITEROI])
  await db.query(`insert into public.licitacao_execucao_municipios(fonte,identificador,observada_em,codigo_ibge,documento,url_documento,trecho,pagina,verificado_em)
    values('PNCP','c',$1,$2,'Edital','https://pncp.gov.br/x','trecho',2,now())`, [OBS, ibge])

const chaves = async (filtro, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select chave from public.licitacao_oportunidades_filtradas($1) order by chave', [filtro]))).rows.map(r => r.chave)
const ANTIGOS = [{}, { termos: ['reforma'] }, { regioes: [3301] }, { execucao: ['petropolis'] }, { abertas: true }, { ufs: ['SP'] }, { valorMin: 40 }]
const antes = []; for (const f of ANTIGOS) antes.push(await chaves(f))

const subir = () => db.exec(migracao(repo, '0049_licitacao_mapa.sql'))
await subir(); await subir()
for (const [i, f] of ANTIGOS.entries()) assert.deepEqual(await chaves(f), antes[i], JSON.stringify(f))
console.log('aplicação repetível; filtros antigos devolvem o mesmo que antes')


const locais = (await comoUsuario(db, ADMIN, 'authenticated', () => db.query('select chave, codigo_ibge, origem from public.licitacao_locais order by chave, codigo_ibge'))).rows
  .map(r => `${r.chave}:${r.codigo_ibge}:${r.origem}`)
assert.deepEqual(locais, [`a:${NITEROI}:unidade`, `b:${RESENDE}:unidade`, ...[`c:${NITEROI}:execucao`, `c:${PETROPOLIS}:execucao`].sort(),
  `d:${TRAJANO}:ente`, 'f:3550308:unidade', `g:${PARATY}:ente`])
console.log('município: execução confirmada primeiro (a unidade de "c" não conta), unidade pelo código ou pelo nome (sem acento, caixa e espaços), ente do TCE-RJ com grafias antigas; governo do estado fica sem município')

assert.deepEqual(await chaves({ locais: [NITEROI] }), ['a', 'c'])
assert.deepEqual(await chaves({ locais: [RESENDE] }), ['b'])
assert.deepEqual(await chaves({ locais: [PETROPOLIS, TRAJANO] }), ['c', 'd'])
assert.deepEqual(await chaves({ locais: [NITEROI], termos: ['drenagem'] }), ['c'])
assert.deepEqual(await chaves({ locais: [3550308] }), ['f'])
assert.deepEqual(await chaves({ locais: [NITEROI] }, SEM_PERFIL), [])
for (const invalido of [{ locais: [] }, { locais: ['3303302'] }, { locais: [33] }, { locais: [3303302.5] }, { locais: 3303302 }, { locais: [9999999] }])
  await assert.rejects(chaves(invalido), /inválid/i, JSON.stringify(invalido))
console.log('filtro "locais" abre a lista do município com a mesma regra, combina com os outros, valida códigos')

const mapa = async (filtro, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select public.licitacao_mapa($1) m', [filtro]))).rows[0].m
const m = await mapa({})
assert.equal(m.total, 7); assert.equal(Number(m.valor), 260); assert.equal(m.abertas, 4)
assert.equal(m.noRj, 5); assert.equal(m.semLocal, 1)
assert.deepEqual(m.foraRj, [{ uf: 'SP', quantidade: 1 }])
const por = Object.fromEntries(m.municipios.map(x => [x.codigo, x]))
assert.deepEqual(m.municipios.map(x => x.codigo)[0], NITEROI)   // maior quantidade primeiro
assert.deepEqual(por[NITEROI], { codigo: NITEROI, quantidade: 2, abertas: 2, valor: 150, valorAbertas: 150, semValor: 0, execucao: 1, unidade: 1, ente: 0,
  orgaos: [{ orgao: 'DER', quantidade: 1 }, { orgao: 'PREFEITURA NITEROI', quantidade: 1 }] })
assert.deepEqual([por[RESENDE].quantidade, por[RESENDE].valor, por[RESENDE].semValor, por[RESENDE].abertas], [1, 0, 1, 0])
assert.deepEqual([por[PETROPOLIS].quantidade, por[PETROPOLIS].execucao, por[TRAJANO].ente], [1, 1, 1])
assert.equal(Object.keys(por).length, 5)
console.log('mapa: totais contam cada licitação uma vez; por município soma quantidade, abertas, valor, sem valor, origem e 3 órgãos principais; fora do RJ por UF; sem município à parte')

const filtrado = await mapa({ abertas: true })
assert.deepEqual([filtrado.total, filtrado.noRj, filtrado.semLocal, filtrado.municipios.length], [4, 2, 1, 2])
assert.deepEqual(await mapa({ locais: [TRAJANO] }).then(x => [x.total, x.municipios.map(y => y.codigo)]), [1, [TRAJANO]])
const vazio = await mapa({}, SEM_PERFIL)
assert.deepEqual([vazio.total, vazio.municipios, vazio.foraRj], [0, [], []])
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query('select public.licitacao_mapa($1)', [{}])), /permission denied/)
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query('select * from public.licitacao_locais')), /permission denied/)
console.log('mapa com o filtro comum; sem perfil vê vazio; anônimo recusado')

// A tela: a URL ?local= chega ao banco e aparece com o nome do município.
const F = await carregarTs(repo)('src/lib/licitacaoFiltros.ts')
const lido = F.lerFiltro(new URLSearchParams(`local=${NITEROI},${PETROPOLIS},abc,123,${NITEROI}&busca=obra`))
assert.deepEqual(lido, { termos: ['obra'], locais: [NITEROI, PETROPOLIS] })
assert.deepEqual(F.lerFiltro(F.filtroParaParams(lido)), lido)
assert.deepEqual(F.lerFiltro({ local: [String(NITEROI), String(TRAJANO)] }), { locais: [NITEROI, TRAJANO] })
assert.ok(F.descreverFiltro(lido).includes('Município no mapa: Niterói, Petrópolis'))
assert.ok(F.descreverFiltro({ locais: [3550308] }).includes('Município no mapa: código 3550308'))
assert.deepEqual(await chaves(F.filtroParaBanco(lido)), ['c'])   // "Reforma da escola" não tem "obra"
console.log('tela: ?local= lido, validado, descrito pelo nome e aceito pelo banco')

// Desempenho com o volume real (cerca de 7 mil oportunidades, metade do TCE-RJ só com o nome do ente).
await db.exec(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados)
  select 'PNCP', 'v'||i, '${OBS}', jsonb_build_object('id','v'||i,'objeto','Obra '||i,'municipio','X','modalidade','PREGÃO','publicada','2026-12-01')
  from generate_series(1,7000) i`)
await db.exec(`update public.licitacao_oportunidades o set valor_estimado = 1000, encerramento_em = now() + interval '3 days',
    unidade_ibge = case when substr(chave,2)::int % 2 = 0 then m.codigo_ibge end, ente_informante = case when substr(chave,2)::int % 2 = 1 then upper(m.nome) end
  from (select codigo_ibge, nome, row_number() over (order by codigo_ibge) - 1 n from public.licitacao_municipios) m
  where o.chave like 'v%' and m.n = substr(o.chave,2)::int % 92`)
const medir = async (rotulo, sql, p) => {
  const t = []; for (let i = 0; i < 5; i++) { const t0 = performance.now(); await comoUsuario(db, ADMIN, 'authenticated', () => db.query(sql, p)); t.push(performance.now() - t0) }
  t.sort((x, y) => x - y); return `${rotulo} ${t[2].toFixed(0)} ms`
}
const grande = await mapa({})
assert.equal(grande.noRj, 7005); assert.equal(grande.municipios.length, 92)
console.log('desempenho (PGlite, 7 mil):', await medir('mapa', 'select public.licitacao_mapa($1)', [{}]), '·',
  await medir('mapa engenharia', 'select public.licitacao_mapa($1)', [{ termos: ['obra', 'reforma'] }]), '·',
  await medir('lista de um município', 'select count(*) from public.licitacao_oportunidades_filtradas($1)', [{ locais: [NITEROI] }]))

// Reversão: volta às funções da 0046; a chave nova passa a ser desconhecida.
await db.exec(migracao(repo, '0049_licitacao_mapa.down.sql'))
await db.exec(migracao(repo, '0049_licitacao_mapa.down.sql'))
await assert.rejects(chaves({ locais: [NITEROI] }), /chave desconhecida/)
for (const t of ['licitacao_locais']) assert.equal((await db.query(`select to_regclass('public.${t}') t`)).rows[0].t, null)
assert.equal((await db.query(`select count(*)::int n from pg_proc where proname = 'licitacao_mapa'`)).rows[0].n, 0)
assert.deepEqual(await chaves({ regioes: [3303] }), ['c'].concat((await chaves({ regioes: [3303] })).filter(c => c !== 'c')))
await subir()
assert.deepEqual((await chaves({ locais: [TRAJANO] })).filter(c => !c.startsWith('v')), ['d'])
console.log('reversão repetível e reaplicação')
console.log('OK — todos os testes passaram')
