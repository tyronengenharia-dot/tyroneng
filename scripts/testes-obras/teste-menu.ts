// Testes da chave NAV_V2 (OB1.01), do menu em grupos (OB1.02) e do Catálogo (OB1.03) do PLANO.obras.md.
// Rodar na raiz:
//   npx esbuild scripts/testes-obras/teste-menu.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-menu.mjs --format=esm && node .tmp-menu.mjs; rm -f .tmp-menu.mjs
import { MENU, GRUPOS_V2, INICIO_V2, itensVisiveis, itemAtivo, itemV2Ativo, montarMenuV2, grupoDaRota, grupoAberto } from '@/components/layout/menuAdmin'
import { ABAS_CATALOGO, ENDERECO_CATALOGO, abaDoCatalogo, linkDaAba } from '@/components/catalogo/abas'
import { navV2Ligada, padraoDoBuild } from '@/lib/navV2'

let falhas = 0
const ok = (c: boolean, m: string) => { console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`); if (!c) falhas++ }

// ── 1. O menu antigo continua o de antes (cópia do Sidebar.tsx de 16/12/2026) ──
const ANTES: [string, string, string[]][] = [
  ['Início', '/admin', ['admin']], ['Agenda', '/admin/agenda', ['admin']], ['Financeiro', '/admin/financeiro', ['admin']],
  ['Bancos', '/admin/bancos', ['admin']], ['Empréstimos', '/admin/emprestimos', ['admin']],
  ['Empreendimentos', '/admin/empreendimentos', ['admin']], ['Gestão de Pessoas', '/admin/gestao-de-pessoas', ['admin']],
  ['Obras', '/admin/obras', ['admin', 'funcionario']], ['Licitações', '/admin/licitacao', ['admin', 'gestor']],
  ['Documentos Gerais', '/admin/acervotecnico', ['admin', 'gestor']], ['Pedidos do site', '/admin/leads', ['admin']],
  ['Obras do site', '/admin/site/obras', ['admin']], ['Propostas e Contratos', '/admin/propostas', ['admin']],
  ['Estoque da Empresa', '/admin/estoque', ['admin', 'funcionario']], ['Compras', '/admin/compras', ['admin', 'funcionario']],
  ['Insumos', '/admin/insumos', ['admin', 'funcionario']], ['Serviços', '/admin/servicos', ['admin', 'funcionario']],
  ['Referências', '/admin/referencias', ['admin', 'funcionario']], ['Configurações', '/admin/configuracoes', ['admin']],
]
ok(JSON.stringify(MENU.map(i => [i.name, i.href, i.roles])) === JSON.stringify(ANTES), `menu antigo igual ao de antes: ${MENU.length} links, mesma ordem e mesmos papéis`)
// a regra de antes, copiada: !item.roles || (role && item.roles.includes(role))
const regraDeAntes = (role: string | null) => MENU.filter(item => !item.roles || (role && item.roles.includes(role)))

// ── 2. Cada papel chega aos mesmos lugares nos dois menus ──
// No menu novo, um item pode cobrir vários links antigos (o Catálogo cobre 3).
const ITENS_NO_NOVO: Record<string, number> = { admin: 17, gestor: 2, funcionario: 4, viewer: 0, 'sem papel': 0 }
const tabela: string[] = []
for (const role of ['admin', 'gestor', 'funcionario', 'viewer', null]) {
  const papel = role ?? 'sem papel'
  const visiveis = itensVisiveis(MENU, role)
  const { topo, grupos } = montarMenuV2(visiveis)
  const itens = [...topo, ...grupos.flatMap(g => g.itens)]
  const cobertos = itens.flatMap(i => i.cobre)
  const antes = regraDeAntes(role).map(i => i.href)
  ok(JSON.stringify(visiveis.map(i => i.href)) === JSON.stringify(antes), `${papel}: menu antigo com os mesmos ${antes.length} links de antes`)
  ok(cobertos.length === new Set(cobertos).size && [...cobertos].sort().join() === [...antes].sort().join(),
    `${papel}: menu novo leva aos mesmos ${antes.length} lugares, cada um por um item só`)
  ok(itens.length === ITENS_NO_NOVO[papel], `${papel}: menu novo com ${ITENS_NO_NOVO[papel]} itens`)
  ok(!grupos.some(g => g.id === 'outros'), `${papel}: nenhum link caiu em "Outros"`)
  tabela.push(`      ${papel.padEnd(12)} ${String(antes.length).padStart(2)} → ${String(itens.length).padStart(2)} │ ` +
    (grupos.length ? [topo.length ? 'Início' : '', ...grupos.map(g => `${g.nome}: ${g.itens.map(i => i.nome).join(', ')}`)].filter(Boolean).join(' │ ') : '(nada)'))
}
console.log('      Conferência por papel (links no menu antigo → itens no novo):\n' + tabela.join('\n'))
ok(itensVisiveis(MENU, 'gestor').map(i => i.name).join() === 'Licitações,Documentos Gerais', 'gestor continua sem Obras (D8): só Licitações e Documentos Gerais')
ok(itensVisiveis(MENU, 'funcionario').length === 6 && itensVisiveis(MENU, 'viewer').length === 0 && itensVisiveis(MENU, null).length === 0,
  'funcionário vê 6 links; viewer e papel ainda carregando, nenhum')

// ── 3. Grupos bem montados ──
const doMenu = new Set(MENU.map(i => i.href))
const nosGrupos = [INICIO_V2.href, ...GRUPOS_V2.flatMap(g => g.links.flatMap(l => l.junta ?? [l.href]))]
ok(nosGrupos.every(h => doMenu.has(h)), 'todo link dos grupos existe no menu (nenhum link velho esquecido)')
ok(nosGrupos.length === new Set(nosGrupos).size && nosGrupos.length === MENU.length, `todo link do menu está em exatamente um lugar (${nosGrupos.length})`)
ok(GRUPOS_V2.map(g => g.nome).join(' · ') === 'Obras · Suprimentos · Financeiro · Comercial · Empresa', '5 grupos na ordem do plano (A1)')
const extra = { name: 'Tela nova', href: '/admin/tela-nova', icon: '•', roles: ['admin'] }
const comExtra = montarMenuV2(itensVisiveis([...MENU, extra], 'admin'))
ok(comExtra.grupos.at(-1)?.id === 'outros' && comExtra.grupos.at(-1)?.itens[0]?.href === '/admin/tela-nova', 'link novo sem grupo aparece em "Outros", no fim')
const gestor = montarMenuV2(itensVisiveis(MENU, 'gestor'))
ok(gestor.topo.length === 0 && gestor.grupos.map(g => g.id).join() === 'comercial,empresa', 'grupo sem link visível some (gestor: Comercial e Empresa)')
ok(montarMenuV2(itensVisiveis(MENU, 'admin')).grupos.find(g => g.id === 'suprimentos')?.itens[1]?.nome === 'Estoque', '"Estoque da Empresa" aparece como "Estoque" dentro de Suprimentos')

// ── 3b. Catálogo (OB1.03): 1 item no lugar de 3 ──
const obrasAdmin = montarMenuV2(itensVisiveis(MENU, 'admin')).grupos.find(g => g.id === 'obras')
ok(obrasAdmin?.itens.map(i => i.nome).join(', ') === 'Obras, Empreendimentos, Catálogo', 'grupo Obras: Obras, Empreendimentos e Catálogo (1 item no lugar de 3)')
const catalogo = obrasAdmin?.itens.find(i => i.href === ENDERECO_CATALOGO)
ok(catalogo?.cobre.join() === '/admin/insumos,/admin/servicos,/admin/referencias', 'Catálogo cobre Insumos, Serviços e Referências')
ok(montarMenuV2(itensVisiveis(MENU, 'funcionario')).grupos[0]?.itens.map(i => i.nome).join(', ') === 'Obras, Catálogo', 'funcionário vê Obras e Catálogo no grupo Obras')
const soInsumos = montarMenuV2([{ name: 'Insumos', href: '/admin/insumos', icon: '', roles: ['x'] }]).grupos[0]?.itens[0]
ok(soInsumos?.nome === 'Catálogo' && soInsumos.cobre.join() === '/admin/insumos', 'quem visse só Insumos veria o Catálogo cobrindo só Insumos')
// As abas do Catálogo não filtram por papel: só é certo enquanto os 3 links têm os mesmos papéis.
const papeisDasAbas = ABAS_CATALOGO.map(a => JSON.stringify(MENU.find(i => i.href === a.antigo)?.roles ?? null))
ok(papeisDasAbas.every(p => p === papeisDasAbas[0]) && papeisDasAbas[0] !== 'null', `as 3 abas têm os mesmos papéis no menu (${papeisDasAbas[0]}); se um dia mudar, filtrar as abas por papel`)
ok(ABAS_CATALOGO.every(a => MENU.find(i => i.href === a.antigo)?.name === a.nome), 'nome de cada aba igual ao do link antigo')
ok(abaDoCatalogo(null) === 'insumos' && abaDoCatalogo('') === 'insumos' && abaDoCatalogo('lixo') === 'insumos'
  && abaDoCatalogo('servicos') === 'servicos' && abaDoCatalogo('referencias') === 'referencias', 'aba da URL: servicos e referencias valem; sem aba ou aba estranha, Insumos')
ok(linkDaAba('servicos') === '/admin/catalogo?aba=servicos', 'link da aba Serviços: /admin/catalogo?aba=servicos')

// ── 4. Item aceso e grupo aberto ──
ok(itemAtivo('/admin', '/admin') && !itemAtivo('/admin/obras', '/admin'), 'Início só acende na própria página')
ok(itemAtivo('/admin/obras/123', '/admin/obras') && !itemAtivo('/admin/obrasx', '/admin/obras'), 'Obras acende dentro de uma obra, não em /admin/obrasx')
ok(itemAtivo('/admin/site/obras/abc', '/admin/site/obras') && !itemAtivo('/admin/site/obras', '/admin/obras'), 'Obras do site não acende Obras')
const admin = montarMenuV2(itensVisiveis(MENU, 'admin')).grupos
ok(grupoDaRota('/admin/obras/123', admin) === 'obras' && grupoDaRota('/admin/bancos', admin) === 'financeiro'
  && grupoDaRota('/admin/site/obras', admin) === 'comercial' && grupoDaRota('/admin/licitacao/minhas', admin) === 'comercial',
  'grupo da página: obra → Obras; Bancos → Financeiro; Obras do site e Licitações → Comercial')
ok(grupoDaRota('/admin', admin) === null && grupoDaRota('/admin/folha', admin) === null, 'Início e página fora do menu: nenhum grupo')
ok(!!catalogo && ['/admin/catalogo', '/admin/insumos', '/admin/servicos', '/admin/referencias/x'].every(r => itemV2Ativo(r, catalogo))
  && !itemV2Ativo('/admin/obras', catalogo) && !itemV2Ativo('/admin/catalogox', catalogo), 'Catálogo acende no Catálogo e nas páginas antigas de Insumos, Serviços e Referências')
ok(grupoDaRota('/admin/catalogo', admin) === 'obras' && grupoDaRota('/admin/servicos', admin) === 'obras', 'Catálogo e páginas antigas abrem o grupo Obras')
ok(grupoAberto(null, '/admin/bancos', 'financeiro') === 'financeiro', 'ao abrir a página, abre o grupo dela')
ok(grupoAberto({ rota: '/admin/bancos', grupo: 'obras' }, '/admin/bancos', 'financeiro') === 'obras', 'clicar em outro grupo troca o aberto')
ok(grupoAberto({ rota: '/admin/bancos', grupo: null }, '/admin/bancos', 'financeiro') === null, 'fechar o grupo da página fecha mesmo')
ok(grupoAberto({ rota: '/admin/bancos', grupo: 'obras' }, '/admin/obras/1', 'obras') === 'obras'
  && grupoAberto({ rota: '/admin/bancos', grupo: null }, '/admin/compras', 'suprimentos') === 'suprimentos', 'ao trocar de página, vale o grupo da página nova')

// ── 5. A chave NAV_V2 ──
ok(navV2Ligada(null, false) === false && navV2Ligada(null, true) === true, 'sem escolha, vale o padrão do build')
ok(navV2Ligada('v2', false) === true && navV2Ligada('v1', true) === false, 'a escolha da pessoa vale mais que o padrão')
ok(navV2Ligada('lixo', false) === false && navV2Ligada('', true) === true, 'valor estranho guardado é ignorado')
ok(navV2Ligada(null) === true, 'sem NEXT_PUBLIC_NAV_V2 no build, o padrão é o menu novo (aprovado em 17/12)')
ok(padraoDoBuild(undefined) && padraoDoBuild('1') && padraoDoBuild('') && !padraoDoBuild('0'), 'só NEXT_PUBLIC_NAV_V2=0 no build devolve todos ao menu antigo')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
