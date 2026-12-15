// Testes da trava da página /investimento (7.04).
// npx esbuild scripts/testes-empreendimentos/teste-oferta.ts --bundle --platform=node --alias:@=./src --outfile=<tmp>.mjs --format=esm && node <tmp>.mjs
import { OFERTA, ofertaAberta, problemasDaOferta, type Oferta } from '@/content/oferta'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK   ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const hoje = new Date('2027-03-10T15:00:00-03:00')

const boa: Oferta = {
  empreendimento: 'Residencial Exemplo',
  local: 'Icaraí, Niterói',
  emissora: { nome: 'Exemplo SPE Ltda.', cnpj: '12.345.678/0001-90' },
  plataforma: { nome: 'Plataforma X', urlOferta: 'https://plataforma.example/ofertas/1', urlAutorizacao: 'https://www.gov.br/cvm/pt-br/assuntos/x' },
  resumo: ['Prédio residencial de 8 unidades em Icaraí.'],
  avisos: ['Aviso copiado da plataforma.'],
  encerraEm: '2027-04-30',
  aprovacao: { advogado: 'Fulano', oab: 'OAB/RJ 000', data: '2027-02-01' },
  indexar: false,
}
const com = (m: (o: Oferta) => void) => { const o = structuredClone(boa); m(o); return o }

ok(OFERTA === null, 'no repositório a oferta é null (página trancada)')
ok(!ofertaAberta(OFERTA, hoje), 'null não abre')
ok(ofertaAberta(boa, hoje), 'oferta completa abre')
ok(ofertaAberta(boa, new Date('2027-04-30T23:00:00-03:00')), 'abre no último dia')
ok(!ofertaAberta(boa, new Date('2027-05-01T00:30:00-03:00')), 'fecha no dia seguinte ao encerramento')
ok(!ofertaAberta(com(o => { o.plataforma.urlOferta = 'http://x.example' }), hoje), 'link da oferta sem https não abre')
ok(!ofertaAberta(com(o => { o.plataforma.urlAutorizacao = 'https://plataforma.example/cvm' }), hoje), 'autorização fora do gov.br não abre')
ok(!ofertaAberta(com(o => { o.aprovacao.advogado = '' }), hoje), 'sem advogado não abre')
ok(!ofertaAberta(com(o => { o.avisos = [] }), hoje), 'sem avisos não abre')
ok(!ofertaAberta(com(o => { o.emissora.cnpj = '123' }), hoje), 'CNPJ inválido não abre')
ok(!ofertaAberta(com(o => { o.encerraEm = '30/04/2027' }), hoje), 'data em outro formato não abre')
for (const t of ['Rentabilidade alvo atrativa.', 'Retorno previsto em 24 meses.', 'Rende 1,5% ao mês.', 'Invista agora.', 'Lucro garantido.', 'Investimento sem risco.']) {
  const p = problemasDaOferta(com(o => { o.resumo = [t] }), hoje)
  ok(p.some(x => x.startsWith('termo proibido')), `barra no resumo: "${t}"`)
}
ok(problemasDaOferta(com(o => { o.empreendimento = 'Residencial 12% ao ano' }), hoje).some(x => x.startsWith('termo proibido')), 'barra termo no nome do empreendimento')
ok(ofertaAberta(com(o => { o.resumo = ['Obra com 8 unidades e 2 lojas.'] }), hoje), 'números comuns (sem %) passam')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo OK')
process.exit(falhas ? 1 : 0)
