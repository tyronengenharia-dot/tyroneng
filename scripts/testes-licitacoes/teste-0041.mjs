// Teste do item 1.039: eventos de alteração (suspensão, revogação, anulação, reabertura, retificação)
// com o ato oficial lido do histórico do PNCP.
// Uso: copie esta pasta para um diretório temporário com PGlite, o dados.json do teste-0031,
// o atualizacoes.json do teste-0040 e o historicos.json (respostas reais de
// /orgaos/{cnpj}/compras/{ano}/{sequencial}/historico de três certames do RJ, lidas em 13/12/2026):
//   node teste-0041.mjs C:/Projetos/TyronGestão
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, cliente, simularFontes, comoUsuario, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const REAIS = JSON.parse(readFileSync('atualizacoes.json', 'utf8')).data
const HISTORICOS = JSON.parse(readFileSync('historicos.json', 'utf8'))
const carregar = carregarTs(repo)
const { sincronizarFonte } = await carregar('src/lib/coletasComplementares.ts')
const { escolherAto, controlePncp, completarAtosPncp } = await carregar('src/lib/licitacaoAtos.ts')
const ATE_0040 = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql']
const TODAS = [...ATE_0040, '0041_licitacao_eventos.sql']

// ── Comparação de versões ───────────────────────────────────────────────────
const unidade = await criarBanco(repo, TODAS)
const comparar = async (antes, depois, quando = '2026-12-07T12:00:00Z') => (await unidade.query(
  'select tipo, mudancas from public.licitacao_comparar_versoes($1, $2, $3)', [JSON.stringify(antes), JSON.stringify(depois), quando])).rows
const base = { situacaoId: 1, situacao: 'Divulgada no PNCP', prazo: '2026-12-10T10:00:00', abertura: '2026-12-01T08:00:00', valor: 1000, objeto: 'Reforma da escola municipal' }
const tipo = async (mudanca, quando) => (await comparar(base, { ...base, ...mudanca }, quando))[0]?.tipo ?? null
assert.equal(await tipo({ situacaoId: 4, situacao: 'Suspensa' }), 'suspensão')
assert.equal(await tipo({ situacaoId: 2, situacao: 'Revogada' }), 'revogação')
assert.equal(await tipo({ situacaoId: 3, situacao: 'Anulada' }), 'anulação')
assert.equal((await comparar({ ...base, situacaoId: 4 }, base))[0].tipo, 'reabertura')
assert.equal((await comparar({ ...base, situacaoId: 2 }, base))[0].tipo, 'reabertura')
assert.equal(await tipo({ prazo: '2026-12-17T10:00:00' }), 'retificação')
assert.equal(await tipo({ prazo: '2026-12-17T10:00:00' }, '2026-12-11T12:00:00Z'), 'reabertura')   // prazo de 10/12 já vencido
assert.equal(await tipo({ abertura: '2026-12-02T08:00:00' }), 'retificação')
assert.equal(await tipo({ valor: 1500.5 }), 'retificação')
assert.equal(await tipo({ objeto: 'Reforma da escola municipal e quadra' }), 'retificação')
// Diferenças só de formato não geram evento.
assert.equal(await tipo({ objeto: '  reforma  DA escola\nmunicipal ' }), null)
assert.equal(await tipo({ prazo: '2026-12-10T10:00' }), null)
assert.equal((await comparar({ ...base, prazo: '2026-12-10' }, base)).length, 0)
assert.equal((await comparar({ ...base, valor: 0 }, base)).length, 0)
assert.equal((await comparar({ ...base, valor: null }, base)).length, 0)
assert.equal(await tipo({ situacao: 'Divulgada' }), null)
assert.equal(await tipo({ informacaoComplementar: 'nova', link: 'https://outro' }), null)
// Versão antiga sem situação oficial, prazo ilegível: só o que dá para comparar.
const { situacaoId: _s, situacao: _n, ...semSituacao } = base
assert.equal((await comparar(semSituacao, { ...base, situacaoId: 4 })).length, 0)
assert.equal((await comparar({ ...base, prazo: 'a definir' }, { ...base, prazo: '2026-12-20T10:00:00' })).length, 0)
// Várias mudanças: um evento, tipo pela situação, uma linha por campo.
const varias = (await comparar(base, { ...base, situacaoId: 4, situacao: 'Suspensa', prazo: '2026-12-20T10:00:00', valor: 900 }))[0]
assert.equal(varias.tipo, 'suspensão')
assert.deepEqual(varias.mudancas, [
  { campo: 'situacao', anterior: 'Divulgada no PNCP', novo: 'Suspensa' },
  { campo: 'prazo', anterior: '2026-12-10T10:00:00', novo: '2026-12-20T10:00:00' },
  { campo: 'valor', anterior: 1000, novo: 900 },
])
console.log('comparação: suspensão, revogação, anulação, reabertura (situação e prazo vencido) e retificação; formato, valor zero e campos ausentes não geram evento')

// ── Ato no histórico real ───────────────────────────────────────────────────
const SUSP0 = '42498600000171-1-005025/2026', REVOG0 = '42498733000148-1-001075/2026'
const H = chave => HISTORICOS[chave]
let ato = escolherAto(H('42498600000171-2026-5025'), '2026-11-23T15:38:43', '2026-12-07T08:59:02', controlePncp('42498600000171-1-005025/2026'))
assert.equal(ato.tipo, 'Retificação'); assert.equal(ato.data, '2026-12-07T08:59:02')
assert.match(ato.justificativa, /^Fica a suspenso o pregão/); assert.match(ato.sistema, /Portal de Compras Públicas/)
ato = escolherAto(H('33787094000140-2026-627'), '2026-11-26T09:00:00', '2026-12-07T04:04:10', controlePncp('33787094000140-1-000627/2026'))
assert.equal(ato.data, '2026-12-07T04:04:10'); assert.match(ato.justificativa, /área técnica/)
assert.deepEqual(ato.documentos.map(d => [d.acao, d.tipo, d.url]), [
  ['Exclusão', 'Edital', null],
  ['Inclusão', 'Edital', 'https://pncp.gov.br/pncp-api/v1/orgaos/33787094000140/compras/2026/627/arquivos/2'],
])
// Janela antes da retificação de 26/11: o ato é o de 26/11, sem os documentos de 07/12.
ato = escolherAto(H('33787094000140-2026-627'), '2026-11-18T04:00:20', '2026-11-26T08:38:56', controlePncp('33787094000140-1-000627/2026'))
assert.equal(ato.data, '2026-11-26T08:38:56'); assert.deepEqual(ato.documentos, [])
assert.deepEqual(escolherAto(H('33787094000140-2026-627'), '2026-12-08T00:00:00', '2026-12-10T00:00:00', controlePncp('33787094000140-1-000627/2026')), {})
assert.deepEqual(escolherAto([null, 3, { logManutencaoDataInclusao: 'ontem' }], null, '2026-12-07T00:00:00', controlePncp('33787094000140-1-000627/2026')), {})
assert.equal(controlePncp('sem-formato'), null)
// Sem data da fonte (versões antigas): a janela termina na observação, com fuso, e olha 15 dias para trás.
assert.equal(escolherAto(H('42498600000171-2026-5025'), null, '2026-12-07 12:30:00+00', controlePncp(SUSP0)).data, '2026-12-07T08:59:02')
assert.equal(escolherAto(H('42498733000148-2026-1075'), null, '2026-12-08T00:00:00.123+00:00', controlePncp(REVOG0)).data, '2026-12-07T07:00:15')
assert.equal(escolherAto(H('42498733000148-2026-1075'), null, '2026-06-16 12:00:00Z', controlePncp(REVOG0)).data, '2026-06-15T07:25:28')
console.log('ato: suspensão com justificativa e sistema; retificação com edital excluído e novo edital com link; janela separa atos de datas diferentes; histórico malformado ignorado; sem data da fonte, 15 dias até a observação')

// Evento de versões gravadas antes de 1.055 (sem atualizadaFonte), como os 2 da carga inicial em produção:
// o ato é o mais recente até a observação; os documentos originais do certame não entram.
{
  const C = await criarBanco(repo, TODAS)
  const ID = '12345678000195-1-000099/2026'
  const brasilia = deslocamento => new Date(Date.now() + deslocamento - 3 * 3600_000).toISOString().slice(0, 19)
  const dia = 24 * 3600_000, min = 60_000
  await C.query(`insert into public.licitacao_versoes_fonte(fonte, identificador, observada_em, dados) values
    ('PNCP', $1, now() - interval '25 days', $2), ('PNCP', $1, now(), $3)`, [ID,
    JSON.stringify({ id: ID, objeto: 'Obra', prazo: '2026-12-14T09:00:00' }), JSON.stringify({ id: ID, objeto: 'Obra', prazo: '2026-12-30T09:00:00' })])
  const historico = [
    { logManutencaoDataInclusao: brasilia(-20 * dia), categoriaLogManutencao: 1, tipoLogManutencao: 1, tipoLogManutencaoNome: 'Retificação', justificativa: 'antiga' },
    { logManutencaoDataInclusao: brasilia(-10 * dia), categoriaLogManutencao: 6, tipoLogManutencao: 0, tipoLogManutencaoNome: 'Inclusão', documentoTipo: 'Edital', documentoTitulo: 'original.pdf', documentoSequencial: 1 },
    { logManutencaoDataInclusao: brasilia(-3 * dia - 3 * min), categoriaLogManutencao: 6, tipoLogManutencao: 2, tipoLogManutencaoNome: 'Exclusão', documentoTipo: 'Edital', documentoTitulo: 'original.pdf', documentoSequencial: 1 },
    { logManutencaoDataInclusao: brasilia(-3 * dia - 3 * min), categoriaLogManutencao: 6, tipoLogManutencao: 0, tipoLogManutencaoNome: 'Inclusão', documentoTipo: 'Edital', documentoTitulo: 'v2.pdf', documentoSequencial: 2 },
    { logManutencaoDataInclusao: brasilia(-3 * dia), categoriaLogManutencao: 1, tipoLogManutencao: 1, tipoLogManutencaoNome: 'Retificação', justificativa: 'Prorrogação do prazo' },
    { logManutencaoDataInclusao: brasilia(3600_000), categoriaLogManutencao: 1, tipoLogManutencao: 1, tipoLogManutencaoNome: 'Retificação', justificativa: 'posterior à observação' },
  ]
  simularFontes(D, { historicos: { '12345678000195-2026-99': historico } })
  assert.deepEqual(await completarAtosPncp(cliente(C), AbortSignal.timeout(60_000)), { consultados: 1, comAto: 1, falhas: 0 })
  const { rows: [legado] } = await C.query('select atualizada_fonte, ato from public.licitacao_eventos')
  assert.equal(legado.atualizada_fonte, null)
  assert.equal(legado.ato.justificativa, 'Prorrogação do prazo')
  assert.deepEqual(legado.ato.documentos.map(d => [d.acao, d.titulo, d.url]), [['Exclusão', 'original.pdf', null],
    ['Inclusão', 'v2.pdf', 'https://pncp.gov.br/pncp-api/v1/orgaos/12345678000195/compras/2026/99/arquivos/2']])
  console.log('evento sem data da fonte: ato de 3 dias antes da observação, sem o posterior nem o de 20 dias; só a troca de edital, sem o original')
}

// ── Coletas reais: dia 1 com as versões anteriores, dia 2 com as alterações ────
// Três certames reais: suspenso em 07/12, revogado em 07/12, prazo prorrogado em 07/12 com novo edital.
const real = c => REAIS.find(r => r.numeroControlePNCP === c)
const SUSP = '42498600000171-1-005025/2026', REVOG = '42498733000148-1-001075/2026', RETIF = '33787094000140-1-000627/2026'
const anteriores = [
  { ...real(SUSP), situacaoCompraId: 1, situacaoCompraNome: 'Divulgada no PNCP', dataAtualizacao: '2026-11-23T15:38:43', dataAtualizacaoGlobal: '2026-11-23T15:38:43' },
  { ...real(REVOG), situacaoCompraId: 1, situacaoCompraNome: 'Divulgada no PNCP', dataAtualizacao: '2026-06-15T07:25:28', dataAtualizacaoGlobal: '2026-06-15T07:26:00' },
  { ...real(RETIF), dataEncerramentoProposta: '2026-12-14T10:00:00', dataAtualizacao: '2026-11-26T09:00:00', dataAtualizacaoGlobal: '2026-11-26T09:00:00' },
]
const dia1 = { ...D, pncp: [...anteriores, ...D.pncp.slice(3)] }
const dia2 = { ...D, pncp: [real(SUSP), real(REVOG), real(RETIF), ...D.pncp.slice(3)] }
const alteracoes = { 6: [real(SUSP), real(REVOG), real(RETIF)] }
const eventos = async db => (await db.query(`select identificador, tipo, mudancas, ocorrido_em, atualizada_antes, atualizada_fonte,
  ato, ato_consultado_em is not null as consultado, ato_tentativas, ato_erro from public.licitacao_eventos order by identificador`)).rows
const esperados = [
  { identificador: RETIF, tipo: 'retificação', mudancas: [{ campo: 'prazo', anterior: '2026-12-14T10:00:00', novo: '2026-12-21T10:00:00' }] },
  { identificador: SUSP, tipo: 'suspensão', mudancas: [{ campo: 'situacao', anterior: 'Divulgada no PNCP', novo: 'Suspensa' }] },
  { identificador: REVOG, tipo: 'revogação', mudancas: [{ campo: 'situacao', anterior: 'Divulgada no PNCP', novo: 'Revogada' }] },
].sort((a, b) => a.identificador.localeCompare(b.identificador))
const conferirEventos = lista => assert.deepEqual(lista.map(({ identificador, tipo, mudancas }) => ({ identificador, tipo, mudancas })), esperados)

// Banco A: histórico gravado antes da 0041; a migração gera os eventos do histórico.
const A = await criarBanco(repo, ATE_0040)
simularFontes(dia1)
assert.equal((await sincronizarFonte(cliente(A), 'PNCP', '2026-12-06')).estado, 'concluída')
simularFontes(dia1, { atualizacoes: alteracoes })
const semEventos = await sincronizarFonte(cliente(A), 'PNCP', '2026-12-07')
assert.equal(semEventos.estado, 'concluída'); assert.deepEqual(semEventos.atos, { consultados: 0, comAto: 0, falhas: 0 })   // código novo antes da 0041
await A.exec(migracao(repo, '0041_licitacao_eventos.sql'))
let lista = await eventos(A)
conferirEventos(lista)
assert.ok(lista.every(e => e.ato === null && !e.consultado))
assert.equal(lista.find(e => e.identificador === SUSP).ocorrido_em.slice(0, 19), '2026-12-07 11:59:02')
assert.deepEqual(lista.map(e => [e.atualizada_antes, e.atualizada_fonte]).sort(), [
  ['2026-06-15T07:26:00', '2026-12-07T07:00:19'], ['2026-11-23T15:38:43', '2026-12-07T08:59:02'], ['2026-11-26T09:00:00', '2026-12-07T04:04:10']])
// A próxima coleta busca os atos (sem alteração nova: nenhuma versão, nenhum evento).
let chamadas = simularFontes(dia2, { historicos: HISTORICOS })
let r = await sincronizarFonte(cliente(A), 'PNCP', '2026-12-08')
assert.deepEqual(r.atos, { consultados: 3, comAto: 3, falhas: 0 })
assert.equal(chamadas.filter(u => u.pathname.endsWith('/historico')).length, 3)
lista = await eventos(A)
assert.equal(lista.length, 3)
assert.match(lista.find(e => e.identificador === SUSP).ato.justificativa, /^Fica a suspenso o pregão/)
assert.match(lista.find(e => e.identificador === REVOG).ato.justificativa, /^Em razão da ocorrência de fatos supervenientes/)
assert.equal(lista.find(e => e.identificador === RETIF).ato.documentos.length, 2)
// Consultados não voltam à fila.
chamadas = simularFontes(dia2, { historicos: HISTORICOS })
assert.deepEqual((await sincronizarFonte(cliente(A), 'PNCP', '2026-12-09')).atos, { consultados: 0, comAto: 0, falhas: 0 })
assert.equal(chamadas.filter(u => u.pathname.endsWith('/historico')).length, 0)
console.log('carga inicial: 3 eventos do histórico gravado antes da 0041 (suspensão, revogação, prorrogação de prazo); a coleta seguinte anexa os 3 atos e não os consulta de novo')

// Banco B: 0041 desde o início; o gatilho gera os eventos na coleta e o ato vem na mesma execução.
const B = await criarBanco(repo, TODAS)
simularFontes(dia1)
assert.equal((await sincronizarFonte(cliente(B), 'PNCP', '2026-12-06')).estado, 'concluída')
assert.equal(await contar(B, 'select count(*)::int n from public.licitacao_eventos'), 0)
let falhou = false
chamadas = simularFontes(dia1, { atualizacoes: alteracoes, historicos: HISTORICOS,
  falhas: u => u.pathname.endsWith('/627/historico') && !falhou ? (falhou = true, 500) : null })
r = await sincronizarFonte(cliente(B), 'PNCP', '2026-12-07')
assert.equal(r.estado, 'concluída'); assert.deepEqual(r.atos, { consultados: 2, comAto: 2, falhas: 1 })
lista = await eventos(B)
conferirEventos(lista)
const comFalha = lista.find(e => e.identificador === RETIF)
assert.equal(comFalha.ato, null); assert.equal(comFalha.ato_tentativas, 1); assert.match(comFalha.ato_erro, /HTTP 500 no histórico/)
const doA = await eventos(A)
for (const id of [SUSP, REVOG]) assert.deepEqual(lista.find(e => e.identificador === id).ato, doA.find(e => e.identificador === id).ato)
simularFontes(dia2, { historicos: HISTORICOS })
assert.deepEqual((await sincronizarFonte(cliente(B), 'PNCP', '2026-12-08')).atos, { consultados: 1, comAto: 1, falhas: 0 })
assert.deepEqual((await eventos(B)).find(e => e.identificador === RETIF).ato, doA.find(e => e.identificador === RETIF).ato)
console.log('gatilho: os mesmos 3 eventos na própria coleta; falha HTTP 500 no histórico de um certame registrada nele, sem afetar os outros nem a coleta; retentada e resolvida na seguinte')

// Certame que volta a ser divulgado (suspensão encerrada) gera reabertura; histórico sem ato na janela fica {}.
simularFontes(dia2, { atualizacoes: { 6: [{ ...real(SUSP), situacaoCompraId: 1, situacaoCompraNome: 'Divulgada no PNCP',
  dataAtualizacao: '2026-12-08T10:00:00', dataAtualizacaoGlobal: '2026-12-08T10:00:00' }] }, historicos: HISTORICOS })
r = await sincronizarFonte(cliente(B), 'PNCP', '2026-12-09')
assert.deepEqual(r.atos, { consultados: 1, comAto: 0, falhas: 0 })
const reaberta = (await B.query(`select tipo, ato from public.licitacao_eventos where identificador = $1 order by id desc limit 1`, [SUSP])).rows[0]
assert.deepEqual(reaberta, { tipo: 'reabertura', ato: {} })
console.log('suspensão encerrada vira reabertura; sem ato no histórico, registra que não há ato')

// ── Leitura pela tela ───────────────────────────────────────────────────────
await B.query('insert into public.licitacao_favoritos(usuario_id, chave) values ($1, $2)', [ADMIN, REVOG])
// O mesmo ato pelo Compras.gov.br (mesma chave pelo controle PNCP): um evento só, o do PNCP.
// Versões montadas a partir da versão real gravada pelo PNCP, como o Compras.gov.br a espelha.
const { rows: [{ dados: doPncp }] } = await B.query(`select dados from public.licitacao_versoes_fonte
  where fonte = 'PNCP' and identificador = $1 and dados->>'situacaoId' = '4'`, [SUSP])
await B.query(`insert into public.licitacao_versoes_fonte(fonte, identificador, observada_em, dados) values
  ('Compras.gov.br', '90001', now() - interval '1 hour', $1), ('Compras.gov.br', '90001', now(), $2)`, [
  JSON.stringify({ ...doPncp, id: '90001', controlePncp: SUSP, situacaoId: 1, situacao: 'Divulgada no PNCP', atualizadaFonte: '2026-12-07T08:00:00' }),
  JSON.stringify({ ...doPncp, id: '90001', controlePncp: SUSP, situacaoId: 4, situacao: 'Suspensa', atualizadaFonte: '2026-12-07T08:59:02' })])
assert.equal(await contar(B, `select count(*)::int n from public.licitacao_eventos where tipo = 'suspensão'`), 2)
const recentes = (filtro = {}, dias = 3650) => comoUsuario(B, ADMIN, 'authenticated', async () =>
  (await B.query('select * from public.licitacao_eventos_recentes($1, $2)', [JSON.stringify(filtro), dias])).rows)
lista = await recentes()
assert.deepEqual(lista.map(e => [e.chave, e.tipo, e.fonte, e.favorito]), [
  [REVOG, 'revogação', 'PNCP', true],
  [SUSP, 'reabertura', 'PNCP', false],
  [SUSP, 'suspensão', 'PNCP', false],
  [RETIF, 'retificação', 'PNCP', false],
])
assert.ok(lista.every(e => e.objeto && e.orgao && e.link))
assert.deepEqual((await recentes({ favoritos: true })).map(e => e.chave), [REVOG])
assert.deepEqual((await recentes({ termos: ['zzz-nada'] })), [])
assert.equal((await recentes({}, 1)).length, 0)   // ocorridos em 07–08/12, mais de um dia atrás
assert.equal((await comoUsuario(B, SEM_PERFIL, 'authenticated', () => B.query(`select * from public.licitacao_eventos_recentes('{}', 3650)`))).rows.length, 0)
await assert.rejects(comoUsuario(B, '', 'anon', () => B.query(`select * from public.licitacao_eventos_recentes('{}')`)), /permission denied/)
await assert.rejects(comoUsuario(B, ADMIN, 'authenticated', () => B.query(`select * from public.licitacao_eventos_sem_ato()`)), /permission denied/)
await assert.rejects(comoUsuario(B, ADMIN, 'authenticated', () => B.query(`select public.licitacao_registrar_ato(1, '{}')`)), /permission denied/)
await assert.rejects(comoUsuario(B, ADMIN, 'authenticated', () => B.query(`update public.licitacao_eventos set ato = '{}'`)), /permission denied/)
await assert.rejects(B.query(`select public.licitacao_registrar_ato(1, '[]')`), /Ato precisa ser um objeto/)
console.log('leitura: favoritos primeiro; o mesmo ato pelo Compras.gov.br não duplica; filtro comum e período respeitados; sem perfil vazio, anônimo negado; só a chave de serviço grava atos')

// Componentes com as linhas reais da função.
const React = createRequire(`${repo}/package.json`)('react')
const { renderToStaticMarkup } = createRequire(`${repo}/package.json`)('react-dom/server')
globalThis.React = React
const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
const componente = await createJiti(`${repo}/package.json`, { jsx: true, alias: { '@': `${repo}/src` } })
  .import(`${repo}/src/components/licitacoes/EventosLicitacao.tsx`)
const html = renderToStaticMarkup(React.createElement(componente.PainelAlteracoes, { eventos: lista, dias: 30 }))
for (const trecho of ['Alterações nos últimos 30 dias', 'Revogada', 'Suspensa', 'Reaberta', 'Retificada', '★ Favorito',
  'Fica a suspenso o pregão', 'Em razão da ocorrência de fatos supervenientes', 'Prazo de propostas: 14/12/2026, 10:00 → 21/12/2026, 10:00',
  'Situação: Divulgada no PNCP → Suspensa', 'O histórico do PNCP não traz ato para esta alteração.',
  'href="https://pncp.gov.br/pncp-api/v1/orgaos/33787094000140/compras/2026/627/arquivos/2"', 'Retificação publicada em 07/12/2026, 04:04'])
  assert.ok(html.includes(trecho), 'painel sem: ' + trecho)
assert.ok(html.indexOf('★ Favorito') < html.indexOf('Fica a suspenso'))
assert.match(renderToStaticMarkup(React.createElement(componente.PainelAlteracoes, { eventos: [], dias: 30 })), /Nenhuma alteração registrada/)
const selo = renderToStaticMarkup(React.createElement(componente.SeloEvento, { evento: lista.find(e => e.tipo === 'suspensão') }))
assert.match(selo, /Suspensa em 07\/12\/2026/); assert.match(selo, /title="Situação: Divulgada no PNCP → Suspensa\nAto: Fica a suspenso/)
console.log('componentes: painel com contagem por tipo, favorito primeiro, mudanças legíveis, justificativa, documento com link e "sem ato"; selo do monitor com resumo')

// ── Reversão e reaplicação ──────────────────────────────────────────────────
const versoes = await contar(B, 'select count(*)::int n from public.licitacao_versoes_fonte')
await B.exec(migracao(repo, '0041_licitacao_eventos.down.sql'))
assert.equal(await contar(B, `select count(*)::int n from pg_trigger where tgname = 'gerar_eventos'`), 0)
assert.equal(await contar(B, 'select count(*)::int n from public.licitacao_versoes_fonte'), versoes)
simularFontes(dia2)
assert.equal((await sincronizarFonte(cliente(B), 'PNCP', '2026-12-10')).estado, 'concluída')
await B.exec(migracao(repo, '0041_licitacao_eventos.sql'))
assert.equal(await contar(B, 'select count(*)::int n from public.licitacao_eventos'), 6)   // 4 do PNCP + 2 do Compras.gov.br, regerados
console.log('reversão (versões intactas, coleta segue) e reaplicação (eventos regerados do histórico) conferidas')
console.log('OK — todos os testes passaram')
