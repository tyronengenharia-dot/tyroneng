// Teste da 0042 (1.044 · categorias e subcategorias editáveis da triagem).
// Uso: node teste-0042.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import { writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, criarBanco, comoUsuario, contar, migracao } from './apoio.mjs'

const repo = process.argv[2]
const MIGRACOES = [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql', '0041_licitacao_eventos.sql',
  '0042_licitacao_categorias.sql']
const GESTOR = '00000000-0000-0000-0000-000000000003'
const db = await criarBanco(repo, MIGRACOES)
await db.exec(`insert into auth.users values ('${GESTOR}', 'gestor@x'); insert into public.profiles values ('${GESTOR}', 'gestor')`)

const como = (usuario, sql, params, papel = 'authenticated') => comoUsuario(db, usuario, papel, () => db.query(sql, params))
const salvar = async (usuario, id, pai, nome, { descricao = null, ordem = 0, ativa = true } = {}) =>
  (await como(usuario, `select public.licitacao_salvar_categoria($1, $2, $3, $4, $5, $6) id`, [id, pai, nome, descricao, ordem, ativa])).rows[0].id
const recusa = async (promessa, padrao) => {
  await assert.rejects(promessa, e => { assert.match(e.message, padrao); return true })
}
const categoria = async id => (await db.query('select * from public.licitacao_categorias where id = $1', [id])).rows[0]
const versoes = () => contar(db, 'select count(*)::int n from public.licitacao_criterios_alteracoes')

// Inclusão, normalização do nome e unicidade sem acento e maiúsculas no mesmo nível.
const obras = await salvar(ADMIN, null, null, '  Obras   civis ', { descricao: ' Construção e reforma de edificações. ', ordem: 1 })
assert.deepEqual([(await categoria(obras)).nome, (await categoria(obras)).descricao], ['Obras civis', 'Construção e reforma de edificações.'])
const infra = await salvar(GESTOR, null, null, 'Infraestrutura', { ordem: 2 })
const predial = await salvar(ADMIN, null, obras, 'Manutenção predial')
const pavimentacao = await salvar(ADMIN, null, infra, 'Pavimentação')
await recusa(salvar(ADMIN, null, null, 'OBRAS CÍVIS'), /^Já existe "OBRAS CÍVIS" neste nível/)
await recusa(salvar(ADMIN, null, obras, 'manutencao PREDIAL'), /^Já existe/)
const predialInfra = await salvar(ADMIN, null, infra, 'Manutenção predial')   // mesmo nome em outra categoria
await recusa(salvar(ADMIN, null, null, ' a '), /^O nome deve ter de 2 a 80 caracteres\.$/)
await recusa(salvar(ADMIN, null, null, 'x'.repeat(81)), /de 2 a 80/)
await recusa(salvar(ADMIN, null, null, 'Limpeza', { descricao: 'x'.repeat(501) }), /até 500 caracteres/)
await recusa(salvar(ADMIN, null, null, 'Limpeza', { ordem: 10000 }), /de 0 a 9999/)
console.log('inclusão: nome e descrição normalizados; nome único no mesmo nível sem acento e maiúsculas; mesmo nome em outra categoria; limites')

// Dois níveis.
await recusa(salvar(ADMIN, null, predial, 'Elétrica'), /^Uma subcategoria só pode ficar dentro de uma categoria principal\.$/)
await recusa(salvar(ADMIN, obras, infra, 'Obras civis'), /^"Obras civis" tem subcategorias: mova ou exclua/)
await recusa(salvar(ADMIN, obras, obras, 'Obras civis'), /^Uma categoria não pode ficar dentro dela mesma\.$/)
await recusa(salvar(ADMIN, null, 999, 'Elétrica'), /^Categoria principal não encontrada\.$/)
await recusa(salvar(ADMIN, 999, null, 'Elétrica'), /^Categoria não encontrada\. Atualize a página\.$/)
// Subcategoria muda de categoria; categoria sem subcategorias vira subcategoria.
await salvar(ADMIN, predialInfra, obras, 'Reforma de escolas')
assert.equal((await categoria(predialInfra)).pai_id, obras)
const limpeza = await salvar(ADMIN, null, null, 'Limpeza urbana')
await salvar(ADMIN, limpeza, infra, 'Limpeza urbana')
assert.equal((await categoria(limpeza)).pai_id, infra)
console.log('dois níveis: sem terceiro nível, sem mover categoria com subcategorias, sem autorreferência; subcategoria muda de categoria')

// Ativação.
await salvar(ADMIN, infra, null, 'Infraestrutura', { ordem: 2, ativa: false })
assert.deepEqual((await db.query('select ativa from public.licitacao_categorias where id = any($1) order by id', [[infra, pavimentacao, limpeza]])).rows.map(r => r.ativa), [false, false, false])
assert.equal((await categoria(predial)).ativa, true)
await recusa(salvar(ADMIN, pavimentacao, infra, 'Pavimentação'), /^Ative a categoria "Infraestrutura" antes/)
await recusa(salvar(ADMIN, null, infra, 'Drenagem'), /^Ative a categoria "Infraestrutura" antes/)
await salvar(ADMIN, null, infra, 'Drenagem', { ativa: false })   // inativa dentro de inativa pode
await salvar(ADMIN, infra, null, 'Infraestrutura', { ordem: 2 })
assert.equal((await categoria(pavimentacao)).ativa, false)   // reativar a principal não reativa as subcategorias
await salvar(ADMIN, pavimentacao, infra, 'Pavimentação')
console.log('ativação: desativar a principal desativa as subcategorias; subcategoria ativa só em principal ativa')

// Exclusão.
await recusa(como(ADMIN, 'select public.licitacao_excluir_categoria($1)', [obras]), /^"Obras civis" tem subcategorias: exclua ou mova/)
await como(ADMIN, 'select public.licitacao_excluir_categoria($1)', [predialInfra])
assert.equal(await categoria(predialInfra), undefined)
await recusa(como(ADMIN, 'select public.licitacao_excluir_categoria($1)', [predialInfra]), /^Categoria não encontrada/)
// Referência futura (termos e classificações): a exclusão vira orientação para desativar.
await db.exec(`create table public.uso_futuro(categoria_id bigint references public.licitacao_categorias(id) on delete restrict);
  insert into public.uso_futuro values (${pavimentacao})`)
await recusa(como(ADMIN, 'select public.licitacao_excluir_categoria($1)', [pavimentacao]), /^"Pavimentação" já é usada na triagem: desative em vez de excluir\.$/)
await db.exec('drop table public.uso_futuro')
console.log('exclusão: bloqueada com subcategorias ou em uso (orientando a desativar); categoria inexistente')

// Histórico e versão dos critérios.
const antes = await versoes()
await salvar(ADMIN, predial, obras, 'Manutenção predial')   // sem mudança: não cria versão
assert.equal(await versoes(), antes)
await salvar(GESTOR, predial, obras, 'Manutenção predial', { descricao: 'Conservação de prédios públicos.' })
const ultima = (await db.query('select * from public.licitacao_criterios_alteracoes order by versao desc limit 1')).rows[0]
assert.equal(ultima.versao, antes + 1)
assert.equal(ultima.autor, GESTOR)
assert.equal(ultima.operacao, 'alteração')
assert.deepEqual([ultima.antes.descricao, ultima.depois.descricao], [null, 'Conservação de prédios públicos.'])
const porOperacao = Object.fromEntries((await db.query(`select operacao, count(*)::int n from public.licitacao_criterios_alteracoes group by 1`)).rows.map(r => [r.operacao, r.n]))
assert.deepEqual(porOperacao, { 'inclusão': 7, 'alteração': 8, 'exclusão': 1 })
await db.exec(`select set_config('request.jwt.claim.sub', '', false); insert into public.licitacao_categorias (nome) values ('Carga do service_role')`)   // 1.045: carga direta
assert.equal((await db.query('select autor, operacao from public.licitacao_criterios_alteracoes order by versao desc limit 1')).rows[0].autor, null)
await assert.rejects(db.query(`insert into public.licitacao_categorias (nome, pai_id) values ('Terceiro nível', ${predial})`), /principal/)
console.log('histórico: cada mudança é uma versão com autor e antes/depois; salvar sem mudança não versiona; carga direta validada')

// Permissões.
await recusa(salvar(SEM_PERFIL, null, null, 'Sem perfil'), /^Acesso restrito à gestão\.$/)
await recusa(como(SEM_PERFIL, 'select public.licitacao_excluir_categoria($1)', [predial]), /^Acesso restrito/)
assert.equal((await como(SEM_PERFIL, 'select count(*)::int n from public.licitacao_categorias')).rows[0].n, 0)
assert.equal((await como(SEM_PERFIL, 'select count(*)::int n from public.licitacao_criterios_alteracoes')).rows[0].n, 0)
assert.ok((await como(GESTOR, 'select count(*)::int n from public.licitacao_categorias')).rows[0].n > 0)
await recusa(como('', 'select public.licitacao_salvar_categoria(null, null, $1)', ['Anônimo'], 'anon'), /permission denied/)
await recusa(como('', 'select * from public.licitacao_categorias', [], 'anon'), /permission denied/)
await recusa(como(ADMIN, `insert into public.licitacao_categorias (nome) values ('Direto')`), /permission denied/)
await recusa(como(ADMIN, `update public.licitacao_categorias set ativa = false`), /permission denied/)
await recusa(como(ADMIN, `delete from public.licitacao_criterios_alteracoes`), /permission denied/)
await recusa(como(ADMIN, `select public.licitacao_registrar_criterio()`), /permission denied/)
console.log('permissões: admin e gestor editam e leem; sem perfil não lê nem edita; anônimo negado; sem escrita direta nem no histórico')

// Tela: árvore, histórico legível e página com o componente.
const { createJiti } = createRequire(`${repo}/package.json`)('jiti')
const falsos = fileURLToPath(new URL('./falsos-0042/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'supabaseClient.mjs', `export const supabase = { rpc: async () => ({ error: null }) }`)
writeFileSync(falsos + 'navigation.mjs', `export const useRouter = () => ({ refresh() {} })`)
writeFileSync(falsos + 'supabaseServer.mjs', `export async function createSupabaseServer() {
  return { from: tabela => {
    let colunas = '*', ordem = '', limite = ''
    const q = { select: c => { colunas = c; return q }, order: (c, o) => { ordem = ' order by ' + c + (o?.ascending === false ? ' desc' : ''); return q },
      limit: n => { limite = ' limit ' + n; return q },
      then: (ok, falha) => globalThis.__consultar('select ' + colunas + ' from public.' + tabela + ordem + limite).then(ok, falha) }
    return q
  } }
}`)
globalThis.__consultar = async sql => ({ data: (await como(ADMIN, sql)).rows, error: null })
const jiti = createJiti(`${repo}/package.json`, { jsx: true, alias: {
  '@/lib/supabaseClient': falsos + 'supabaseClient.mjs', '@/lib/supabaseServer': falsos + 'supabaseServer.mjs',
  'next/navigation': falsos + 'navigation.mjs', '@': `${repo}/src` } })
const { arvoreCategorias, descreverAlteracao } = await jiti.import(`${repo}/src/lib/licitacaoCategorias.ts`)
const lista = (await db.query('select id, pai_id, nome, descricao, ordem, ativa, atualizada_em from public.licitacao_categorias')).rows
const arvore = arvoreCategorias(lista)
assert.deepEqual(arvore.map(c => [c.nome, c.subcategorias.map(s => s.nome)]),
  [['Carga do service_role', []], ['Obras civis', ['Manutenção predial']], ['Infraestrutura', ['Drenagem', 'Limpeza urbana', 'Pavimentação']]])
assert.equal(descreverAlteracao({ operacao: 'alteração', antes: { nome: 'A', ativa: true, ordem: 1 }, depois: { nome: 'B', ativa: false, ordem: 1 } }), '"B" renomeada de "A", desativada')
assert.equal(descreverAlteracao({ operacao: 'exclusão', antes: { nome: 'A' }, depois: null }), '"A" excluída')

const React = createRequire(`${repo}/package.json`)('react')
globalThis.React = React
const { renderToStaticMarkup } = createRequire(`${repo}/package.json`)('react-dom/server')
const { default: Pagina } = await jiti.import(`${repo}/src/app/admin/licitacao/monitoramento/categorias/page.tsx`)
const html = renderToStaticMarkup(await Pagina())
for (const texto of ['Categorias da triagem', 'Obras civis', 'Manutenção predial', 'Conservação de prédios públicos.', 'Pavimentação',
  'Drenagem', 'Inativa', '3 subcategorias', 'Nova subcategoria em Obras civis', 'Nova categoria principal',
  'Histórico dos critérios', '"Manutenção predial" descrição alterada', 'Subcategoria de Infraestrutura'])
  assert.ok(html.includes(texto.replaceAll('"', '&quot;')), texto)
assert.match(html, /3 categorias e 2 subcategorias ativas · versão dos critérios \d+/)
const { CategoriasLicitacao } = await jiti.import(`${repo}/src/components/licitacoes/CategoriasLicitacao.tsx`)
assert.match(renderToStaticMarkup(React.createElement(CategoriasLicitacao, { categorias: [] })), /Nenhuma categoria cadastrada/)
console.log('tela: árvore ordenada, inativas marcadas, contagens, versão e histórico legível')

// Reversão e reaplicação.
await db.exec(migracao(repo, '0042_licitacao_categorias.down.sql'))
assert.equal(await contar(db, `select count(*)::int n from pg_proc where proname like 'licitacao_%categoria%' or proname = 'licitacao_registrar_criterio'`), 0)
assert.equal(await contar(db, `select count(*)::int n from pg_tables where tablename in ('licitacao_categorias','licitacao_criterios_alteracoes')`), 0)
await db.exec(migracao(repo, '0042_licitacao_categorias.sql'))
assert.equal(await salvar(ADMIN, null, null, 'Obras civis'), 1)
console.log('reversão e reaplicação limpas')
console.log('OK — todos os testes passaram')
