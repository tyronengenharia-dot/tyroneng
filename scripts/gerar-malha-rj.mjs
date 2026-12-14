// 1.058 · Gera src/lib/malhaRj.json, a malha municipal do RJ usada pelo mapa da Central de Licitações,
// e src/lib/municipiosRj.json, só com código e nome.
// Fontes oficiais do IBGE (sem chave de acesso):
//   malha    https://servicodados.ibge.gov.br/api/v3/malhas/estados/33?formato=application/vnd.geo+json&qualidade=intermediaria&intrarregiao=municipio
//   centros  https://servicodados.ibge.gov.br/api/v3/malhas/estados/33/metadados?intrarregiao=municipio
//   nomes    https://servicodados.ibge.gov.br/api/v1/localidades/estados/33/municipios
// Os contornos saem já projetados para a tela (equirretangular corrigida pela latitude média, adequada à
// extensão do estado) e arredondados a 0,1 ponto. O arredondamento é o mesmo para os dois lados de cada
// divisa, então vizinhos continuam encaixados. Rodar de novo só quando o IBGE mudar a malha:
//   node scripts/gerar-malha-rj.mjs
import { writeFileSync } from 'node:fs'

const IBGE = 'https://servicodados.ibge.gov.br/api'
const LARGURA = 1000

async function ler(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(`${r.status} em ${url}`)
  return r.json()
}

const [malha, metadados, nomes] = await Promise.all([
  ler(`${IBGE}/v3/malhas/estados/33?formato=application/vnd.geo%2Bjson&qualidade=intermediaria&intrarregiao=municipio`),
  ler(`${IBGE}/v3/malhas/estados/33/metadados?intrarregiao=municipio`),
  ler(`${IBGE}/v1/localidades/estados/33/municipios`),
])
const nomePorCodigo = new Map(nomes.map(m => [String(m.id), m.nome]))
const centroPorCodigo = new Map(metadados.map(m => [String(m.id), [m.centroide.longitude, m.centroide.latitude]]))
if (malha.features.length !== 92 || nomePorCodigo.size !== 92 || centroPorCodigo.size !== 92)
  throw new Error(`Esperados 92 municípios: malha ${malha.features.length}, nomes ${nomePorCodigo.size}, centros ${centroPorCodigo.size}`)

const poligonos = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
let [x0, y0, x1, y1] = [180, 90, -180, -90]
for (const f of malha.features) for (const p of poligonos(f)) for (const anel of p) for (const [x, y] of anel) {
  x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
}
const cosLat = Math.cos(((y0 + y1) / 2) * Math.PI / 180)
const escala = LARGURA / ((x1 - x0) * cosLat)
const ALTURA = Math.ceil((y1 - y0) * escala)
const r1 = v => Math.round(v * 10) / 10
const projetar = ([lon, lat]) => [r1((lon - x0) * cosLat * escala), r1((y1 - lat) * escala)]

/** Ponto dentro do anel pelo método do raio. */
function dentro([x, y], anel) {
  let d = false
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i], [xj, yj] = anel[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}
const area = anel => Math.abs(anel.reduce((s, [x, y], i) => { const [a, b] = anel[(i + 1) % anel.length]; return s + x * b - a * y }, 0)) / 2

/** Ponto interno de reserva: meio do maior trecho horizontal dentro do maior polígono. */
function pontoInterno(aneis) {
  const anel = aneis[0]
  const ys = anel.map(p => p[1]), [a, b] = [Math.min(...ys), Math.max(...ys)]
  let melhor = null
  for (let k = 1; k < 40; k++) {
    const y = a + ((b - a) * k) / 40
    const cortes = []
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [xi, yi] = anel[i], [xj, yj] = anel[j]
      if ((yi > y) !== (yj > y)) cortes.push(((xj - xi) * (y - yi)) / (yj - yi) + xi)
    }
    cortes.sort((p, q) => p - q)
    for (let c = 0; c + 1 < cortes.length; c += 2)
      if (!melhor || cortes[c + 1] - cortes[c] > melhor.w) melhor = { w: cortes[c + 1] - cortes[c], p: [(cortes[c] + cortes[c + 1]) / 2, y] }
  }
  return melhor.p
}

const municipios = malha.features.map(f => {
  const codigo = String(f.properties.codarea)
  const nome = nomePorCodigo.get(codigo)
  if (!nome) throw new Error(`Sem nome para ${codigo}`)
  const projetados = poligonos(f).map(p => p.map(anel => {
    const pts = []
    for (const q of anel.map(projetar)) if (!pts.length || pts.at(-1)[0] !== q[0] || pts.at(-1)[1] !== q[1]) pts.push(q)
    return pts
  }).filter(anel => anel.length >= 4))
  const d = projetados.map(p => p.map(anel => 'M' + anel.slice(0, -1).map(([x, y]) => `${x} ${y}`).join('L') + 'Z').join('')).join('')
  const maior = projetados.slice().sort((p, q) => area(q[0]) - area(p[0]))[0]
  let centro = projetar(centroPorCodigo.get(codigo)), origem = 'ibge'
  if (!dentro(centro, maior[0])) { centro = pontoInterno(maior).map(r1); origem = 'interno' }
  // geo: centroide do IBGE em graus [longitude, latitude], o mesmo gravado no banco (0050) para medir distâncias.
  return { codigo: Number(codigo), nome, d, centro, origem, geo: centroPorCodigo.get(codigo) }
}).sort((a, b) => a.codigo - b.codigo)

const saida = {
  fonte: 'IBGE · API de malhas v3, qualidade intermediária, e API de localidades v1',
  geradaEm: new Date().toISOString().slice(0, 10),
  largura: LARGURA, altura: ALTURA,
  // Para converter coordenadas: x = (lon - oeste) · cosLat · escala; y = (norte - lat) · escala.
  projecao: { oeste: x0, norte: y1, sul: y0, leste: x1, cosLat: Number(cosLat.toFixed(8)), escala: Number(escala.toFixed(6)) },
  municipios,
}
writeFileSync(new URL('../src/lib/malhaRj.json', import.meta.url), JSON.stringify(saida))
// Só os nomes, para filtros e descrições sem carregar os contornos.
writeFileSync(new URL('../src/lib/municipiosRj.json', import.meta.url), JSON.stringify(Object.fromEntries(municipios.map(m => [m.codigo, m.nome]))))
const fora = municipios.filter(m => m.origem === 'interno').map(m => m.nome)
console.log(`${municipios.length} municípios, ${LARGURA}×${ALTURA}, ${(JSON.stringify(saida).length / 1024).toFixed(0)} KB;`,
  fora.length ? `centro do IBGE fora do contorno em: ${fora.join(', ')}` : 'todos os centros do IBGE dentro do contorno')
