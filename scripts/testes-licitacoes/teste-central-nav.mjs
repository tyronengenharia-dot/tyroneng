// Teste da barra de módulos da Central de Licitações (2.083; Oportunidades única desde o 2.037).
// Uso: node teste-central-nav.mjs C:/Projetos/TyronGestão
import { writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const falsos = fileURLToPath(new URL('./falsos-nav/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'navigation.mjs', 'export const usePathname = () => globalThis.__caminho')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: { 'next/navigation': falsos + 'navigation.mjs', '@': `${repo}/src` } })
const { CentralNav, moduloAtivo, MODULOS_CENTRAL } = await jiti.import(`${repo}/src/components/licitacoes/CentralNav.tsx`)

const B = '/admin/licitacao'
const casos = {
  [B]: B, [`${B}/minhas`]: `${B}/minhas`, [`${B}/0b6f5c2e-1111-4222-8333-944455556666`]: `${B}/minhas`,
  [`${B}/monitoramento`]: `${B}/monitoramento`,
  [`${B}/monitoramento/dashboard`]: `${B}/monitoramento/dashboard`,
  [`${B}/monitoramento/relatorios`]: `${B}/monitoramento/relatorios`,
  [`${B}/monitoramento/calendario`]: `${B}/monitoramento/calendario`,
  [`${B}/monitoramento/catalogo`]: `${B}/monitoramento`,
  [`${B}/monitoramento/revisao`]: `${B}/monitoramento`,
  [`${B}/monitoramento/fontes`]: `${B}/monitoramento/fontes`,
  [`${B}/monitoramento/categorias`]: `${B}/monitoramento/categorias`,
  [`${B}/monitoramento/armazenamento`]: `${B}/monitoramento/armazenamento`,
  [`${B}/monitoramento/mapa`]: `${B}/monitoramento/mapa`,
  [`${B}/monitoramento/kanban`]: `${B}/monitoramento/kanban`,
  [`${B}/monitoramentox`]: `${B}/minhas`, '/admin/obras': null, '/admin/licitacaox': null,
}
for (const [caminho, esperado] of Object.entries(casos)) assert.equal(moduloAtivo(caminho), esperado, caminho)
console.log('módulo ativo: Painel só no endereço exato; o mais específico nos demais; detalhe antigo em Minhas licitações; catálogo antigo e revisão em Oportunidades; fora da Central, nenhum')

const rotulos = MODULOS_CENTRAL.flat().map(m => m.nome)
assert.deepEqual(MODULOS_CENTRAL.map(g => g.map(m => m.nome)), [['Painel', 'Minhas licitações', 'Kanban'], ['Oportunidades', 'Calendário', 'Mapa', 'Indicadores', 'Relatórios'], ['Fontes e coletas', 'Categorias', 'Armazenamento']])
for (const [caminho, esperado] of Object.entries(casos)) {
  globalThis.__caminho = caminho
  const html = renderToStaticMarkup(React.createElement(CentralNav))
  const atuais = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>/g)]
  assert.equal(atuais.length, esperado ? 1 : 0, caminho)
  if (esperado) assert.match(atuais[0][0], new RegExp(`href="${esperado}"`))
  assert.equal([...html.matchAll(/<a /g)].length, 11)
}
const html = renderToStaticMarkup(React.createElement(CentralNav))
assert.match(html, /<nav aria-label="Central de Licitações"/)
assert.ok(rotulos.every(r => html.includes(r)))
console.log('barra: dez módulos em três grupos (gestão, procura, configuração), um só marcado como atual, com rótulo acessível')
console.log('OK — todos os testes passaram')
