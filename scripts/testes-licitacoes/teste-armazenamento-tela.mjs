// Desenha os componentes da guarda e da limpeza com dados de exemplo (a tela real depende da 0047).
// Uso: node teste-armazenamento-tela.mjs C:/Projetos/TyronGestão
import { writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const repo = process.argv[2]
const exigir = createRequire(`${repo}/package.json`)
const React = exigir('react')
globalThis.React = React
const { renderToStaticMarkup } = exigir('react-dom/server')
const falsos = fileURLToPath(new URL('./falsos-armazenamento/', import.meta.url))
mkdirSync(falsos, { recursive: true })
writeFileSync(falsos + 'navigation.mjs', 'export const useRouter = () => ({ refresh() {}, push() {} }); export const usePathname = () => "/"')
writeFileSync(falsos + 'supabase.mjs', 'export const supabase = {}')
const jiti = exigir('jiti').createJiti(`${repo}/package.json`, { jsx: true,
  alias: { 'next/navigation': falsos + 'navigation.mjs', '@/lib/supabaseClient': falsos + 'supabase.mjs', '@': `${repo}/src` } })
const C = await jiti.import(`${repo}/src/components/licitacoes/ArmazenamentoCliente.tsx`)
const A = await jiti.import(`${repo}/src/lib/licitacaoArmazenamento.ts`)
const html = (el, props) => renderToStaticMarkup(React.createElement(el, props))
const texto = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

let h = texto(html(C.GuardaDocumentos, { chave: 'c', guardando: false, verificadaEm: null, erro: null, arquivos: 0, bytes: 0 }))
assert.match(h, /Guardar documentos desta licitação .* Guardar documentos Espaço usado/)
assert.doesNotMatch(h, /Parar de guardar/)
h = texto(html(C.GuardaDocumentos, { chave: 'c', guardando: true, verificadaEm: '2026-12-14T13:00:00Z', erro: 'Edital.pdf: arquivo maior que 50 MB', arquivos: 3, bytes: 2_500_000 }))
assert.match(h, /Documentos guardados pela Central 3 arquivos · 2,4 MB · última verificação em 14\/12\/2026, 10:00/)
assert.match(h, /Na última verificação: Edital\.pdf: arquivo maior que 50 MB/)
assert.match(h, /Atualizar agora Parar de guardar/)
h = texto(html(C.GuardaDocumentos, { chave: 'c', guardando: false, verificadaEm: null, erro: 'antigo', arquivos: 2, bytes: 1024 }))
assert.match(h, /já há 2 cópias, 1 KB/)
assert.doesNotMatch(h, /antigo/)
console.log('aba Documentos: guardar, guardando com última verificação e falha, guarda parada com cópias que ficaram')

const linha = (chave, extra) => ({ chave, objeto: 'Obra ' + chave, orgao: 'PREFEITURA', encerramento_em: '2026-10-01T13:00:00Z', guardando: true, pedida_em: null,
  verificada_em: null, erro: null, status: null, arquivos: 2, bytes: 1000, substituidos: 0, bytes_substituidos: 0, ultimo_guardado: null, ...extra })
const linhas = [linha('a', { bytes: 3 * 1024 ** 2, status: 'perdeu' }), linha('b/2026', { bytes: 9 * 1024 ** 2, guardando: false, substituidos: 1 })]
h = html(C.LimpezaArmazenamento, { linhas, sugestoes: A.sugestoesLimpeza(linhas, Date.parse('2026-12-14T12:00:00Z')) })
const t = texto(h)
assert.match(t, /3 MB Licitações perdidas .* 1 licitação\. Revisar Apagar/)
assert.match(t, /9 MB Encerradas sem participação/)
assert.match(t, /Licitações com documentos guardados \(2\)/)
assert.ok(t.indexOf('Obra b/2026') < t.indexOf('Obra a'), 'maior primeiro')
assert.match(t, /Obra b\/2026 PREFEITURA · guarda parada 01\/10\/2026 Fora de Minhas licitações 2 1 substituída\(s\) 9 MB/)
assert.match(t, /Obra a PREFEITURA · guardando 01\/10\/2026 Perdida 2 3 MB/)
assert.match(h, /href="\/admin\/licitacao\/monitoramento\/oportunidade\?chave=b%2F2026&amp;aba=documentos"/)
assert.equal([...h.matchAll(/type="checkbox"/g)].length, 2)
assert.match(texto(html(C.LimpezaArmazenamento, { linhas: [], sugestoes: [] })), /Nada a sugerir agora: .* Nenhuma licitação com documentos guardados/)
console.log('limpeza: sugestões com espaço e licitações, lista do maior para o menor com situação e link para os documentos, vazio explicado')

h = html(C.LimiteArmazenamento, { atual: A.GB })
assert.match(h, /<option value="1073741824" selected="">1 GB \(plano gratuito do Supabase\)<\/option>/)
assert.equal([...h.matchAll(/<option /g)].length, 5)
assert.match(html(C.LimiteArmazenamento, { atual: 2 * A.GB }), /<option value="2147483648" selected="">2 GB<\/option>/)
assert.match(texto(html(C.LimparOrfaos, { caminhos: ['x'], bytes: 2048 })), /Apagar 2 KB sem registro/)
console.log('limite: opções do plano, valor atual fora da lista preservado; órfãos com o espaço a liberar')
console.log('OK — todos os testes passaram')
