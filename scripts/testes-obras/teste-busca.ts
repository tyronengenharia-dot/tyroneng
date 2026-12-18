// Testes da busca rápida (OB1.04 do PLANO.obras.md, seção A2).
// Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-busca.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-busca.mjs --format=esm && node .tmp-busca.mjs; rm -f .tmp-busca.mjs
import {
  buscar, normalizar, qualidade, pontuar, permissoesDaBusca, paginasDaBusca, acoesDaBusca,
  PALAVRAS_DA_ABA, ORDEM_DE_USO, LIMITE_POR_TIPO, LIMITE_TOTAL, type DadosBusca, type ObraDaBusca,
} from '@/lib/buscaRapida'
import { IDS_DAS_ABAS } from '@/components/obras/areasObra'
import { MENU, itensVisiveis } from '@/components/layout/menuAdmin'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }
const titulos = (rs: { titulo: string; detalhe: string; tipo: string }[], n = 3) => rs.slice(0, n).map(r => `${r.tipo}:${r.titulo}${r.tipo === 'aba' ? `@${r.detalhe}` : ''}`).join(' | ')

const OBRAS: ObraDaBusca[] = [
  { id: 'casa-joa', name: 'Casa Joá', client: 'Família Andrade', location: 'Joá - Rio de Janeiro', status: 'andamento' },
  { id: 'magari', name: 'MAGARI CUCINA', client: 'Leonardo e Higor Marendino', location: 'Icaraí - Niterói', status: 'andamento' },
  { id: 'caxias', name: 'Pavimentação Caxias', client: 'Prefeitura de Duque de Caxias', location: 'Duque de Caxias', status: 'a_iniciar' },
  { id: 'sao-joao', name: 'Escola São João', client: 'Prefeitura de São João de Meriti', location: 'São João de Meriti', status: 'concluida' },
]
const INSUMOS = [
  { id: 'i1', codigo: 'ABRAC-0001', descricao: 'Abraçadeira Tipo Copo 1"', unidade: 'UN', ativo: true },
  { id: 'i2', codigo: 'ACES-0001', descricao: 'Disco de Corte Diamantado', unidade: 'UN', ativo: true },
  { id: 'i3', codigo: 'CIM-0001', descricao: 'Cimento CPII - 50kg', unidade: 'SC', ativo: false },
  { id: 'i4', codigo: 'A&B 1/2', descricao: 'Peça com código estranho', unidade: 'UN', ativo: true },
]
const SERVICOS = [{ id: 's1', codigo: 'SRV-0001', descricao: 'Contrapiso com cimento e areia', unidade: 'M2', ativo: true }]

const admin = itensVisiveis(MENU, 'admin')
const dadosAdmin = (extra: Partial<DadosBusca> = {}): DadosBusca => ({
  paginas: paginasDaBusca(admin), acoes: acoesDaBusca(permissoesDaBusca(admin)),
  obras: OBRAS, insumos: INSUMOS, servicos: SERVICOS, obraAtual: null, ...extra,
})

// ── 1. Comparação ──
ok(normalizar('  Joá  Custo-Real! ') === 'joa custo real' && normalizar('Ação/Çé') === 'acao ce' && normalizar(null) === '', 'normalizar: sem acento, minúsculo, pontuação vira espaço')
ok(qualidade('joa', 'casa joa') === 3 && qualidade('jo', 'casa joa') === 2 && qualidade('oa', 'casa joa') === 1 && qualidade('x', 'casa joa') === 0,
  'qualidade: palavra igual 3, começo de palavra 2, no meio 1, ausente 0')
ok(pontuar(['casa', 'x'], 'casa x', ['casa joa']) === null, 'todo termo precisa aparecer')

// ── 2. Ranqueamento: nome exato > começo > contém ──
const rank = buscar('joá', { paginas: [], acoes: [], insumos: [], servicos: [], obras: [
  { id: 'a', name: 'Edifício Joaquim' }, { id: 'b', name: 'Casa Joá' }, { id: 'c', name: 'Joá Residencial' }, { id: 'd', name: 'Joá' }, { id: 'e', name: 'Jardim Ajoá' },
] })
ok(rank.map(r => r.titulo).join(' > ') === 'Joá > Joá Residencial > Casa Joá > Edifício Joaquim > Jardim Ajoá',
  `"joá": nome exato > começa com > palavra igual > começo de palavra > no meio (${rank.map(r => r.titulo).join(' > ')})`)

// ── 3. Obra e aba da obra ──
const joaCusto = buscar('joá custo', dadosAdmin())
ok(joaCusto[0]?.tipo === 'aba' && joaCusto[0]?.titulo === 'Custo Real' && joaCusto[0]?.detalhe === 'Casa Joá · Financeiro' && joaCusto[0]?.href === '/admin/obras/casa-joa?aba=custo-real',
  `"joá custo" abre o Custo Real da Casa Joá primeiro (${titulos(joaCusto)})`)
ok(joaCusto[1]?.titulo === 'Custo Planejado', '"joá custo": Custo Planejado logo depois')
ok(buscar('joa custo plan', dadosAdmin())[0]?.href === '/admin/obras/casa-joa?aba=custo-planejado', '"joa custo plan" (sem acento) abre o Custo Planejado')
ok(buscar('magari custo', dadosAdmin())[0]?.href === '/admin/obras/magari?aba=custo-real', '"magari custo" abre o Custo Real da MAGARI')
ok(buscar('MAGARI rdo', dadosAdmin())[0]?.href === '/admin/obras/magari?aba=diario', '"MAGARI rdo" abre o Diário (sinônimo)')
ok(buscar('marendino', dadosAdmin())[0]?.href === '/admin/obras/magari', 'obra pelo cliente ("marendino")')
ok(buscar('icarai', dadosAdmin())[0]?.href === '/admin/obras/magari', 'obra pelo local ("icarai", sem acento)')
const soNome = buscar('magari', dadosAdmin())
ok(soNome[0]?.href === '/admin/obras/magari' && !soNome.some(r => r.tipo === 'aba'), 'só o nome da obra: abre a obra, sem listar as 18 abas')
ok(buscar('casa xyz', dadosAdmin()).length === 0, 'termo que não existe: nenhum resultado')
ok(!buscar('custo', dadosAdmin()).some(r => r.tipo === 'aba'), 'só o nome da aba, fora de uma obra: nenhuma aba')
const naObra = buscar('custo', dadosAdmin({ obraAtual: 'magari' }))
ok(naObra[0]?.href === '/admin/obras/magari?aba=custo-real' && naObra.filter(r => r.tipo === 'aba').every(r => r.detalhe.startsWith('MAGARI CUCINA · ')),
  'dentro da MAGARI, "custo" acha as abas dela, Custo Real primeiro')
ok(buscar('diario', dadosAdmin({ obraAtual: 'magari' }))[0]?.href === '/admin/obras/magari?aba=diario', 'dentro da obra, "diario" abre o Diário dela')
ok(buscar('pref caxias medic', dadosAdmin())[0]?.href === '/admin/obras/caxias?aba=medicoes', '"pref caxias medic": cliente + obra + começo da aba (Medições)')

// ── 3b. Áreas da obra (OB1.05): o nome da área acha a 1ª subaba; nomes antigos continuam valendo ──
const primeiro = (q: string, extra: Partial<DadosBusca> = {}) => buscar(q, dadosAdmin(extra))[0]
ok(primeiro('magari financeiro')?.href === '/admin/obras/magari?aba=financeiro' && primeiro('magari financeiro')?.titulo === 'Resumo financeiro',
  '"magari financeiro" abre o Resumo financeiro (1ª subaba da área)')
ok(primeiro('magari resumo')?.href === '/admin/obras/magari?aba=painel', '"magari resumo" abre o Painel (área Resumo), não o Resumo financeiro')
ok(primeiro('magari orcamento')?.href === '/admin/obras/magari?aba=venda', '"magari orcamento" abre a Venda (1ª subaba do Orçamento)')
ok(primeiro('magari execucao')?.href === '/admin/obras/magari?aba=diario', '"magari execucao" abre o Diário')
ok(primeiro('magari cliente')?.href === '/admin/obras/magari?aba=briefing', '"magari cliente" abre o Briefing')
ok(primeiro('magari cronograma')?.href === '/admin/obras/magari?aba=planejamento' && primeiro('magari cronograma')?.titulo === 'Cronograma',
  '"magari cronograma" abre o Cronograma (id planejamento)')
ok(primeiro('magari dashboard')?.href === '/admin/obras/magari?aba=painel', 'nome antigo: "magari dashboard" abre o Painel')
ok(primeiro('magari docs')?.href === '/admin/obras/magari?aba=documentos', 'nome antigo: "magari docs" abre Documentos')
ok(primeiro('magari chamados')?.detalhe === 'MAGARI CUCINA · Cliente', 'Chamados mora na área Cliente')
ok(primeiro('magari', { obraAtual: 'magari' })?.href === '/admin/obras/magari?aba=painel', 'na própria obra, escolher a obra volta ao Painel')
ok(primeiro('magari', { obraAtual: 'casa-joa' })?.href === '/admin/obras/magari', 'outra obra abre sem aba (a última subaba usada nela)')

// ── 4. Catálogo ──
const abrac = buscar('abracadeira', dadosAdmin())
ok(abrac[0]?.tipo === 'insumo' && abrac[0]?.titulo.startsWith('Abraçadeira'), '"abracadeira" (sem cedilha) acha a Abraçadeira')
ok(abrac[0]?.href === '/admin/catalogo?aba=insumos&busca=ABRAC-0001', 'insumo abre o Catálogo já filtrado pelo código')
ok(buscar('abrac-0001', dadosAdmin())[0]?.titulo.startsWith('Abraçadeira') === true, 'código exato vai para o topo')
ok(buscar('estranho', dadosAdmin())[0]?.href === '/admin/catalogo?aba=insumos&busca=A%26B%201%2F2', 'código com & e / vai codificado no endereço')
const cimento = buscar('cimento', dadosAdmin())
ok(cimento.map(r => r.tipo).join() === 'insumo,servico' && cimento[0]?.detalhe === 'CIM-0001 · SC · inativo',
  '"cimento": o insumo que começa com cimento vem antes do serviço que só contém a palavra; inativo vem marcado')

// ── 5. Páginas, ações e papéis ──
ok(buscar('banc', dadosAdmin())[0]?.href === '/admin/bancos', '"banc" acha Bancos')
ok(buscar('servicos', dadosAdmin())[0]?.href === '/admin/catalogo?aba=servicos', '"servicos" abre a aba Serviços do Catálogo')
ok(buscar('nova obra', dadosAdmin())[0]?.href === '/admin/obras/nova', '"nova obra" abre o cadastro de obra')
const novoInsumo = buscar('novo insumo', dadosAdmin())[0]
ok(novoInsumo?.acao === 'novo-insumo' && !novoInsumo.href, '"novo insumo" abre o formulário sem sair da tela')
const gestor = itensVisiveis(MENU, 'gestor')
const permGestor = permissoesDaBusca(gestor)
ok(!permGestor.obras && !permGestor.insumos && !permGestor.servicos && acoesDaBusca(permGestor).length === 0, 'gestor: a busca não lê obras nem catálogo e não tem ações (D8)')
ok(paginasDaBusca(gestor).map(p => p.nome).join() === 'Licitações,Documentos Gerais', 'gestor: só as páginas que vê no menu')
const func = itensVisiveis(MENU, 'funcionario')
const permFunc = permissoesDaBusca(func)
ok(permFunc.obras && permFunc.insumos && permFunc.servicos, 'funcionário: obras e catálogo')
ok(paginasDaBusca(func).map(p => p.nome).join() === 'Obras,Catálogo,Compras,Estoque,Insumos,Serviços,Referências', 'funcionário: as páginas do menu dele e as abas do Catálogo')
ok(!paginasDaBusca(func).some(p => p.href === '/admin/financeiro' || p.href === '/admin'), 'funcionário: sem Financeiro e sem Início')
ok(itensVisiveis(MENU, null).length === 0 && paginasDaBusca([]).length === 0, 'papel ainda carregando: nenhuma página')

// ── 5b. Diário de hoje (OB1.07) ──
const diarioMagari = '/admin/obras/magari?aba=diario&abrir=diario'
const magariHoje = buscar('magari hoje', dadosAdmin())
ok(magariHoje[0]?.titulo === 'Diário de hoje — MAGARI CUCINA' && magariHoje[0]?.href === diarioMagari && magariHoje[0]?.tipo === 'acao',
  '"magari hoje" abre o RDO de hoje da MAGARI (Diário e abrir)')
ok(buscar('hoje', dadosAdmin({ obraAtual: 'magari' }))[0]?.href === diarioMagari, 'dentro da obra, "hoje" basta')
ok(!buscar('hoje', dadosAdmin()).some(r => r.chave.startsWith('acao:diario:')), 'fora de obra, só "hoje" não lista o Diário de hoje de todas as obras')
ok(buscar('novo rdo magari', dadosAdmin())[0]?.href === diarioMagari && buscar('diario de hoje magari', dadosAdmin())[0]?.href === diarioMagari,
  '"novo rdo magari" e "diario de hoje magari" também')
ok(titulos(buscar('diario', dadosAdmin({ obraAtual: 'magari' })), 2) === 'aba:Diário@MAGARI CUCINA · Execução | acao:Diário de hoje — MAGARI CUCINA',
  `dentro da obra, "diario": a subaba primeiro, o Diário de hoje logo depois (${titulos(buscar('diario', dadosAdmin({ obraAtual: 'magari' })), 2)})`)
ok(buscar('magari rdo', dadosAdmin())[1]?.href === diarioMagari, '"magari rdo": a subaba Diário e, em seguida, o de hoje')
ok(buscar('caxias hoje', dadosAdmin())[0]?.href === '/admin/obras/caxias?aba=diario&abrir=diario', 'obra a iniciar também tem Diário de hoje')
ok(!buscar('sao joao hoje', dadosAdmin()).some(r => r.chave.startsWith('acao:diario:')), 'obra concluída: sem Diário de hoje')
ok(!buscar('hoje', dadosAdmin({ obraAtual: 'sao-joao' })).some(r => r.chave.startsWith('acao:diario:')), 'nem dentro dela')
ok(!buscar('magari hoje', dadosAdmin({ obras: [] })).some(r => r.tipo === 'acao'), 'quem não vê obras não tem o Diário de hoje')

// ── 6. Sem nada digitado, limites e chaves ──
const vazio = buscar('  ', dadosAdmin())
ok(vazio.map(r => r.titulo).join(', ') === 'Casa Joá, MAGARI CUCINA, Pavimentação Caxias, Escola São João, Nova obra, Novo insumo, Novo serviço',
  'sem nada digitado: obras (em andamento primeiro) e ações')
const muitos = buscar('a', dadosAdmin())
const contagem = new Map<string, number>()
muitos.forEach(r => contagem.set(r.tipo, (contagem.get(r.tipo) ?? 0) + 1))
ok(muitos.length <= LIMITE_TOTAL && [...contagem].every(([t, n]) => n <= LIMITE_POR_TIPO[t as keyof typeof LIMITE_POR_TIPO]), `limites: ${muitos.length} resultados, nenhum tipo acima do limite`)
ok(new Set(muitos.map(r => r.chave)).size === muitos.length && new Set(joaCusto.map(r => r.chave)).size === joaCusto.length, 'chaves únicas')

// ── 7. Abas da obra: listas certas ──
// (o endereço de cada aba e os nomes antigos são conferidos no teste-areas.ts)
const ids: readonly string[] = IDS_DAS_ABAS
ok(Object.keys(PALAVRAS_DA_ABA).every(id => ids.includes(id)), 'todo sinônimo é de uma aba que existe')
ok(ORDEM_DE_USO.length === ids.length && new Set(ORDEM_DE_USO).size === ids.length && ids.every(id => ORDEM_DE_USO.includes(id)), `ordem de uso cobre as ${ids.length} abas, cada uma uma vez`)

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
