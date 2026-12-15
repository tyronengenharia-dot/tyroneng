// Teste da 0058 (2.030 · oportunidades por primeira observação), com o filtro comum.
// Uso: node teste-0058.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0046_licitacao_filtros_completos.sql', '0049_licitacao_mapa.sql', '0050_licitacao_sede_raio.sql'])
// Dia de Brasília relativo a hoje, numa hora dada (padrão: meio-dia).
const dia = (n, hora = '12:00') => `((now() at time zone 'America/Sao_Paulo')::date + ${n} + time '${hora}') at time zone 'America/Sao_Paulo'`
const hojeBr = (await db.query(`select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD') d`)).rows[0].d
const somar = n => new Date(Date.parse(hojeBr + 'T12:00:00Z') + n * 86_400_000).toISOString().slice(0, 10)
let i = 0
const op = (vista, publicada, objeto = 'obra de reforma') => db.query(`insert into public.licitacao_oportunidades
    (chave, fontes, dados, atualizada, primeira_observacao, publicada_em, objeto, busca)
  values ($1, '{PNCP}', '{}', now(), ${vista}, ${publicada === null ? 'null' : publicada}, $2, to_tsvector('x'))`, [`c${++i}`, objeto])

await op(dia(-40), dia(-41))                  // antes da janela de 30 dias: marca o início da coleta
await op(dia(-10), dia(-60))                  // carga: publicada muito antes
await op(dia(-10), dia(-12))                  // recente (2 dias antes)
await op(dia(-10), dia(-17, '13:00'))         // 6 dias e 23 h antes: recente
await op(dia(-10), dia(-17, '11:00'))         // 7 dias e 1 h antes: antiga
await op(dia(-10), null)                      // sem data de publicação
await op(dia(0, '00:30'), dia(-1))            // 00h30 de Brasília (03h30 UTC) conta hoje
await op(dia(-1, '23:30'), dia(-1), 'compra de papel')   // 23h30 de ontem em Brasília (02h30 UTC de hoje) conta ontem

const subir = () => db.exec(migracao(repo, '0058_licitacao_primeiras_observacoes.sql'))
await subir(); await subir()
const ler = async (filtro = {}, dias, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select public.licitacao_primeiras_observacoes($1, $2) h', [filtro, dias ?? null]))).rows[0].h
await db.exec(`insert into public.profiles values ('${SEM_PERFIL}', 'funcionario') on conflict do nothing`)

const h = await ler({}, 30)
assert.deepEqual([h.inicio, h.de, h.ate, h.dias.length], [somar(-40), somar(-29), hojeBr, 30])
const porDia = Object.fromEntries(h.dias.map(d => [d.dia, [d.recentes, d.antigas, d.semData]]))
assert.deepEqual(porDia[somar(-10)], [2, 2, 1])
assert.deepEqual(porDia[somar(-1)], [1, 0, 0])
assert.deepEqual(porDia[hojeBr], [1, 0, 0])
assert.equal(h.dias.reduce((s, d) => s + d.recentes + d.antigas + d.semData, 0), 7)   // a de 40 dias fica fora
assert.deepEqual(h.dias.map(d => d.dia), [...h.dias.map(d => d.dia)].sort())
console.log('dias: janela de 30 dias até hoje em Brasília, todos os dias presentes (zeros), virada do dia pelo fuso, recente até 7 dias antes, antiga, sem data')

// Janela limitada ao início da coleta e aos limites de 7 e 366 dias; nulo vale 30.
const longa = await ler({}, 90)
assert.deepEqual([longa.de, longa.dias.length, longa.dias[0].recentes + longa.dias[0].antigas], [somar(-40), 41, 1])
assert.equal((await ler({}, 1)).dias.length, 7)
assert.equal((await ler({}, 5000)).de, somar(-40))
assert.equal((await ler({}, null)).dias.length, 30)
console.log('janela: começa no início da coleta, mínimo de 7 e máximo de 366 dias, padrão 30')

// Mesmo filtro de Oportunidades.
const papel = await ler({ termos: ['papel'] }, 30)
assert.equal(papel.dias.reduce((s, d) => s + d.recentes + d.antigas + d.semData, 0), 1)
assert.equal(papel.inicio, somar(-40))                     // o início é da coleta, não do filtro
console.log('filtro: o mesmo da pesquisa; o início da coleta ignora o filtro')

// Banco vazio de oportunidades: sem início, janela inteira com zeros.
await db.exec('delete from public.licitacao_oportunidades')
const vazio = await ler({}, 30)
assert.deepEqual([vazio.inicio, vazio.dias.length, vazio.dias.every(d => !d.recentes && !d.antigas && !d.semData)], [null, 30, true])
console.log('vazio: sem início, 30 dias zerados')

// Permissões: anônimo não executa; quem não é da equipe não vê oportunidades (RLS da tabela).
await assert.rejects(comoUsuario(db, null, 'anon', () => db.query('select public.licitacao_primeiras_observacoes()')), /permission denied/)
await op(dia(-2), dia(-3))
const semPerfil = await ler({}, 30, SEM_PERFIL)
const daEquipe = await ler({}, 30)
const soma = x => x.dias.reduce((s, d) => s + d.recentes + d.antigas + d.semData, 0)
console.log(`permissões: anônimo recusado; sem perfil vê ${soma(semPerfil)}, equipe vê ${soma(daEquipe)}`)
assert.deepEqual([soma(semPerfil), soma(daEquipe)], [0, 1])

// Desfazer e refazer.
await db.exec(migracao(repo, '0058_licitacao_primeiras_observacoes.down.sql'))
assert.equal((await db.query(`select count(*)::int n from pg_proc where proname = 'licitacao_primeiras_observacoes'`)).rows[0].n, 0)
await subir()
console.log('down e up: remove só a função e volta igual')
console.log('OK — todos os testes passaram')
