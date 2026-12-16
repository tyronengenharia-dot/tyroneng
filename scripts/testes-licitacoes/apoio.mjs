// Apoio aos testes da Central de Licitações em PGlite.
// Copie a pasta inteira para um diretório temporário com `npm i @electric-sql/pglite`
// e o dados.json gerado pelo teste-0031.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

export const MIGRACOES_BASE = ['0018_monitoramento_pncp.sql','0019_licitacao_versoes_fonte.sql','0020_coletas_complementares.sql',
  '0021_indicadores_catalogo.sql','0022_licitacao_municipios_ibge.sql','0023_licitacao_regioes_ibge.sql',
  '0024_licitacao_papeis_territoriais.sql','0025_licitacao_evidencia_execucao.sql','0026_licitacao_revisao_local.sql']

export const migracao = (repo, nome) => readFileSync(`${repo}/supabase/migrations/${nome}`, 'utf8')

/** Carrega módulos TypeScript do projeto com o jiti já instalado no repositório. */
export function carregarTs(repo) {
  const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
  const jiti = createJiti(`${repo}/package.json`, { alias: { '@': `${repo}/src` } })
  return caminho => jiti.import(`${repo}/${caminho}`)
}

/** Banco com papéis do Supabase, perfis de teste e as migrações informadas. */
export async function criarBanco(repo, migracoes) {
  // Datas como texto, como o PostgREST entrega ao supabase-js.
  const db = new PGlite({ parsers: { 1082: v => v, 1114: v => v, 1184: v => v } })
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    grant usage on schema auth to authenticated, anon, service_role;
    create table public.profiles(id uuid primary key, role text);
    grant select on public.profiles to authenticated;
    grant usage on schema public to authenticated, anon, service_role;
    insert into auth.users values ('00000000-0000-0000-0000-000000000001','admin@x'),('00000000-0000-0000-0000-000000000002','sem@x');
    insert into public.profiles values ('00000000-0000-0000-0000-000000000001','admin');
  `)
  for (const m of migracoes) await db.exec(migracao(repo, m))
  return db
}

export const ADMIN = '00000000-0000-0000-0000-000000000001'
export const SEM_PERFIL = '00000000-0000-0000-0000-000000000002'

/** Executa como um usuário autenticado (ou anônimo com sub vazio). */
export async function comoUsuario(db, sub, papel, fn) {
  await db.exec(`set role ${papel}; select set_config('request.jwt.claim.sub', '${sub}', false);`)
  try { return await fn() } finally { await db.exec('reset role') }
}

/** Cliente mínimo com a interface do supabase-js usada pelos coletores, como service_role. */
export function cliente(db) {
  const executar = async (sql, params) => {
    await db.exec('set role service_role')
    try { return await db.query(sql, params) } finally { await db.exec('reset role') }
  }
  const erro = e => ({ data: null, error: { message: e.message, code: e.code } })
  return {
    rpc: async (nome, args = {}) => {
      try {
        const chaves = Object.keys(args)
        const chamada = `public.${nome}(${chaves.map((k, i) => `${k} => $${i + 1}`).join(',')})`
        const valores = chaves.map(k => typeof args[k] === 'object' && args[k] !== null ? JSON.stringify(args[k]) : args[k])
        // Função que devolve tabela: lista de objetos, como o PostgREST.
        const conjunto = (await db.query(`select bool_or(proretset) c from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`, [nome])).rows[0]?.c
        if (conjunto) return { data: (await executar(`select * from ${chamada}`, valores)).rows, error: null }
        const { rows } = await executar(`select ${chamada} r`, valores)
        return { data: rows[0].r, error: null }
      } catch (e) { return erro(e) }
    },
    from: tabela => {
      // Cada operação começa um construtor novo, como no supabase-js.
      const construtor = (operacao, valores = null) => {
        const filtros = []
        const where = inicio => {
          let n = inicio
          return filtros.length ? ' where ' + filtros.map(([c, op]) => op === 'is' ? `${c} is null`
            : op === 'in' ? `${c} = any($${++n})` : `${c} = $${++n}`).join(' and ') : ''
        }
        const params = () => filtros.filter(([, op]) => op !== 'is').map(([, , v]) => v)
        // Objetos vão como JSON, como o PostgREST recebe colunas jsonb.
        const valor = v => v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v
        const q = {
          select: () => q,
          eq: (c, v) => { filtros.push([c, 'eq', v]); return q },
          in: (c, v) => { filtros.push([c, 'in', v]); return q },
          is: c => { filtros.push([c, 'is']); return q },
          async executar() {
            try {
              if (operacao === 'insert') {
                const k = Object.keys(valores)
                return { data: (await executar(`insert into public.${tabela}(${k}) values(${k.map((_, i) => '$' + (i + 1))}) returning *`, Object.values(valores).map(valor))).rows, error: null }
              }
              if (operacao === 'update') {
                const k = Object.keys(valores)
                await executar(`update public.${tabela} set ${k.map((c, i) => `${c}=$${i + 1}`)}${where(k.length)}`, [...Object.values(valores), ...params()])
                return { data: null, error: null }
              }
              return { data: (await executar(`select * from public.${tabela}${where(0)}`, params())).rows, error: null }
            } catch (e) { return erro(e) }
          },
          maybeSingle: async () => { const r = await q.executar(); return r.error ? r : { data: r.data[0] ?? null, error: null } },
          single: async () => { const r = await q.executar(); return r.error ? r : { data: r.data[0], error: null } },
          then: (ok, falha) => q.executar().then(ok, falha),
        }
        return q
      }
      return { select: () => construtor('select'), insert: v => construtor('insert', v), update: v => construtor('update', v) }
    },
  }
}

/** Cliente que não envia os parâmetros indicados, como o código publicado antes deles. */
function clienteSem(db, parametros) {
  const c = cliente(db)
  const rpc = c.rpc
  c.rpc = (nome, args = {}) => rpc(nome, Object.fromEntries(Object.entries(args).filter(([k]) => !parametros.includes(k))))
  return c
}
/** Como o código anterior à 0036 (sem p_rejeicoes, p_ajustes nem p_ignorados); o coletor atual exige a 0040. */
export const clienteAnterior0036 = db => clienteSem(db, ['p_rejeicoes', 'p_ajustes', 'p_ignorados'])
/** Como o código anterior à 0037 (sem p_ajustes nem p_ignorados). */
export const clienteAnterior0037 = db => clienteSem(db, ['p_ajustes', 'p_ignorados'])
/** Como o código anterior à 0040 (sem p_ignorados). */
export const clienteAnterior0040 = db => clienteSem(db, ['p_ignorados'])

/**
 * Substitui fetch pelas respostas reais em cache. `falhas` permite injetar erros:
 * função (url) => status HTTP a devolver, ou nulo para responder normalmente.
 */
export function simularFontes(D, { falhas = () => null, atualizacoes = {}, historicos = {} } = {}) {
  // Histórico de uma compra no PNCP (1.039): `historicos` por "CNPJ-ANO-SEQUENCIAL"; sem entrada, lista vazia.
  const paginasPncp = [0, 1, 2, 3].map(i => D.pncp.slice(i * 50, i * 50 + 50))
  const chamadas = []
  globalThis.fetch = async url => {
    const u = new URL(String(url))
    chamadas.push(u)
    const corpo = (dados, status = 200) => new Response(JSON.stringify(dados), { status })
    const falha = falhas(u)
    if (falha) return corpo({ erro: 'simulada' }, falha)
    // Alterações do PNCP (1.038): `atualizacoes` dá a lista por código de modalidade;
    // modalidade sem lista responde 204, como a API real.
    const historico = /^\/api\/pncp\/v1\/orgaos\/(\d{14})\/compras\/(\d{4})\/(\d+)\/historico$/.exec(u.pathname)
    if (u.hostname === 'pncp.gov.br' && historico) return corpo(historicos[`${historico[1]}-${historico[2]}-${historico[3]}`] ?? [])
    if (u.hostname === 'pncp.gov.br' && u.pathname.endsWith('/atualizacao')) {
      const lista = atualizacoes[u.searchParams.get('codigoModalidadeContratacao')] ?? []
      const pagina = Number(u.searchParams.get('pagina'))
      if (!lista.length) return new Response(null, { status: 204 })
      return corpo({ data: lista.slice((pagina - 1) * 50, pagina * 50), totalPaginas: Math.ceil(lista.length / 50) })
    }
    if (u.hostname === 'pncp.gov.br') {
      return corpo({ data: paginasPncp[Number(u.searchParams.get('pagina')) - 1], totalPaginas: paginasPncp.length })
    }
    if (u.hostname === 'dadosabertos.compras.gov.br') {
      const comDados = u.searchParams.get('codigoModalidade') === '6'
      return corpo({ resultado: comDados ? D.compras : [], totalPaginas: comDados ? 1 : 0 })
    }
    if (u.hostname === 'dados.tcerj.tc.br') return corpo({ Licitacoes: u.searchParams.get('inicio') === '0' ? D.tce : [] })
    throw new Error('URL inesperada ' + u)
  }
  return chamadas
}

export const contar = async (db, sql, params) => (await db.query(sql, params)).rows[0].n

/** Visões com as definições anteriores à 0031, no esquema ref, para comparação. */
export async function criarReferencia(db, repo) {
  const down = migracao(repo, '0031_licitacao_oportunidades.down.sql')
  await db.exec('create schema ref;' + down.slice(down.indexOf('create or replace view public.licitacao_catalogo'), down.indexOf('drop function'))
    .replaceAll('create or replace view public.licitacao_', 'create view ref.').replaceAll('from public.licitacao_catalogo c', 'from ref.catalogo c'))
}

export async function compararComReferencia(db, etapa) {
  for (const [nome, ordem] of [['catalogo', 'chave'], ['consulta', 'chave'], ['fontes_revisao', 'fonte, identificador']]) {
    const a = (await db.query(`select * from public.licitacao_${nome} order by ${ordem}`)).rows
    const b = (await db.query(`select * from ref.${nome} order by ${ordem}`)).rows
    assert.deepEqual(a, b, `${etapa}: ${nome} divergiu`)
  }
  console.log(`  ${etapa}: visões iguais às definições originais`)
}
