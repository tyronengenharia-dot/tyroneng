// Impede publicar o site com dado pendente (brief 10: "falha o build de produção
// se encontrar [Nº], [NOME], [X]…").
//
// Só bloqueia quando o site está ligado (SITE_PUBLICO=1). Com o site desligado,
// o build segue normalmente — o admin não pode ficar refém de conteúdo do site —
// e o script apenas lista as pendências.
//
// Uso: node scripts/check-placeholders.mjs   (roda antes de `next build`)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pastas = ['src/app/(site)', 'src/components/site', 'src/content']
// Ignorados: as definições dos marcadores e o componente que só desenha o marcador
// de um dado que vem de src/content (o dado em si é contado lá).
const ignorar = new Set([
  'src/content/pendente.ts',
  'src/components/site/Pendente.tsx',
  'src/components/site/FotoFundo.tsx',
])
// REFERENCIA( marca foto que não é obra da Tyron (src/content/fotos.ts)
const padrao = /(?:PENDENTE|REFERENCIA)\(\s*['"`]([^'"`]+)|<Pendente>([^<]*)</g

function arquivos(dir) {
  const abs = path.join(raiz, dir)
  if (!fs.existsSync(abs)) return []
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap(e => {
    const rel = path.posix.join(dir, e.name)
    if (e.isDirectory()) return arquivos(rel)
    return /\.(tsx?|mdx?)$/.test(e.name) && !ignorar.has(rel) ? [rel] : []
  })
}

const achados = []
for (const rel of pastas.flatMap(arquivos)) {
  // Lê o arquivo inteiro: o formatador pode quebrar `PENDENTE(` e o texto em linhas diferentes.
  const texto = fs.readFileSync(path.join(raiz, rel), 'utf8')
  for (const m of texto.matchAll(padrao)) {
    const linha = texto.slice(0, m.index).split('\n').length
    achados.push(`${rel}:${linha}  [${(m[1] ?? m[2]).trim().replace(/\s+/g, ' ')}]`)
  }
}

const ligado = process.env.SITE_PUBLICO === '1'

if (achados.length === 0) {
  console.log('check-placeholders: nenhum dado pendente no site.')
} else if (ligado) {
  console.error(`check-placeholders: ${achados.length} dado(s) pendente(s) — o site não pode ser publicado:`)
  for (const a of achados) console.error('  ' + a)
  process.exit(1)
} else {
  console.log(`check-placeholders: ${achados.length} dado(s) pendente(s); site desligado (SITE_PUBLICO≠1), build segue.`)
}
