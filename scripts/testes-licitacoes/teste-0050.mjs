// Teste da 0050 (sede da empresa e distância: 2.073, 2.077).
// Uso: node teste-0050.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0046_licitacao_filtros_completos.sql', '0049_licitacao_mapa.sql'])
await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-000000000003','g@x'); insert into public.profiles values ('00000000-0000-0000-0000-000000000003','gestor')`)
const GESTOR = '00000000-0000-0000-0000-000000000003'
const OBS = '2026-12-10T10:00:00Z'
// Rio de Janeiro (sede), Niterói, Petrópolis e Campos dos Goytacazes; centros do IBGE (o do Rio fica na Zona Oeste).
const itens = { rio: 3304557, nit: 3303302, pet: 3303906, cam: 3301009 }
for (const [id, ibge] of Object.entries(itens)) {
  await db.query(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados) values ('PNCP',$1,$2,$3)`,
    [id, OBS, { id, objeto: 'Obra ' + id, municipio: 'X', modalidade: 'PREGÃO', publicada: '2026-12-01' }])
  await db.query('update public.licitacao_oportunidades set unidade_ibge=$2, uf=$3 where chave=$1', [id, ibge, 'RJ'])
}
// "sem": TCE-RJ do governo do estado, sem município.
await db.query(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados) values ('PNCP','sem',$1,$2)`, [OBS, { id: 'sem', objeto: 'Obra sem', municipio: 'X', modalidade: 'PREGÃO', publicada: '2026-12-01' }])
await db.query(`update public.licitacao_oportunidades set ente_informante='ESTADO DO RIO DE JANEIRO' where chave='sem'`)

const chaves = async (filtro, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select chave from public.licitacao_oportunidades_filtradas($1) order by chave', [filtro]))).rows.map(r => r.chave)
const ANTIGOS = [{}, { termos: ['rio'] }, { locais: [3303302] }, { regioes: [3303] }]
const antes = []; for (const f of ANTIGOS) antes.push(await chaves(f))

const subir = () => db.exec(migracao(repo, '0050_licitacao_sede_raio.sql'))
await subir(); await subir()
for (const [i, f] of ANTIGOS.entries()) assert.deepEqual(await chaves(f), antes[i], JSON.stringify(f))
console.log('aplicação repetível; filtros antigos devolvem o mesmo que antes')

// Coordenadas dos municípios iguais às da malha do mapa (mesma fonte do IBGE).
const malha = JSON.parse(readFileSync(`${repo}/src/lib/malhaRj.json`, 'utf8'))
const banco = new Map((await db.query('select codigo_ibge, latitude::float8 lat, longitude::float8 lon from public.licitacao_municipios')).rows.map(r => [r.codigo_ibge, r]))
assert.equal(banco.size, 92)
for (const m of malha.municipios) assert.deepEqual([banco.get(m.codigo).lon, banco.get(m.codigo).lat], m.geo, m.nome)
console.log('centro dos 92 municípios no banco igual ao da malha do mapa')

const km = async (a, b) => Number((await db.query(`select public.licitacao_distancia_km(x.latitude, x.longitude, y.latitude, y.longitude) d
  from public.licitacao_municipios x, public.licitacao_municipios y where x.codigo_ibge=$1 and y.codigo_ibge=$2`, [a, b])).rows[0].d)
const [dNit, dPet, dCam] = [await km(itens.rio, itens.nit), await km(itens.rio, itens.pet), await km(itens.rio, itens.cam)]
assert.ok(dNit > 30 && dNit < 50, dNit); assert.ok(dPet > 55 && dPet < 80, dPet); assert.ok(dCam > 230 && dCam < 270, dCam)
assert.equal(await km(itens.rio, itens.rio), 0)
assert.equal(await km(itens.nit, itens.rio), dNit)
// A mesma conta em JavaScript, usada pela tela, dá o mesmo resultado.
const M = await carregarTs(repo)('src/lib/licitacaoMapa.ts')
const g = c => malha.municipios.find(m => m.codigo === c).geo
assert.equal(M.distanciaKm(g(itens.rio), g(itens.cam)), dCam)
console.log(`distância em linha reta: Rio–Niterói ${dNit} km, Rio–Petrópolis ${dPet} km, Rio–Campos ${dCam} km; simétrica; igual na tela`)

const sede = async (u = ADMIN) => (await comoUsuario(db, u, 'authenticated', () => db.query('select * from public.licitacao_sede'))).rows
const [s0] = await sede()
assert.deepEqual([s0.codigo_ibge, s0.origem, s0.fonte, Number(s0.latitude), Number(s0.longitude)], [3304557, 'municipio', null, banco.get(3304557).lat, banco.get(3304557).lon])
assert.match(s0.endereco, /Ator José Wilker, 600/)
assert.equal((await sede(GESTOR)).length, 1); assert.equal((await sede(SEM_PERFIL)).length, 0)
console.log('sede inicial: endereço do site, centro do município do Rio (IBGE), origem declarada; gestão lê, sem perfil não')

const alterar = (u, sql, p) => comoUsuario(db, u, 'authenticated', () => db.query(sql, p))
await alterar(ADMIN, `update public.licitacao_sede set latitude=-22.9744, longitude=-43.3925, origem='informada', fonte='Google Maps'`)
let [s1] = await sede()
assert.deepEqual([Number(s1.latitude), Number(s1.longitude), s1.origem, s1.fonte, s1.alterada_por], [-22.9744, -43.3925, 'informada', 'Google Maps', ADMIN])
await alterar(ADMIN, `update public.licitacao_sede set codigo_ibge=3303302, origem='municipio', latitude=-22, longitude=-43`)
;[s1] = await sede()
assert.deepEqual([Number(s1.latitude), Number(s1.longitude), s1.fonte], [banco.get(3303302).lat, banco.get(3303302).lon, null])   // centro de Niterói, não o digitado
for (const [sql, erro] of [
  [`update public.licitacao_sede set latitude=-43.39, longitude=-22.97, origem='informada', fonte='x y'`, /check/],   // trocadas
  [`update public.licitacao_sede set origem='informada', fonte=null`, /check/],
  [`update public.licitacao_sede set endereco='  '`, /check/],
  [`insert into public.licitacao_sede (id, endereco, codigo_ibge, latitude, longitude, origem) values (2,'Outra sede',3304557,-22.9,-43.2,'municipio')`, /check|permission/]])
  await assert.rejects(alterar(ADMIN, sql), erro, sql)
const n = (await alterar(GESTOR, `update public.licitacao_sede set endereco='Outro endereço qualquer'`)).affectedRows
assert.equal(n, 0); assert.match((await sede())[0].endereco, /Ator José Wilker/)
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query('select * from public.licitacao_sede')), /permission denied/)
console.log('admin informa coordenadas com a fonte ou volta ao centro do município; invertidas, sem fonte, vazio e segunda sede recusados; gestor não altera; anônimo recusado')

// Filtro por raio: a sede volta ao Rio (centro do município).
await alterar(ADMIN, `update public.licitacao_sede set codigo_ibge=3304557, origem='municipio'`)
assert.deepEqual(await chaves({ raioKm: 1 }), ['rio'])
assert.deepEqual(await chaves({ raioKm: 50 }), ['nit', 'rio'])
assert.deepEqual(await chaves({ raioKm: 100 }), ['nit', 'pet', 'rio'])
assert.deepEqual(await chaves({ raioKm: 1000 }), ['cam', 'nit', 'pet', 'rio'])   // "sem" município nunca entra
assert.deepEqual(await chaves({ raioKm: 100, termos: ['pet'] }), ['pet'])
assert.deepEqual(await chaves({ raioKm: 100 }, SEM_PERFIL), [])
for (const invalido of [{ raioKm: 0 }, { raioKm: 1001 }, { raioKm: '50' }, { raioKm: [50] }])
  await assert.rejects(chaves(invalido), /inválid/i, JSON.stringify(invalido))
const mapa = (await comoUsuario(db, ADMIN, 'authenticated', () => db.query('select public.licitacao_mapa($1) m', [{ raioKm: 50 }]))).rows[0].m
assert.deepEqual([mapa.total, mapa.municipios.map(x => x.codigo).sort()], [2, [3303302, 3304557]])
console.log('raio: só municípios com centro até a distância, combina com os outros filtros e com o mapa; sem município fica fora; valores inválidos recusados')

const F = await carregarTs(repo)('src/lib/licitacaoFiltros.ts')
assert.deepEqual(F.lerFiltro(new URLSearchParams('raio=50&busca=obra')), { termos: ['obra'], raioKm: 50 })
for (const r of ['0', '1001', '2.5', 'x']) assert.deepEqual(F.lerFiltro({ raio: r }), {}, r)
assert.deepEqual(F.lerFiltro(F.filtroParaParams({ raioKm: 100 })), { raioKm: 100 })
assert.ok(F.descreverFiltro({ raioKm: 25 }).includes('Até 25 km da sede'))
assert.deepEqual(await chaves(F.filtroParaBanco(F.lerFiltro({ raio: '50' }))), ['nit', 'rio'])
console.log('tela: ?raio= lido, validado, descrito e aceito pelo banco')

await db.exec(migracao(repo, '0050_licitacao_sede_raio.down.sql'))
await db.exec(migracao(repo, '0050_licitacao_sede_raio.down.sql'))
await assert.rejects(chaves({ raioKm: 50 }), /chave desconhecida/)
assert.deepEqual(await chaves({ locais: [3303302] }), ['nit'])
assert.equal((await db.query(`select to_regclass('public.licitacao_sede') t`)).rows[0].t, null)
assert.equal((await db.query(`select count(*)::int n from information_schema.columns where table_name='licitacao_municipios' and column_name in ('latitude','longitude')`)).rows[0].n, 0)
await subir()
assert.deepEqual(await chaves({ raioKm: 50 }), ['nit', 'rio'])
console.log('reversão repetível (volta à 0049) e reaplicação')
console.log('OK — todos os testes passaram')
