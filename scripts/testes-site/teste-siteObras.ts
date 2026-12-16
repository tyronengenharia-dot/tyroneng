// Testes das regras das obras do site (src/lib/siteObras.ts, item 6.01).
// Rodar a partir da raiz do projeto:
//   npx esbuild scripts/testes-site/teste-siteObras.ts --bundle --platform=node --alias:@=./src --format=esm --outfile=<pasta temporária>/teste-siteObras.mjs
//   node <pasta temporária>/teste-siteObras.mjs
import assert from 'node:assert/strict'
import { ehPendente } from '@/content/pendente'
import {
  dadosDe,
  depoimentosDaHome,
  faltaParaPublicar,
  fotoPequena,
  galeriaVazia,
  normalizarAditivos,
  normalizarArea,
  normalizarPrazo,
  paraCase,
  prepararParaSalvar,
  problemaDoSlug,
  problemasParaSalvar,
  RE_AREA,
  slugDe,
  urlFotoSite,
  type DadosObraSite,
  type ObraSite,
} from '@/lib/siteObras'

let n = 0
function caso(nome: string, f: () => void) {
  f()
  n++
  console.log(`OK  ${nome}`)
}

const foto = (src: string, lado = 2400) => ({ src, alt: 'Foto', largura: lado, altura: Math.round(lado * 0.75) })

const completa: DadosObraSite = {
  slug: 'casa-joa',
  nome: 'Casa Joá',
  tipo: 'Residencial',
  categoria: 'Casa',
  cidade: 'Rio de Janeiro',
  bairro: 'Joá',
  ano: '2026',
  resumo: 'Casa reformada inteira.',
  escopo: 'Obra completa.',
  prazo_previsto: '180 dias',
  prazo_realizado: '175 dias',
  aditivos_pct: '0%',
  area_m2: '250',
  desafio: 'Terreno em encosta.',
  solucao: 'Contenção e estrutura nova.',
  projeto_arquitetura: '',
  credito_fotos: '',
  depoimento_texto: '',
  depoimento_autor: '',
  depoimento_local: '',
  capa: foto('11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg'),
  galeria: galeriaVazia(),
  autorizacao: 'Cliente, por e-mail em 10/12/2026.',
  publicada: true,
}

caso('endereço a partir do nome', () => {
  assert.equal(slugDe('Magari Cucina'), 'magari-cucina')
  assert.equal(slugDe('Casa São João — 2ª fase!'), 'casa-sao-joao-2-fase')
  assert.equal(slugDe('  Apê   Leblon  '), 'ape-leblon')
  assert.equal(slugDe('Nova'), 'obra-nova') // reservado (/obras/nova vai para o admin)
  assert.equal(slugDe('Prévia'), 'obra-previa') // reservado (prévia do admin)
  assert.equal(slugDe('AB'), 'obra-ab') // curto demais
  assert.equal(slugDe('!!!'), 'obra')
  assert.equal(slugDe('3f1c2b9a-1234-4abc-8def-0123456789ab'), 'obra-3f1c2b9a-1234-4abc-8def-0123456789ab')
  const longo = slugDe('Reforma completa '.repeat(10))
  assert.ok(longo.length <= 80 && !longo.endsWith('-'), longo)
  for (const s of ['Magari Cucina', 'Nova', 'AB', '!!!', 'Reforma completa '.repeat(10)]) {
    assert.equal(problemaDoSlug(slugDe(s)), null, `slugDe('${s}') precisa ser válido`)
  }
})

caso('problemas do endereço', () => {
  assert.equal(problemaDoSlug('casa-joa'), null)
  assert.match(problemaDoSlug('ab')!, /3 caracteres/)
  assert.match(problemaDoSlug('Casa-Joa')!, /minúsculas/)
  assert.match(problemaDoSlug('casa--joa')!, /minúsculas/)
  assert.match(problemaDoSlug('-casa')!, /minúsculas/)
  assert.match(problemaDoSlug('nova')!, /reservado/)
  assert.match(problemaDoSlug('previa')!, /reservado/)
  assert.match(problemaDoSlug('a'.repeat(81))!, /80/)
})

caso('números digitados viram o formato do site', () => {
  assert.equal(normalizarAditivos('0'), '0%')
  assert.equal(normalizarAditivos('2.5'), '2,5%')
  assert.equal(normalizarAditivos(' 3 % '), '3%')
  assert.equal(normalizarAditivos('-1,25'), '-1,25%')
  assert.equal(normalizarAditivos(''), '')
  assert.equal(normalizarAditivos('R$ 500'), 'R$500') // continua inválido: a validação avisa
  assert.equal(normalizarArea('306,93 m²'), '306,93')
  assert.equal(normalizarArea('306.93'), '306,93')
  assert.equal(normalizarArea('120m2'), '120')
  assert.equal(normalizarArea('1.200'), '1.200') // milhar
  assert.ok(RE_AREA.test('1.200') && RE_AREA.test('306,93') && !RE_AREA.test('306.93'))
  assert.equal(normalizarPrazo('214'), '214 dias')
  assert.equal(normalizarPrazo(' 7  meses '), '7 meses')
})

caso('o que falta para publicar', () => {
  assert.deepEqual(faltaParaPublicar(completa), [])
  const vazia: DadosObraSite = {
    ...completa,
    categoria: '',
    resumo: '  ',
    area_m2: '',
    capa: null,
    autorizacao: '',
  }
  assert.deepEqual(faltaParaPublicar(vazia), ['categoria', 'resumo', 'área', 'foto de capa', 'autorização do cliente'])
})

caso('problemas que impedem salvar', () => {
  assert.deepEqual(problemasParaSalvar(completa), [])
  // Rascunho pode ficar incompleto
  assert.deepEqual(problemasParaSalvar({ ...completa, publicada: false, resumo: '', capa: null, autorizacao: '' }), [])
  // Publicada não pode
  assert.ok(problemasParaSalvar({ ...completa, resumo: '' }).some(p => p.includes('Para ficar publicada falta: resumo')))
  assert.ok(problemasParaSalvar({ ...completa, nome: 'X' }).some(p => p.includes('nome')))
  assert.ok(problemasParaSalvar({ ...completa, ano: '26' }).some(p => p.includes('Ano')))
  assert.ok(problemasParaSalvar({ ...completa, aditivos_pct: 'R$500' }).some(p => p.includes('Nada em R$')))
  assert.ok(problemasParaSalvar({ ...completa, area_m2: '306.93' }).some(p => p.includes('Área')))
  assert.ok(problemasParaSalvar({ ...completa, depoimento_texto: 'Ótimo' }).some(p => p.includes('Depoimento')))
  assert.ok(problemasParaSalvar({ ...completa, resumo: 'x'.repeat(301) }).some(p => p.includes('resumo')))
  const muitas = Array.from({ length: 31 }, (_, i) => foto(`/site/obras/x/f${i}.jpg`))
  assert.ok(problemasParaSalvar({ ...completa, galeria: { ...galeriaVazia(), depois: muitas } }).some(p => p.includes('30')))
})

caso('preparar para salvar: espaços, minúsculas e números', () => {
  const p = prepararParaSalvar({ ...completa, slug: ' Casa-Joa ', nome: ' Casa Joá ', aditivos_pct: '2.5', area_m2: '250 m²', prazo_previsto: '180' })
  assert.equal(p.slug, 'casa-joa')
  assert.equal(p.nome, 'Casa Joá')
  assert.equal(p.aditivos_pct, '2,5%')
  assert.equal(p.area_m2, '250')
  assert.equal(p.prazo_previsto, '180 dias')
  assert.equal(p.capa, completa.capa) // fotos não mudam
})

caso('só os campos editáveis vão no update', () => {
  const lida = {
    ...completa,
    id: 'x',
    ordem: 1,
    criado_em: 'a',
    atualizado_em: 'b',
    criado_por: 'c',
    atualizado_por: 'd',
  } as ObraSite
  const d = dadosDe(lida)
  for (const k of ['id', 'ordem', 'criado_em', 'atualizado_em', 'criado_por', 'atualizado_por']) assert.ok(!(k in d), k)
  assert.equal(Object.keys(d).length, 24)
  // Galeria velha sem um grupo ganha o grupo vazio
  const semGrupo = dadosDe({ ...lida, galeria: { antes: [], depois: [] } as unknown as ObraSite['galeria'] })
  assert.deepEqual(semGrupo.galeria.durante, [])
})

caso('endereço público das fotos', () => {
  assert.equal(urlFotoSite('/site/obras/magari/capa.jpg', 'https://x.supabase.co'), '/site/obras/magari/capa.jpg')
  assert.equal(
    urlFotoSite('obra/foto.jpg', 'https://x.supabase.co/'),
    'https://x.supabase.co/storage/v1/object/public/site-obras/obra/foto.jpg',
  )
  assert.ok(fotoPequena(foto('a', 1999)))
  assert.ok(!fotoPequena(foto('a', 2000)))
})

caso('obra vira o case das páginas (com marcadores no rascunho)', () => {
  const lida = { ...completa, id: 'x', ordem: 1, criado_em: 'a' }
  const c = paraCase(lida, 'https://x.supabase.co')
  assert.equal(c.resumo, completa.resumo)
  assert.ok(!ehPendente(c.foto) && c.foto.src.startsWith('https://x.supabase.co/storage/v1/object/public/site-obras/'))
  assert.ok(!('projetoArquitetura' in c) && !('creditoFotos' in c) && !('depoimento' in c))
  const rascunho = paraCase({ ...lida, bairro: '', capa: null, projeto_arquitetura: 'Balsa', credito_fotos: 'Ana' })
  assert.ok(ehPendente(rascunho.bairro))
  assert.ok(ehPendente(rascunho.foto))
  assert.equal(rascunho.projetoArquitetura, 'Balsa')
  assert.equal(rascunho.creditoFotos, 'Ana')
  const comDep = paraCase({ ...lida, depoimento_texto: 'Ótimo', depoimento_autor: 'Ana', depoimento_local: 'Joá' })
  assert.deepEqual(comDep.depoimento, { texto: 'Ótimo', autor: 'Ana', local: 'Joá' })
})

caso('home mostra no máximo 2 depoimentos, na ordem da lista', () => {
  const lida = { ...completa, id: 'x', ordem: 1, criado_em: 'a' }
  const cases = ['A', 'B', '', 'C'].map(t =>
    paraCase({ ...lida, depoimento_texto: t, depoimento_autor: t && 'Autor', depoimento_local: t && 'Local' }),
  )
  assert.deepEqual(
    depoimentosDaHome(cases).map(d => d.texto),
    ['A', 'B'],
  )
  assert.deepEqual(depoimentosDaHome([]), [])
})

console.log(`\nTudo certo: ${n} grupos de verificação`)
