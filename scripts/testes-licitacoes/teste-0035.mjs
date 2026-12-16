// Teste do item 2.006: um filtro comum para catálogo, indicadores e monitor.
// Uso: copie esta pasta para um diretório temporário com PGlite e o dados.json do teste-0031:
//   node teste-0035.mjs C:/Projetos/TyronGestão
// Os dados são os registros reais em cache, gravados pelos coletores do projeto.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, clienteAnterior0036, simularFontes,
  comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const importar = carregarTs(repo)
const { sincronizarFonte } = await importar('src/lib/coletasComplementares.ts')
const F = await importar('src/lib/licitacaoFiltros.ts')

const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql'])
simularFontes(D)
for (const fonte of ['PNCP', 'Compras.gov.br', 'TCE-RJ'])
  assert.equal((await sincronizarFonte(clienteAnterior0036(db), fonte, '2026-12-12')).estado, 'concluída')

const como = (sub, fn, papel = 'authenticated') => comoUsuario(db, sub, papel, fn)
const linhas = async (sql, p) => (await db.query(sql, p)).rows
const ordenarIndicadores = r => [...r].sort((a, b) => `${a.dimensao}|${a.rotulo}`.localeCompare(`${b.dimensao}|${b.rotulo}`))

// Estado anterior, pelas funções em produção (0021 e 0033).
const indicadoresAntes = await como(ADMIN, () => linhas('select * from public.indicadores_licitacoes()'))
const monitorAntes = await como(ADMIN, async () => (await linhas('select public.licitacao_monitor_pncp() m'))[0].m)
const consultaAntes = await como(ADMIN, () => linhas('select * from public.licitacao_consulta order by chave'))

// ── Aplica 0035 ─────────────────────────────────────────────────────────────
await db.exec(migracao(repo, '0035_licitacao_filtro_comum.sql'))
const filtrar = (f, sub = ADMIN) => como(sub, () => linhas('select * from public.licitacao_filtrar($1) order by chave', [JSON.stringify(f)]))
const indicadores = (f, sub = ADMIN) => como(sub, () => linhas('select * from public.indicadores_licitacoes($1)', [JSON.stringify(f)]))
const monitor = (f, sub = ADMIN) => como(sub, async () => (await linhas('select public.licitacao_monitor_pncp($1) m', [JSON.stringify(f)]))[0].m)

// Sem filtro, as três telas devolvem exatamente o que devolviam antes.
assert.deepEqual(await filtrar({}), consultaAntes)
assert.deepEqual(ordenarIndicadores(await indicadores({})), ordenarIndicadores(indicadoresAntes))
assert.deepEqual(await monitor({}), monitorAntes)
console.log(`sem filtro: catálogo (${consultaAntes.length}), indicadores e monitor (${monitorAntes.oportunidades.length}) iguais aos de antes da 0035`)

// ── Catálogo: os filtros antigos dão o mesmo resultado ──────────────────────
const amostra = consultaAntes.find(r => r.localidade && r.modalidade && r.mes)
const casosCatalogo = [
  [{ fontes: ['PNCP'] }, r => r.fontes.includes('PNCP')],
  [{ fontes: ['TCE-RJ'] }, r => r.fontes.includes('TCE-RJ')],
  [{ fontes: ['PNCP', 'Compras.gov.br'] }, r => r.fontes.includes('PNCP') && r.fontes.includes('Compras.gov.br')],
  [{ localidade: amostra.localidade }, r => r.localidade === amostra.localidade],
  [{ modalidade: amostra.modalidade }, r => r.modalidade === amostra.modalidade],
  [{ mes: amostra.mes }, r => r.mes === amostra.mes],
  [{ localidade: amostra.localidade, mes: amostra.mes }, r => r.localidade === amostra.localidade && r.mes === amostra.mes],
]
for (const [f, regra] of casosCatalogo) {
  const esperado = consultaAntes.filter(regra)
  assert.deepEqual(await filtrar(f), esperado, JSON.stringify(f))
  // O cache real não tem certame em duas fontes; a combinação vazia também precisa bater.
  if (!f.fontes || f.fontes.length === 1) assert.ok(esperado.length > 0, 'caso sem dados: ' + JSON.stringify(f))
}
console.log(`catálogo: ${casosCatalogo.length} combinações de fonte, localidade, modalidade e mês iguais às consultas antigas`)

// Busca no objeto: a antiga diferenciava acentos; a nova encontra tudo o que a antiga encontrava e mais.
for (const termo of ['pavimenta', 'Obra', 'reforma', 'manutenção']) {
  const antiga = consultaAntes.filter(r => (r.dados.objeto ?? '').toLowerCase().includes(termo.toLowerCase())).map(r => r.chave)
  const nova = (await filtrar({ termos: [termo] })).map(r => r.chave)
  assert.ok(antiga.every(c => nova.includes(c)), termo)
  const semAcento = (await filtrar({ termos: [termo.normalize('NFD').replace(/\p{Diacritic}/gu, '')] })).map(r => r.chave)
  assert.deepEqual(semAcento, nova, 'acento em ' + termo)
}
console.log('busca no objeto: inclui todos os resultados antigos e ignora acentos e maiúsculas')

// ── Indicadores coerentes com a listagem para o mesmo filtro ────────────────
for (const [f] of [...casosCatalogo, [{ termos: ['obra', 'reforma'], abertas: true }], [{ ufs: ['RJ'], esferas: ['M'] }]]) {
  const lista = await filtrar(f)
  const ind = await indicadores(f)
  assert.equal(Number(ind.find(i => i.dimensao === 'total').quantidade), lista.length, JSON.stringify(f))
  for (const i of ind.filter(i => i.dimensao !== 'total')) {
    const n = lista.filter(r => i.dimensao === 'fonte' ? r.fontes.includes(i.rotulo) : r[i.dimensao] === i.rotulo).length
    assert.equal(Number(i.quantidade), n, `${JSON.stringify(f)} ${i.dimensao}=${i.rotulo}`)
    // A barra do dashboard abre o catálogo com o filtro + o recorte; o total confere.
    const recorte = i.dimensao === 'fonte' ? { fontes: [...new Set([...(f.fontes ?? []), i.rotulo])] } : { [i.dimensao]: i.rotulo }
    assert.equal((await filtrar({ ...f, ...recorte })).length, n, 'clique em ' + i.rotulo)
  }
}
console.log('indicadores: total e cada barra batem com a listagem e com o catálogo aberto pelo clique')

// ── Monitor: o filtro no banco reproduz o filtro que rodava no navegador ────
const normalizar = t => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
function filtroAntigo(lista, { termos = '', cidade = '', orgao = '', minimo = '' }) {
  const ts = termos.split(',').map(normalizar).filter(Boolean)
  const cs = cidade.split(',').map(normalizar).filter(Boolean)
  const os = orgao.split(',').map(normalizar).filter(Boolean)
  return lista.filter(item =>
    (!cs.length || cs.some(c => normalizar(item.municipio).includes(c))) &&
    (!os.length || os.some(o => normalizar(item.orgao).includes(o) || o.replace(/\D/g, '') === item.cnpj)) &&
    (!ts.length || ts.some(t => normalizar(item.objeto).includes(t))) &&
    (!Number(minimo) || (item.valor ?? 0) >= Number(minimo)))
}
const todas = monitorAntes.oportunidades
const comCnpj = todas.find(o => o.cnpj)
const casosMonitor = [
  { termos: 'pavimentação, drenagem, reforma' },
  { termos: 'OBRA' },
  { cidade: 'niteroi, Maricá' },
  { cidade: todas[0].municipio },
  { orgao: 'prefeitura' },
  { orgao: comCnpj.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') },
  { minimo: '100000' },
  { minimo: '0' },
  { termos: 'obra, serviço', cidade: todas[0].municipio, minimo: '50000' },
  { termos: ' , ,' },
]
for (const tela of casosMonitor) {
  // Exatamente o que a tela faz: lerFiltro sobre os campos digitados.
  const f = F.filtroParaBanco(F.lerFiltro({ busca: tela.termos, municipio: tela.cidade, orgao: tela.orgao, valorMin: tela.minimo }))
  const novo = (await monitor(f)).oportunidades
  assert.deepEqual(novo.map(o => o.id), filtroAntigo(todas, tela).map(o => o.id), JSON.stringify(tela))
}
console.log(`monitor: ${casosMonitor.length} combinações de termos, municípios, órgãos/CNPJ e valor iguais ao filtro do navegador`)

// Pela rota: a URL gerada pela tela chega ao banco com o mesmo filtro.
const url = F.filtroParaParams(F.lerFiltro({ busca: 'obra, reforma', municipio: todas[0].municipio, valorMin: '1000' }))
assert.deepEqual(F.lerFiltro(url), F.lerFiltro({ busca: 'obra, reforma', municipio: todas[0].municipio, valorMin: '1000' }))
console.log('URL: lerFiltro(filtroParaParams(f)) devolve o mesmo filtro')

// ── Campos novos do filtro comum ────────────────────────────────────────────
const brasilia = t => new Date(Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/.test(t) ? t : t + '-03:00') - 3 * 3600e3).toISOString().slice(0, 10)
const comPrazo = consultaAntes.filter(r => r.dados.prazo)
const dia = brasilia(comPrazo[0].dados.prazo)
const prazoNoDia = await filtrar({ prazoDe: dia, prazoAte: dia })
const oportunidades = await linhas('select chave, encerramento_em, publicada_em, valor_estimado, situacao_id, uf, esfera from public.licitacao_oportunidades')
const porChave = Object.fromEntries(oportunidades.map(o => [o.chave, o]))
assert.ok(prazoNoDia.length > 0)
assert.deepEqual(prazoNoDia.map(r => r.chave),
  oportunidades.filter(o => o.encerramento_em && brasilia(o.encerramento_em) === dia).map(o => o.chave).sort())
const pubDia = brasilia(oportunidades.find(o => o.publicada_em).publicada_em)
assert.deepEqual((await filtrar({ publicadaDe: pubDia, publicadaAte: pubDia })).map(r => r.chave),
  oportunidades.filter(o => o.publicada_em && brasilia(o.publicada_em) === pubDia).map(o => o.chave).sort())
console.log(`datas: prazo em ${dia} e publicação em ${pubDia} contados pelo dia de Brasília`)

const faixa = await filtrar({ valorMin: 100000, valorMax: 1000000 })
assert.ok(faixa.length > 0 && faixa.every(r => Number(porChave[r.chave].valor_estimado) >= 100000 && Number(porChave[r.chave].valor_estimado) <= 1000000))
const naoDivulgadas = await filtrar({ situacoes: [2, 3, 4] })
assert.ok(naoDivulgadas.length > 0 && naoDivulgadas.every(r => [2, 3, 4].includes(porChave[r.chave].situacao_id)))
const abertas = await filtrar({ abertas: true })
assert.ok(abertas.length > 0 && abertas.every(r => Date.parse(porChave[r.chave].encerramento_em) > Date.now()))
const municipais = await filtrar({ ufs: ['RJ'], esferas: ['M'] })
assert.ok(municipais.length > 0 && municipais.every(r => porChave[r.chave].uf === 'RJ' && porChave[r.chave].esfera === 'M'))
console.log(`faixa de valor (${faixa.length}), situação (${naoDivulgadas.length}), prazo aberto (${abertas.length}) e UF+esfera (${municipais.length}) conferidos`)

// Favoritos: cada pessoa vê os seus.
const [fav1, fav2] = consultaAntes.map(r => r.chave)
await como(ADMIN, () => db.query(`insert into public.licitacao_favoritos(chave) values ($1), ($2)`, [fav1, fav2]))
assert.deepEqual((await filtrar({ favoritos: true })).map(r => r.chave), [fav1, fav2].sort())
assert.equal(Number((await indicadores({ favoritos: true })).find(i => i.dimensao === 'total').quantidade), 2)
const GESTOR = '00000000-0000-0000-0000-000000000003'
await db.exec(`insert into auth.users values ('${GESTOR}','gestor@x'); insert into public.profiles values ('${GESTOR}','gestor');`)
assert.deepEqual(await filtrar({ favoritos: true }, GESTOR), [])
assert.equal((await filtrar({}, GESTOR)).length, consultaAntes.length)
console.log('favoritos: só os de quem consulta, também nos indicadores')

// ── Validação: filtro malformado é recusado, não ignorado ──────────────────
for (const f of [{ desconhecido: 1 }, { termos: [] }, { termos: 'obra' }, { termos: [''] }, { fontes: [1] }, { mes: '2026-13' },
  { valorMin: -1 }, { valorMin: '10' }, { abertas: 'sim' }, { situacoes: [10] }, { prazoDe: '2026-02-30' }, { localidade: '' }, []]) {
  await assert.rejects(filtrar(f), /Filtro inválido|invalid input|out of range/, JSON.stringify(f))
  await assert.rejects(como(ADMIN, () => db.query('select public.licitacao_monitor_pncp($1)', [JSON.stringify(f)])), undefined, JSON.stringify(f))
}
// No TypeScript, valores inválidos da URL são descartados antes de chegar ao banco.
assert.deepEqual(F.lerFiltro({ fonte: 'Outra', mes: '2026-13', valorMin: '-5', uf: 'Rio', esfera: 'X', situacao: '0,10', prazoDe: '2026-02-30', abertas: 'sim' }), {})
assert.deepEqual(F.lerFiltro({ busca: ' obra ,  obra, reforma ', uf: 'rj', situacao: '2,2,3' }), { termos: ['obra', 'reforma'], ufs: ['RJ'], situacoes: [2, 3] })
console.log('validação: 13 formas de filtro malformado recusadas no banco; URL inválida vira filtro vazio')

// ── Permissões ──────────────────────────────────────────────────────────────
assert.deepEqual(await filtrar({}, SEM_PERFIL), [])
assert.equal(Number((await indicadores({}, SEM_PERFIL)).find(i => i.dimensao === 'total').quantidade), 0)
assert.deepEqual((await monitor({}, SEM_PERFIL)).oportunidades, [])
for (const sql of ['select * from public.licitacao_filtrar()', 'select * from public.indicadores_licitacoes()', 'select public.licitacao_monitor_pncp()'])
  await assert.rejects(como('', () => db.query(sql), 'anon'), /permission denied/)
console.log('permissões: sem perfil recebe vazio; anônimo negado nas três funções')

// ── Desempenho com volume (≈20 mil oportunidades) ───────────────────────────
await db.exec(`insert into public.licitacao_oportunidades (chave, fontes, dados, atualizada, primeira_observacao, objeto, orgao, uf, esfera, encerramento_em, valor_estimado, busca)
  select 'V-' || g, array['PNCP'], jsonb_build_object('municipio', 'Município ' || (g % 92), 'objeto', 'Serviço de obra ' || g),
    now(), now(), 'Serviço de obra número ' || g, 'Prefeitura ' || (g % 92), 'RJ', 'M', now() + (g % 90) * interval '1 day', g * 10, to_tsvector('portuguese', 'obra')
  from generate_series(1, 20000) g`)
for (const [nome, sql] of [['monitor com termos e município', `select public.licitacao_monitor_pncp('{"termos":["obra","reforma"],"municipios":["Município 7"]}')`],
  ['catálogo filtrado, 1ª página', `select * from public.licitacao_filtrar('{"termos":["obra"],"abertas":true}') order by atualizada desc, chave limit 26`],
  ['indicadores filtrados', `select * from public.indicadores_licitacoes('{"termos":["obra"]}')`],
  // Referências: caminhos sem filtro, como as telas já faziam antes da 0035.
  ['referência: monitor sem filtro', `select public.licitacao_monitor_pncp('{}')`],
  ['referência: 1ª página da visão do catálogo', `select * from public.licitacao_consulta order by atualizada desc, chave limit 26`],
  ['referência: indicadores sem filtro', `select * from public.indicadores_licitacoes('{}')`]]) {
  const t = performance.now()
  await como(ADMIN, () => db.query(sql))
  console.log(`  volume: ${nome} em ${Math.round(performance.now() - t)} ms`)
}
await db.exec(`delete from public.licitacao_oportunidades where chave like 'V-%'`)

// ── Reversão e reaplicação ──────────────────────────────────────────────────
await db.exec(migracao(repo, '0035_licitacao_filtro_comum.down.sql'))
assert.deepEqual(ordenarIndicadores(await como(ADMIN, () => linhas('select * from public.indicadores_licitacoes()'))), ordenarIndicadores(indicadoresAntes))
assert.deepEqual(await como(ADMIN, async () => (await linhas('select public.licitacao_monitor_pncp() m'))[0].m), monitorAntes)
await assert.rejects(db.query(`select public.licitacao_filtrar('{}')`))
await db.exec(migracao(repo, '0035_licitacao_filtro_comum.sql'))
assert.deepEqual(await monitor({}), monitorAntes)
console.log('reversão devolve as funções de antes; reaplicação conferida')
console.log('OK — todos os testes passaram')
