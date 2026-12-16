// Teste do quadro do Kanban (2.069, 2.070, 2.038): componente desenhado com cartões de exemplo, com e
// sem permissão de mover (sem a 0051). Uso: node teste-kanban.mjs C:/Projetos/TyronGestão
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const falsos = fileURLToPath(new URL('./falsos-kanban/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'navigation.mjs', 'export const useRouter = () => ({ refresh() {}, push() {} }); export const usePathname = () => "/"')
writeFileSync(falsos + 'supabase.mjs', 'export const supabase = {}')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true, alias: {
  'next/navigation': falsos + 'navigation.mjs', '@/lib/supabaseClient': falsos + 'supabase.mjs', '@': `${repo}/src` } })
const { KanbanCliente } = await jiti.import(`${repo}/src/components/licitacoes/KanbanCliente.tsx`)
const { CentralNav } = await jiti.import(`${repo}/src/components/licitacoes/CentralNav.tsx`)

const tresDias = new Date(Date.now() - 3.2 * 86_400_000).toISOString()
const cartoes = [
  { tipo: 'oportunidade', chave: 'op/1', etapa: 'nova', titulo: 'Pavimentação de ruas', orgao: 'PREFEITURA X', valor: 1_850_000, prazo: '2026-12-21T13:00:00Z', municipio: 'Niterói' },
  { tipo: 'oportunidade', chave: 'op-2', etapa: 'favoritada', titulo: 'Reforma da escola', orgao: null, valor: null, prazo: null, municipio: null },
  { tipo: 'registro', id: 'r1', etapa: 'analise_tecnica', etapaDesde: tresDias, titulo: 'Drenagem do bairro', orgao: 'SECRETARIA Y', valor: 7000,
    entrega: '2026-12-20', disputa: null, responsavel: 'Rodrigo', pendencias: 2, oportunidade: 'op-9', tarefas: { abertas: 3, atrasadas: 1 } },
  { tipo: 'registro', id: 'r2', etapa: 'descartada', etapaDesde: new Date().toISOString(), titulo: 'Fora do escopo', orgao: null, valor: null,
    entrega: null, disputa: null, responsavel: null, pendencias: 0, oportunidade: null },
]
const html = renderToStaticMarkup(React.createElement(KanbanCliente, { cartoes, totais: { nova: 171, favoritada: 1 }, filtro: { abertas: true }, podeMover: true }))
const texto = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.equal([...html.matchAll(/<h2 id="coluna-/g)].length, 17)
assert.match(texto, /Entrada Nova oportunidade 171 .* Entrada Favoritada 1 .* Análise Em análise 0 Nenhuma .* Resultado Descartada 1/)
assert.match(html, /href="\/admin\/licitacao\/monitoramento\/oportunidade\?chave=op%2F1"/)
assert.match(html, /href="\/admin\/licitacao\/minhas\?id=r1"/)
assert.match(texto, /Pavimentação de ruas PREFEITURA X R\$ 1,9 mi Prazo 21\/12 Niterói Fora de Minhas licitações/)
assert.match(texto, /Drenagem do bairro SECRETARIA Y R\$ 7 mil Entrega 20\/12 2 pendências 3 tarefas, 1 atrasada Rodrigo 3 dias nesta etapa/)
assert.match(html, /<span class="inline-flex items-center gap-1 text-red-300"><svg[^>]*lucide-list-todo/)
assert.doesNotMatch(texto, /Fora do escopo[^|]*tarefa/)
assert.match(texto, /Fora do escopo Nesta etapa desde hoje/)
assert.match(texto, /Reforma da escola sua favorita/)
assert.match(html, /href="\/admin\/licitacao\/monitoramento\?abertas=1"[^>]*>Mais 170 na lista/)   // 171 na pesquisa, 1 no quadro
assert.doesNotMatch(texto, /Mais 0 na lista/)
assert.equal([...html.matchAll(/draggable="true"/g)].length, 4)
assert.equal([...html.matchAll(/<select aria-label="Mover /g)].length, 4)
// "Mover para…" agrupa por fase e não repete a etapa atual.
const menu = html.slice(html.indexOf('aria-label="Mover &quot;Drenagem'), html.indexOf('</select>', html.indexOf('aria-label="Mover &quot;Drenagem')))
assert.equal([...menu.matchAll(/<option value="[a-z_]+"/g)].length, 16)
assert.doesNotMatch(menu, /value="analise_tecnica"/)
assert.match(menu, /<optgroup label="Entrada">.*<optgroup label="Análise">.*<optgroup label="Preparação da proposta">.*<optgroup label="Disputa">.*<optgroup label="Resultado">/)
assert.match(html, /role="region" aria-label="Quadro de etapas" tabindex="0"/)
assert.match(html, /aria-live="polite"/)
console.log('quadro: 17 colunas por fase com contagem (Nova com o total da pesquisa), cartões com prazo, valor, pendências, responsável e dias na etapa, links, "Mais N na lista", arrastar e "Mover para…" por fase')

const leitura = renderToStaticMarkup(React.createElement(KanbanCliente, { cartoes, totais: { nova: 1, favoritada: 1 }, filtro: {}, podeMover: false }))
assert.doesNotMatch(leitura, /draggable="true"|<select/)
assert.doesNotMatch(leitura, /Mais \d+ na lista/)
console.log('sem a 0051: só leitura, sem arrastar nem menu')

const nav = renderToStaticMarkup(React.createElement(CentralNav))
const navTexto = nav.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
assert.match(nav, /href="\/admin\/licitacao\/monitoramento\/kanban"/)
assert.match(nav, /title="Armazenamento"[^>]*>.*?<span class="sr-only">Armazenamento<\/span>/)
assert.match(navTexto, /Painel Minhas licitações Kanban Oportunidades/)
console.log('barra: Kanban ao lado de Minhas licitações; configuração só com ícone, nome na dica e para leitor de tela')
rmSync(falsos, { recursive: true, force: true })
console.log('OK — todos os testes passaram')
