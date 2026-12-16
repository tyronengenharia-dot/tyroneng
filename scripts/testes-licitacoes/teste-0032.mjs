// Teste do item 1.055: coletores reais (src/lib/pncp.ts e src/lib/coletasComplementares.ts)
// gravando em PGlite com as migrações 0018–0026, 0031 e 0032.
// Uso: na mesma pasta temporária do teste-0031 (com PGlite e dados.json):
//   node teste-0032.mjs C:/Projetos/TyronGestão
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const mig = n => readFileSync(`${repo}/supabase/migrations/${n}`, 'utf8')
const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
const jiti = createJiti(`${repo}/package.json`, { alias: { '@': `${repo}/src` } })
const { paginaPncp } = await jiti.import(`${repo}/src/lib/pncp.ts`)
async function coletarPncp(agora) {
  const oportunidades = []
  for (let p = 1, total = 1; p <= total; p++) {
    const r = await paginaPncp(agora.toISOString().slice(0, 10), p, AbortSignal.timeout(60_000))
    oportunidades.push(...r.itens); total = r.totalPaginas
  }
  return { atualizada: agora.toISOString(), oportunidades }
}
const { sincronizarFonte } = await jiti.import(`${repo}/src/lib/coletasComplementares.ts`)

const D = JSON.parse(readFileSync('dados.json', 'utf8')) // gerado pelo teste-0031

// ── Respostas reais servidas do cache ───────────────────────────────────────
const paginasPncp = [0, 1, 2, 3].map(i => D.pncp.slice(i * 50, i * 50 + 50))
globalThis.fetch = async url => {
  const u = new URL(String(url))
  const corpo = (dados, status = 200) => new Response(JSON.stringify(dados), { status })
  if (u.hostname === 'pncp.gov.br') {
    return corpo({ data: paginasPncp[Number(u.searchParams.get('pagina')) - 1], totalPaginas: paginasPncp.length })
  }
  if (u.hostname === 'dadosabertos.compras.gov.br') {
    const comDados = u.searchParams.get('codigoModalidade') === '6'
    return corpo({ resultado: comDados ? D.compras : [], totalPaginas: comDados ? 1 : 0 })
  }
  if (u.hostname === 'dados.tcerj.tc.br') {
    return corpo({ Licitacoes: u.searchParams.get('inicio') === '0' ? D.tce : [] })
  }
  throw new Error('URL inesperada ' + u)
}

// ── Banco ───────────────────────────────────────────────────────────────────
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
`)
for (const m of ['0018_monitoramento_pncp.sql','0019_licitacao_versoes_fonte.sql','0020_coletas_complementares.sql',
  '0021_indicadores_catalogo.sql','0022_licitacao_municipios_ibge.sql','0023_licitacao_regioes_ibge.sql',
  '0024_licitacao_papeis_territoriais.sql','0025_licitacao_evidencia_execucao.sql','0026_licitacao_revisao_local.sql',
  '0031_licitacao_oportunidades.sql']) await db.exec(mig(m))

const down31 = mig('0031_licitacao_oportunidades.down.sql')
await db.exec('create schema ref;' + down31.slice(down31.indexOf('create or replace view public.licitacao_catalogo'), down31.indexOf('drop function'))
  .replaceAll('create or replace view public.licitacao_', 'create view ref.').replaceAll('from public.licitacao_catalogo c', 'from ref.catalogo c'))

// Cliente mínimo com a interface do supabase-js usada pelos coletores, executando como service_role.
function cliente() {
  const executar = async (sql, params) => {
    await db.exec('set role service_role')
    try { return await db.query(sql, params) } finally { await db.exec('reset role') }
  }
  const erro = e => ({ data: null, error: { message: e.message, code: e.code } })
  return {
    rpc: async (nome, args) => {
      try {
        // Como o código anterior à 0036, sem p_rejeicoes, p_ajustes nem p_ignorados (veja clienteAnterior0036 em apoio.mjs).
        const chaves = Object.keys(args).filter(k => !['p_rejeicoes', 'p_ajustes', 'p_ignorados'].includes(k))
        const { rows } = await executar(`select public.${nome}(${chaves.map((k, i) => `${k} => $${i + 1}`).join(',')}) r`,
          chaves.map(k => typeof args[k] === 'object' && args[k] !== null ? JSON.stringify(args[k]) : args[k]))
        return { data: rows[0].r, error: null }
      } catch (e) { return erro(e) }
    },
    from: tabela => {
      // Cada operação começa um construtor novo, como no supabase-js.
      const construtor = (operacao, valores = null) => {
      const filtros = []
      const where = inicio => {
        let n = inicio
        return filtros.length ? ' where ' + filtros.map(([c, op]) => op === 'is' ? `${c} is null` : `${c} = $${++n}`).join(' and ') : ''
      }
      const params = () => filtros.filter(([, op]) => op === 'eq').map(([, , v]) => v)
      const q = {
        select: () => q,
        eq: (c, v) => { filtros.push([c, 'eq', v]); return q },
        is: (c) => { filtros.push([c, 'is']); return q },
        async executar() {
          try {
            if (operacao === 'insert') {
              const k = Object.keys(valores)
              return { data: (await executar(`insert into public.${tabela}(${k}) values(${k.map((_, i) => '$' + (i + 1))}) returning *`, Object.values(valores))).rows, error: null }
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

// Estado anterior a 1.055: formato antigo gravado em produção.
function antigoPncp(r) {
  const p = /^(\d{14})-1-(\d+)\/(\d{4})$/.exec(r.numeroControlePNCP)
  if (!p || r.situacaoCompraId !== 1 || !r.objetoCompra) return null
  return { id: r.numeroControlePNCP, objeto: r.objetoCompra, orgao: r.orgaoEntidade.razaoSocial, cnpj: p[1],
    municipio: r.unidadeOrgao.municipioNome, modalidade: r.modalidadeNome, valor: (r.valorTotalEstimado ?? 0) > 0 ? r.valorTotalEstimado : null,
    publicada: r.dataPublicacaoPncp, abertura: r.dataAberturaProposta, prazo: r.dataEncerramentoProposta,
    link: `https://pncp.gov.br/app/editais/${p[1]}/${p[3]}/${Number(p[2])}` }
}
const antigos = D.pncp.map(antigoPncp).filter(Boolean)
await db.query('select public.salvar_coleta_pncp($1,$2)', ['2026-12-10T10:00:00Z', JSON.stringify(antigos)])

async function comparar(etapa) {
  for (const [nome, ordem] of [['catalogo', 'chave'], ['consulta', 'chave'], ['fontes_revisao', 'fonte, identificador']]) {
    const a = (await db.query(`select * from public.licitacao_${nome} order by ${ordem}`)).rows
    const b = (await db.query(`select * from ref.${nome} order by ${ordem}`)).rows
    assert.deepEqual(a, b, `${etapa}: ${nome} divergiu`)
  }
  console.log(`  ${etapa}: visões iguais às definições originais`)
}
const contar = async sql => (await db.query(sql)).rows[0].n

// ── Aplica 0032 sobre dados no formato antigo ───────────────────────────────
const antes = await contar('select count(*)::int n from public.licitacao_oportunidades')
await db.exec(mig('0032_licitacao_campos_oficiais.sql'))
assert.equal(await contar('select count(*)::int n from public.licitacao_oportunidades'), antes)
assert.equal(await contar('select count(*)::int n from public.licitacao_oportunidades where situacao_id is not null'), 0)
console.log(`0032 aplicada sobre ${antes} registros no formato antigo; campos novos nulos`)
await comparar('após 0032')

// ── Coletores reais ─────────────────────────────────────────────────────────
const coleta = await coletarPncp(new Date('2026-12-12T10:00:00Z'))
const situacoes = Object.groupBy(coleta.oportunidades, o => o.situacaoId)
console.log(`coletarPncp: ${coleta.oportunidades.length} registros (situações: ${Object.entries(situacoes).map(([k, v]) => k + '=' + v.length).join(', ')}); antes ${antigos.length}`)
assert.ok(coleta.oportunidades.length >= antigos.length)
const versoesAntes = await contar('select count(*)::int n from public.licitacao_versoes_fonte')
await cliente().rpc('salvar_coleta_pncp', { p_atualizada: coleta.atualizada, p_oportunidades: coleta.oportunidades })
const novasVersoes = await contar('select count(*)::int n from public.licitacao_versoes_fonte') - versoesAntes
assert.equal(novasVersoes, coleta.oportunidades.length) // formato novo cria uma versão por registro, uma única vez

for (const fonte of ['Compras.gov.br', 'TCE-RJ']) {
  const r = await sincronizarFonte(cliente(), fonte, '2026-12-11')
  assert.equal(r.estado, 'concluída', `${fonte}: ${JSON.stringify(r)}`)
}
await comparar('após coletores reais')

const { rows: [c] } = await db.query(`select
  count(*) filter (where 'PNCP' = any(fontes))::int as pncp,
  count(*) filter (where 'PNCP' = any(fontes) and (situacao_id is null or esfera is null or uf is null or unidade_ibge is null or atualizada_fonte is null or processo is null))::int as pncp_incompletos,
  count(*) filter (where 'PNCP' = any(fontes) and situacao_id <> 1)::int as pncp_nao_divulgadas,
  count(*) filter (where 'PNCP' = any(fontes) and plataforma is not null)::int as com_plataforma,
  count(*) filter (where fontes = '{Compras.gov.br}')::int as compras,
  count(*) filter (where fontes = '{Compras.gov.br}' and (situacao_id is null or esfera is null or unidade_ibge is null or orgao_cnpj is null))::int as compras_incompletos,
  count(*) filter (where fontes = '{Compras.gov.br}' and abertura_em is not null)::int as compras_com_abertura,
  count(*) filter (where unidade_ibge is not null and unidade_ibge / 100000 <> 33)::int as unidade_fora_rj,
  count(*) filter (where 'PNCP' = any(fontes) and unidade_ibge is not null and not exists (select 1 from public.licitacao_municipios m where m.codigo_ibge = unidade_ibge))::int as ibge_desconhecido,
  count(*) filter (where fontes = '{TCE-RJ}' and situacao_id is null)::int as tce
  from public.licitacao_oportunidades`)
console.log('checagens', c)
assert.equal(c.pncp_incompletos, 0)
assert.equal(c.compras_incompletos, 0)
assert.equal(c.ibge_desconhecido, 0)
assert.ok(c.compras_com_abertura > 0)

// Repetir as coletas não cria versões.
const total = await contar('select count(*)::int n from public.licitacao_versoes_fonte')
await cliente().rpc('salvar_coleta_pncp', { p_atualizada: '2026-12-13T10:00:00Z', p_oportunidades: coleta.oportunidades })
const repeticao = await sincronizarFonte(cliente(), 'TCE-RJ', '2026-12-12')
assert.equal(repeticao.estado, 'concluída')
assert.equal(await contar('select count(*)::int n from public.licitacao_versoes_fonte'), total)
console.log('  repetição das coletas sem novas versões')

// Busca pelo texto da informação complementar.
const termo = coleta.oportunidades.find(o => o.informacaoComplementar?.length > 20)
if (termo) {
  const palavra = termo.informacaoComplementar.normalize('NFD').replace(/\p{Diacritic}/gu, '').match(/[a-z]{7,}/i)?.[0]
  const n = await contar(`select count(*)::int n from public.licitacao_oportunidades where chave = '${termo.id}' and busca @@ plainto_tsquery('portuguese', public.licitacao_sem_acento('${palavra}'))`)
  assert.equal(n, 1); console.log(`  busca encontra "${palavra}" na informação complementar`)
}

// ── Reversão e reaplicação ──────────────────────────────────────────────────
await db.exec(mig('0032_licitacao_campos_oficiais.down.sql'))
await comparar('após reversão da 0032')
await db.exec(mig('0032_licitacao_campos_oficiais.sql'))
await comparar('após reaplicar 0032')
assert.equal(await contar(`select count(*)::int n from public.licitacao_oportunidades where 'PNCP' = any(fontes) and situacao_id is null`), 0)
console.log('OK — todos os testes passaram')
