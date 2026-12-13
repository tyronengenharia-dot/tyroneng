// Teste do item 1.034: situação das coletas por fonte (última conclusão, duração, defasagem, estado).
// Uso: copie esta pasta para um diretório temporário com PGlite e o dados.json do teste-0031:
//   node teste-0038.mjs C:/Projetos/TyronGestão
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, cliente, simularFontes, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const D = JSON.parse(readFileSync('dados.json', 'utf8'))
const { sincronizarFonte } = await carregarTs(repo)('src/lib/coletasComplementares.ts')
const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
const componente = await createJiti(`${repo}/package.json`, { jsx: true, alias: { '@': `${repo}/src` } })
  .import(`${repo}/src/components/licitacoes/SituacaoColetas.tsx`)

const MIGRACOES = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0040_licitacao_coletas_ignorados.sql']
const db = await criarBanco(repo, MIGRACOES)
const situacao = async (sub = ADMIN) => comoUsuario(db, sub, 'authenticated', async () =>
  Object.fromEntries((await db.query(`select ${componente.COLUNAS_SITUACAO} from public.licitacao_coletas_situacao`)).rows.map(r => [r.fonte, r])))
const estados = async () => Object.fromEntries(Object.entries(await situacao()).map(([f, r]) => [f, r.estado]))

// Sem nenhuma execução: as três fontes aparecem, na ordem, como sem coleta.
const vazio = await comoUsuario(db, ADMIN, 'authenticated', async () => (await db.query('select fonte, estado from public.licitacao_coletas_situacao')).rows)
assert.deepEqual(vazio, [{ fonte: 'PNCP', estado: 'sem_coleta' }, { fonte: 'Compras.gov.br', estado: 'sem_coleta' }, { fonte: 'TCE-RJ', estado: 'sem_coleta' }])
// As colunas lidas pelas telas existem todas.
assert.equal(Object.keys((await situacao()).PNCP).length, componente.COLUNAS_SITUACAO.split(',').length)
console.log('sem execuções: três fontes em ordem, sem coleta; colunas das telas presentes')

// Coletas reais concluídas: em dia, com duração, defasagem e contagens da última.
simularFontes(D)
for (const fonte of ['PNCP', 'Compras.gov.br', 'TCE-RJ']) assert.equal((await sincronizarFonte(cliente(db), fonte, '2026-12-11')).estado, 'concluída')
let s = await situacao()
for (const f of ['PNCP', 'Compras.gov.br', 'TCE-RJ']) {
  assert.equal(s[f].estado, 'em_dia', f); assert.equal(s[f].ultima_referencia, '2026-12-11')
  assert.ok(s[f].duracao_segundos >= 0 && s[f].defasagem_segundos >= 0 && s[f].defasagem_segundos < 60)
  assert.equal(s[f].pendente_desde, null); assert.equal(s[f].limite_horas, 26)
}
assert.equal(s.PNCP.ultima_lidos, 200); assert.equal(s.PNCP.ultima_paginas, 5); assert.equal(s.PNCP.ultima_inseridos, 200)
assert.deepEqual(s.PNCP.ultima_ajustes, {})
console.log('após coletas concluídas: as três em dia, com duração, defasagem e contagens da última execução')

// Duração e defasagem calculadas pelos instantes gravados.
await db.exec(`update public.licitacao_coletas set iniciada = now() - interval '5 hours', concluida = now() - interval '4 hours 30 minutes' where fonte = 'TCE-RJ'`)
s = await situacao()
assert.equal(s['TCE-RJ'].duracao_segundos, 1800); assert.ok(Math.abs(s['TCE-RJ'].defasagem_segundos - 16200) < 5)
assert.equal(s['TCE-RJ'].estado, 'em_dia')
console.log('duração 30 min e defasagem 4 h 30 min conferidas; dentro do limite segue em dia')

// Atrasada: última conclusão há mais de 26 horas.
await db.exec(`update public.licitacao_coletas set iniciada = now() - interval '27 hours', concluida = now() - interval '26 hours 1 minute' where fonte = 'Compras.gov.br'`)
assert.equal((await estados())['Compras.gov.br'], 'atrasada')

// Em andamento: execução pendente recente, sem erro. Com erro registrado: erro.
await db.exec(`insert into public.licitacao_coletas(fonte, referencia, paginas, atualizada) values ('PNCP', '2026-12-12', 2, now())`)
s = await situacao()
assert.equal(s.PNCP.estado, 'em_andamento'); assert.equal(s.PNCP.pendente_paginas, 2); assert.equal(s.PNCP.ultima_referencia, '2026-12-11')
await db.exec(`update public.licitacao_coletas set erro = 'Página recusada em PNCP: 50 de 50 registros inválidos.' where fonte = 'PNCP' and concluida is null`)
s = await situacao()
assert.equal(s.PNCP.estado, 'erro'); assert.match(s.PNCP.pendente_erro, /Página recusada/)
// Parada: pendente sem erro e sem avanço há mais de 30 minutos.
await db.exec(`update public.licitacao_coletas set erro = null, atualizada = now() - interval '31 minutes' where fonte = 'PNCP' and concluida is null`)
assert.equal((await estados()).PNCP, 'parada')
// Erro tem precedência sobre atraso; atrasada com execução em andamento continua atrasada.
await db.exec(`insert into public.licitacao_coletas(fonte, referencia, atualizada) values ('Compras.gov.br', '2026-12-12', now())`)
assert.equal((await estados())['Compras.gov.br'], 'atrasada')
await db.exec(`update public.licitacao_coletas set erro = 'HTTP 500 em dadosabertos.compras.gov.br' where fonte = 'Compras.gov.br' and concluida is null`)
assert.equal((await estados())['Compras.gov.br'], 'erro')
console.log('estados: atrasada após 26 h, em andamento, erro (com mensagem), parada após 30 min sem avanço; erro prevalece sobre atraso')

// Primeira execução ainda pendente, sem conclusão anterior.
const novo = await criarBanco(repo, MIGRACOES)
await novo.exec(`insert into public.licitacao_coletas(fonte, referencia, paginas) values ('TCE-RJ', '2026-12-12', 1)`)
const primeira = await comoUsuario(novo, ADMIN, 'authenticated', async () => (await novo.query(`select estado from public.licitacao_coletas_situacao where fonte = 'TCE-RJ'`)).rows[0])
assert.equal(primeira.estado, 'em_andamento')
console.log('primeira execução sem conclusão anterior: em andamento')

// Permissões: sem perfil não vê execuções (todas sem coleta); anônimo é negado.
const semPerfil = await situacao(SEM_PERFIL)
assert.ok(Object.values(semPerfil).every(r => r.estado === 'sem_coleta' && r.ultima_conclusao === null && r.pendente_erro === null))
await assert.rejects(comoUsuario(db, '', 'anon', () => db.query('select * from public.licitacao_coletas_situacao')), /permission denied/)
console.log('permissões: sem perfil não vê execuções nem erros; anônimo negado')

// Textos da tela.
const { duracao } = componente
assert.deepEqual([0, 45, 60, 3599, 3600, 7800, 86400, 97200, null].map(duracao),
  ['0 s', '45 s', '1 min', '59 min', '1 h', '2 h 10 min', '1 d', '1 d 3 h', '—'])
console.log('formatação de duração conferida')

// Componentes renderizados com as linhas reais da visão (estados atuais: PNCP parada, Compras erro, TCE em dia).
const React = createRequire(`${repo}/package.json`)('react')
const { renderToStaticMarkup } = createRequire(`${repo}/package.json`)('react-dom/server')
globalThis.React = React
const linhas = Object.values(await situacao())
const quadro = renderToStaticMarkup(React.createElement(componente.QuadroColetas, { situacoes: linhas }))
for (const trecho of ['PNCP', 'Parada', 'sem avanço desde', 'Compras.gov.br', 'Com erro', 'HTTP 500 em dadosabertos.compras.gov.br', 'TCE-RJ', 'Em dia', 'Atualizada há 4 h 30 min', 'Duração', '30 min'])
  assert.ok(quadro.includes(trecho), 'quadro sem: ' + trecho)
const aviso = renderToStaticMarkup(React.createElement(componente.AvisoColetas, { situacoes: linhas }))
assert.ok(aviso.includes('role="alert"') && aviso.includes('PNCP') && aviso.includes('Compras.gov.br') && !aviso.includes('TCE-RJ'))
assert.equal(renderToStaticMarkup(React.createElement(componente.AvisoColetas, { situacoes: linhas, fontes: ['TCE-RJ'] })), '')
assert.equal(renderToStaticMarkup(React.createElement(componente.AvisoColetas, { situacoes: [] })), '')
console.log('componentes: quadro mostra estado, resumo e detalhes por fonte; aviso só lista fontes fora do dia e some quando estão em dia')

// Reversão e reaplicação.
await db.exec(migracao(repo, '0038_licitacao_coletas_situacao.down.sql'))
await assert.rejects(db.query('select * from public.licitacao_coletas_situacao'))
await db.exec(migracao(repo, '0038_licitacao_coletas_situacao.sql'))
assert.equal(Object.keys(await situacao()).length, 3)
console.log('reversão e reaplicação conferidas')
console.log('OK — todos os testes passaram')
