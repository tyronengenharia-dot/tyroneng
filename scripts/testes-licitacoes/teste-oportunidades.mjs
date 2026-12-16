// Teste das regras da tela única de Oportunidades (2.037, 2.035): vista, ordem, colunas, página,
// URL canônica, consulta inicial (última da conta, monitor antigo ou recorte de engenharia) e prazo.
// Uso: node teste-oportunidades.mjs C:/Projetos/TyronGestão
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { alias: { '@': `${repo}/src` } })
const O = await jiti.import(`${repo}/src/lib/licitacaoOportunidades.ts`)
const { lerFiltro, TERMOS_ENGENHARIA } = await jiti.import(`${repo}/src/lib/licitacaoFiltros.ts`)

// Vista: padrões e valores inválidos ignorados.
const v = (q) => { const p = new URLSearchParams(q); return O.lerVista(p, lerFiltro(p)) }
assert.deepEqual(v(''), { vista: 'cards', ordem: 'atualizada', colunas: O.COLUNAS_PADRAO, pagina: 1, todas: false })
assert.equal(v('abertas=1').ordem, 'prazo')
assert.deepEqual(v('vista=tabela&ordem=valor&colunas=prazo,xx,orgao,prazo&pagina=3&todas=1'),
  { vista: 'tabela', ordem: 'valor', colunas: ['prazo', 'orgao'], pagina: 3, todas: true })
assert.deepEqual(v('colunas=orgao&colunas=valor').colunas, ['orgao', 'valor'])   // caixas do formulário
assert.deepEqual([v('vista=mosaico').vista, v('ordem=drop').ordem, v('pagina=-4').pagina, v('pagina=abc').pagina, v('pagina=999999999').pagina],
  ['cards', 'atualizada', 1, 1, 100000])
assert.deepEqual(v({ ordem: ['novas', 'valor'], vista: undefined }), v('ordem=novas'))   // objeto do Next
const pagina = (await import('node:fs')).readFileSync(`${repo}/src/app/admin/licitacao/monitoramento/page.tsx`, 'utf8')
const lidas = pagina.match(/const COLUNAS_LIDAS = ([^\n]+\n[^\n]+)/)[1].replace(/['+\s]/g, '').split(',')
for (const o of Object.values(O.ORDENS)) assert.ok(lidas.includes(o.coluna), `ordem por ${o.coluna} sem a coluna lida`)
console.log('vista: cards ou tabela, ordem padrão pelo prazo só nas abertas, colunas válidas sem repetição, página limitada')

// URL canônica: sem padrões; sem filtro, todas=1.
const c = (f, vista) => O.paramsOportunidades(f, vista).toString()
assert.equal(c({}), 'todas=1')
assert.equal(c({ abertas: true }, { ordem: 'prazo', colunas: O.COLUNAS_PADRAO, pagina: 1, vista: 'cards' }), 'abertas=1')
assert.equal(c({ abertas: true }, { ordem: 'valor', vista: 'tabela', colunas: ['orgao'], pagina: 2 }),
  'abertas=1&vista=tabela&ordem=valor&colunas=orgao&pagina=2')
assert.equal(c({}, { vista: 'tabela' }), 'vista=tabela&todas=1')
// 2.036 · lista compacta: lida, gravada na URL e com 100 por página; forma desconhecida volta a cards.
assert.equal(v('vista=lista&pagina=2').vista, 'lista')
assert.equal(c({ abertas: true }, { vista: 'lista', ordem: 'prazo', pagina: 2 }), 'abertas=1&vista=lista&pagina=2')
assert.equal(v('vista=toString').vista, 'cards')
assert.equal(v('vista=xx').vista, 'cards')
assert.deepEqual(Object.entries(O.VISTAS).map(([k, x]) => [k, x.porPagina]), [['cards', 24], ['tabela', 50], ['lista', 100]])
assert.equal(O.consultaInicial([{ contexto: 'oportunidades', valor: { consulta: 'busca=ponte&vista=lista' } }]), 'busca=ponte&vista=lista')
assert.equal(O.linkOportunidades({ favoritos: true }), '/admin/licitacao/monitoramento?favoritos=1')
// Ida e volta: a URL canônica relida dá o mesmo filtro e a mesma vista.
const ida = new URLSearchParams(c({ termos: ['obra', 'reforma'], valorMin: 1000, fontes: ['PNCP'] }, { vista: 'tabela', ordem: 'novas', colunas: ['prazo'] }))
const volta = lerFiltro(ida)
assert.deepEqual(volta, { termos: ['obra', 'reforma'], fontes: ['PNCP'], valorMin: 1000 })
assert.equal(O.paramsOportunidades(volta, O.lerVista(ida, volta)).toString(), ida.toString())
console.log('URL canônica: sem valores padrão, todas=1 quando não há filtro, ida e volta estáveis')

// Consulta inicial.
const inicial = O.consultaInicial([])
assert.deepEqual(lerFiltro(new URLSearchParams(inicial)), { abertas: true, termos: TERMOS_ENGENHARIA })
assert.equal(O.consultaInicial([{ contexto: 'oportunidades', valor: { consulta: 'busca=ponte&vista=tabela&busca=&lixo=1&uf=rj,zzz9' } }]),
  'busca=ponte&uf=RJ&vista=tabela')
assert.equal(O.consultaInicial([{ contexto: 'oportunidades', valor: { consulta: '' } }]), 'todas=1')
assert.equal(O.consultaInicial([{ contexto: 'monitor_pncp', valor: { termos: 'escola, creche', cidade: 'Niterói', orgao: '', minimo: '50000' } }]),
  'busca=escola%2Ccreche&municipio=Niter%C3%B3i&valorMin=50000&abertas=1')
assert.equal(O.consultaInicial([{ contexto: 'monitor_pncp', valor: { termos: 'x' } }, { contexto: 'oportunidades', valor: { consulta: 'favoritos=1' } }]),
  'favoritos=1')   // a da tela nova tem prioridade
assert.equal(O.consultaInicial([{ contexto: 'oportunidades', valor: { consulta: 42 } }]), inicial)   // valor estranho: recorte inicial
console.log('consulta inicial: a última da conta (revalidada), senão a do monitor antigo convertida, senão abertas de engenharia')

assert.equal(O.temVazio({ busca: '', vista: 'cards' }), true)
assert.equal(O.temVazio({ busca: 'obra', colunas: ['orgao', ' '] }), true)
assert.equal(O.temVazio({ busca: 'obra', abertas: '1' }), false)

// Prazo: períodos de 24 h inteiros.
const agora = Date.parse('2026-12-13T12:00:00-03:00')
const d = (iso) => O.diasAte(iso, agora)
assert.deepEqual([d(null), d('lixo'), d('2026-12-13T17:00:00-03:00'), d('2026-12-14T13:00:00-03:00'), d('2026-12-20T12:00:00-03:00'), d('2026-12-13T11:00:00-03:00')],
  [null, null, 0, 1, 7, -1])
assert.deepEqual([0, 1, 2, 5, 7, 8, -1].map(n => O.rotuloPrazo(n).texto),
  ['vence em menos de 24 h', 'falta 1 dia', 'faltam 2 dias', 'faltam 5 dias', 'faltam 7 dias', 'faltam 8 dias', 'prazo encerrado'])
assert.deepEqual([1, 5, 9].map(n => O.rotuloPrazo(n).cor), ['text-red-300', 'text-amber-300', 'text-zinc-400'])
console.log('formulário em branco volta à URL limpa; prazo em dias inteiros, vermelho até 2 dias e âmbar até 7')
// Página da oportunidade (2.062) e comparação de versões (histórico, 2.063).
assert.equal(O.paginaOportunidade('00394494011170-1-000004/2026'), '/admin/licitacao/monitoramento/oportunidade?chave=00394494011170-1-000004%2F2026')
assert.equal(O.paginaOportunidade('abc', 'historico'), '/admin/licitacao/monitoramento/oportunidade?chave=abc&aba=historico')
assert.equal(new URLSearchParams(O.paginaOportunidade('a&b=c/d').split('?')[1]).get('chave'), 'a&b=c/d')
const cmp = O.compararVersoes(
  { objeto: 'Obra', prazo: '2026-12-10T10:00:00', situacao: 'Divulgada', atualizadaFonte: 'x', uf: null, srp: false },
  { objeto: 'Obra', prazo: '2026-12-17T10:00:00', situacao: 'Divulgada', atualizadaFonte: 'y', uf: 'RJ', esfera: 'M', srp: false, valor: 10 })
assert.deepEqual(cmp, { mudou: ['Prazo da proposta'], novos: ['UF', 'Esfera', 'Valor estimado'] })
assert.deepEqual(O.compararVersoes({ situacaoId: 1, situacao: 'A' }, { situacaoId: 2, situacao: 'B', campoNovo: 'z' }), { mudou: ['Situação'], novos: ['campoNovo'] })
assert.deepEqual(O.compararVersoes({ valor: 10 }, {}), { mudou: ['Valor estimado'], novos: [] })   // campo que sumiu conta como mudança
console.log('página da oportunidade com endereço estável; histórico separa o que mudou do que a fonte passou a trazer')
console.log('OK — todos os testes passaram')
