import { AREAS_DA_OBRA, type AreaObra } from '@/components/obras/areasObra'
import { ACOES_RAPIDAS, linkDaAcao } from '@/components/obras/acoesRapidas'
import { ABAS_CATALOGO, ENDERECO_CATALOGO, linkDaAba } from '@/components/catalogo/abas'
import { montarMenuV2, type ItemMenu } from '@/components/layout/menuAdmin'
import { rotuloStatusObra } from '@/lib/obraStatus'

// Busca rápida (OB1.04 do PLANO.obras.md, seção A2). Com Ctrl+K ou "/", acha:
// - obra, pelo nome, pelo cliente ou pelo local;
// - aba de obra ("magari custo" abre o Custo Real da MAGARI);
// - insumo e serviço, pelo código ou pela descrição;
// - página do menu;
// - ações, inclusive o "Diário de hoje" de cada obra (OB1.07: "magari hoje" abre o RDO de hoje).
// Ignora acento e maiúscula. Tudo aqui é puro e testado em scripts/testes-obras/teste-busca.ts.
// A caixa (src/components/layout/BuscaRapida.tsx) só lê os dados, desenha e navega.
//
// Quem vê o quê segue o menu: só entra o que o papel vê lá (`permissoesDaBusca`). Quando a
// OB1.08 esconder abas da obra por papel, a lista de abas daqui segue a mesma regra.
// As abas da obra vêm das 6 áreas (OB1.05, src/components/obras/areasObra.ts): o resultado
// mostra a subaba e, no detalhe, a obra e a área. O nome da área acha a 1ª subaba dela.

export type TipoResultado = 'acao' | 'pagina' | 'obra' | 'aba' | 'insumo' | 'servico'
export type AcaoDaBusca = 'novo-insumo' | 'novo-servico'

export type Resultado = {
  chave: string
  tipo: TipoResultado
  titulo: string
  detalhe: string
  /** Para onde vai. Sem `href`, `acao` abre o formulário sem sair da tela. */
  href?: string
  acao?: AcaoDaBusca
  pontos: number
}

export type ObraDaBusca = { id: string; name: string; client?: string | null; location?: string | null; status?: string | null }
export type ItemDoCatalogo = { id: string; codigo: string; descricao: string; unidade?: string | null; ativo?: boolean | null }
export type PaginaDaBusca = { nome: string; href: string; grupo?: string }
export type AcaoDisponivel = { id: string; nome: string; detalhe: string; palavras: string[]; href?: string; acao?: AcaoDaBusca }

export type DadosBusca = {
  paginas: PaginaDaBusca[]
  acoes: AcaoDisponivel[]
  obras: ObraDaBusca[]
  insumos: ItemDoCatalogo[]
  servicos: ItemDoCatalogo[]
  /** Obra aberta na tela: as abas dela aparecem sem precisar digitar o nome da obra. */
  obraAtual?: string | null
}

// ── Quem vê o quê (a regra do menu) ──────────────────────────────────────────────

export type PermissoesDaBusca = { obras: boolean; insumos: boolean; servicos: boolean }

export function permissoesDaBusca(visiveis: readonly ItemMenu[]): PermissoesDaBusca {
  const ve = (href: string) => visiveis.some(i => i.href === href)
  return { obras: ve('/admin/obras'), insumos: ve('/admin/insumos'), servicos: ve('/admin/servicos') }
}

/** Páginas do menu novo que a pessoa vê, mais as abas do Catálogo. */
export function paginasDaBusca(visiveis: readonly ItemMenu[]): PaginaDaBusca[] {
  const { topo, grupos } = montarMenuV2(visiveis)
  const paginas: PaginaDaBusca[] = [
    ...topo.map(i => ({ nome: i.nome, href: i.href })),
    ...grupos.flatMap(g => g.itens.map(i => ({ nome: i.nome, href: i.href, grupo: g.nome }))),
  ]
  const catalogo = grupos.flatMap(g => g.itens).find(i => i.href === ENDERECO_CATALOGO)
  for (const aba of ABAS_CATALOGO)
    if (catalogo?.cobre.includes(aba.antigo)) paginas.push({ nome: aba.nome, href: linkDaAba(aba.id), grupo: 'Catálogo' })
  return paginas
}

export function acoesDaBusca(p: PermissoesDaBusca): AcaoDisponivel[] {
  const acoes: AcaoDisponivel[] = []
  if (p.obras)
    acoes.push({ id: 'nova-obra', nome: 'Nova obra', detalhe: 'Cadastro de obra', palavras: ['criar obra', 'cadastrar obra'], href: '/admin/obras/nova' })
  if (p.insumos)
    acoes.push({ id: 'novo-insumo', nome: 'Novo insumo', detalhe: 'Cadastra sem sair desta tela', palavras: ['cadastrar insumo', 'novo material'], acao: 'novo-insumo' })
  if (p.servicos)
    acoes.push({ id: 'novo-servico', nome: 'Novo serviço', detalhe: 'Cadastra sem sair desta tela', palavras: ['cadastrar servico', 'nova composicao'], acao: 'novo-servico' })
  return acoes
}

// ── Abas da obra ─────────────────────────────────────────────────────────────────

/**
 * Outras palavras que acham cada aba, além do nome dela, do nome antigo (`antes`, em
 * areasObra.ts) e da área.
 */
export const PALAVRAS_DA_ABA: Readonly<Record<string, readonly string[]>> = {
  planejamento: ['etapas'],
  medicoes: ['medicao', 'boletim'],
  venda: ['planilha de venda'],
  'custo-planejado': ['planilha de custo', 'orcamento de custo'],
  'custo-real': ['pagamentos', 'gastos'],
  'lista-compras': ['compras', 'materiais'],
  documentos: ['contratos'],
  diario: ['rdo'],
  'obra-aberta': ['app do cliente'],
}

/** Em empate, a aba mais usada no dia a dia vem antes: "joá custo" abre o Custo Real. */
export const ORDEM_DE_USO: readonly string[] = [
  'custo-real', 'diario', 'painel', 'medicoes', 'planejamento', 'financeiro', 'lista-compras',
  'custo-planejado', 'venda', 'aditivos', 'memoria', 'equipe', 'documentos', 'riscos', 'chamados',
  'obra-aberta', 'briefing', 'entrega',
]

// ── Comparação ───────────────────────────────────────────────────────────────────

/** Sem acento, minúsculo, só letras e números separados por um espaço. */
export function normalizar(texto: string | null | undefined): string {
  return (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** 3: uma palavra do campo é o termo; 2: uma palavra começa com ele; 1: está no meio; 0: não está. */
export function qualidade(termo: string, campo: string): number {
  if (!termo || !campo) return 0
  const palavras = campo.split(' ')
  if (palavras.includes(termo)) return 3
  if (palavras.some(p => p.startsWith(termo))) return 2
  return campo.includes(termo) ? 1 : 0
}

/**
 * Pontos de um candidato, ou null se algum termo não está em campo nenhum. Nome exato (+100)
 * vem antes de nome que começa com a consulta (+50), que vem antes das palavras soltas. Campos
 * de apoio (local, grupo, sinônimos) valem 90%.
 */
export function pontuar(termos: readonly string[], consulta: string, principais: readonly string[], apoio: readonly string[] = []): number | null {
  if (termos.length === 0) return null
  let soma = 0
  for (const t of termos) {
    let q = 0
    for (const c of principais) q = Math.max(q, qualidade(t, c))
    for (const c of apoio) q = Math.max(q, qualidade(t, c) * 0.9)
    if (q === 0) return null
    soma += q
  }
  const bonus = principais.some(c => c === consulta) ? 100 : principais.some(c => !!c && c.startsWith(consulta)) ? 50 : 0
  return bonus + soma
}

// ── A busca ──────────────────────────────────────────────────────────────────────

export const LIMITE_POR_TIPO: Readonly<Record<TipoResultado, number>> = { acao: 3, pagina: 5, obra: 6, aba: 6, servico: 5, insumo: 5 }
export const LIMITE_TOTAL = 14
const ORDEM_DO_TIPO: readonly TipoResultado[] = ['aba', 'obra', 'pagina', 'acao', 'servico', 'insumo']
const STATUS_PRIMEIRO = ['andamento', 'atrasada', 'a_iniciar', 'pausada', 'orcamento', 'concluida', 'cancelada']

const ABAS = (AREAS_DA_OBRA as readonly AreaObra[]).flatMap(area =>
  area.abas.map((aba, i) => {
    const nome = aba.nomeNaBusca ?? aba.nome
    return {
      id: aba.id,
      nome,
      area: area.nome,
      campos: [nome, ...(i === 0 ? [area.nome] : [])].map(normalizar),
      apoio: [area.nome, aba.antes ?? '', ...(PALAVRAS_DA_ABA[aba.id] ?? [])].filter(Boolean).map(normalizar),
      uso: ORDEM_DE_USO.indexOf(aba.id),
    }
  }),
)

// "Diário de hoje — <obra>" (OB1.07, A2): leva ao Diário da obra e abre o RDO de hoje, com o
// mesmo formulário do "+ Novo" do topo. Não aparece para obra em orçamento, concluída ou
// cancelada, que não têm dia de obra.
const DIARIO_DE_HOJE = {
  nome: 'Diário de hoje',
  detalhe: ACOES_RAPIDAS.find(a => a.id === 'diario')?.detalhe ?? '',
  campos: [normalizar('Diário de hoje')],
  apoio: ['novo rdo', 'rdo de hoje', 'novo diário', 'relatório diário'].map(normalizar),
}
const SEM_DIA_DE_OBRA = new Set(['orcamento', 'concluida', 'cancelada'])

type Campos = { campos: readonly string[]; apoio: readonly string[] }

/**
 * Pontos de algo de dentro da obra (uma aba, o Diário de hoje), ou null. Algum termo precisa
 * falar dele e outro da obra ("magari custo"); na obra aberta na tela, basta falar dele
 * ("custo"). Só o nome da obra não lista as 18 abas dela. A obra aberta ganha meio ponto.
 */
function pontosNaObra(termos: readonly string[], item: Campos, obra: Campos, atual: boolean): number | null {
  let soma = 0
  let temItem = false
  let temObra = false
  for (const t of termos) {
    let qi = 0
    for (const c of item.campos) qi = Math.max(qi, qualidade(t, c))
    for (const c of item.apoio) qi = Math.max(qi, qualidade(t, c) * 0.9)
    let qo = 0
    for (const c of obra.campos) qo = Math.max(qo, qualidade(t, c))
    for (const c of obra.apoio) qo = Math.max(qo, qualidade(t, c) * 0.9)
    if (qi === 0 && qo === 0) return null
    if (qi >= qo) temItem = true
    else temObra = true
    soma += Math.max(qi, qo)
  }
  if (!temItem || (!temObra && !atual)) return null
  return soma + (atual ? 0.5 : 0)
}

/** A obra abre na última subaba usada nela; estando nela, escolher a obra volta ao Painel. */
function resultadoDaObra(o: ObraDaBusca, pontos: number, atual: boolean): Resultado {
  const detalhe = [o.client, o.location, o.status ? rotuloStatusObra(o.status) : null].filter(Boolean).join(' · ')
  const href = `/admin/obras/${encodeURIComponent(o.id)}${atual ? '?aba=painel' : ''}`
  return { chave: `obra:${o.id}`, tipo: 'obra', titulo: o.name, detalhe, href, pontos }
}

function resultadoDaAcao(a: AcaoDisponivel, pontos: number): Resultado {
  return { chave: `acao:${a.id}`, tipo: 'acao', titulo: a.nome, detalhe: a.detalhe, href: a.href, acao: a.acao, pontos }
}

/**
 * Resultados para o que foi digitado, do melhor para o pior. Todo termo precisa aparecer.
 * Sem nada digitado: as obras (em andamento primeiro) e as ações.
 */
export function buscar(digitado: string, dados: DadosBusca): Resultado[] {
  const consulta = normalizar(digitado)
  const termos = consulta ? consulta.split(' ') : []
  const posStatus = (s?: string | null) => {
    const i = STATUS_PRIMEIRO.indexOf(s ?? '')
    return i < 0 ? STATUS_PRIMEIRO.length : i
  }
  const obras = [...dados.obras].sort((a, b) => posStatus(a.status) - posStatus(b.status) || a.name.localeCompare(b.name, 'pt-BR'))

  if (termos.length === 0)
    return [
      ...obras.slice(0, LIMITE_POR_TIPO.obra).map(o => resultadoDaObra(o, 0, o.id === dados.obraAtual)),
      ...dados.acoes.map(a => resultadoDaAcao(a, 0)),
    ]

  const candidatos: { r: Resultado; desempate: number }[] = []

  dados.paginas.forEach((p, i) => {
    const pontos = pontuar(termos, consulta, [normalizar(p.nome)], [normalizar(p.grupo)])
    if (pontos !== null)
      candidatos.push({ r: { chave: `pagina:${p.href}`, tipo: 'pagina', titulo: p.nome, detalhe: p.grupo ?? 'Menu', href: p.href, pontos }, desempate: i })
  })

  dados.acoes.forEach((a, i) => {
    const pontos = pontuar(termos, consulta, [normalizar(a.nome)], a.palavras.map(normalizar))
    if (pontos !== null) candidatos.push({ r: resultadoDaAcao(a, pontos), desempate: i })
  })

  obras.forEach((o, io) => {
    const daObra: Campos = { campos: [normalizar(o.name), normalizar(o.client)], apoio: [normalizar(o.location)] }

    const atual = o.id === dados.obraAtual
    const pontos = pontuar(termos, consulta, daObra.campos, daObra.apoio)
    if (pontos !== null) candidatos.push({ r: resultadoDaObra(o, pontos, atual), desempate: io })

    for (const a of ABAS) {
      const pontosDaAba = pontosNaObra(termos, a, daObra, atual)
      if (pontosDaAba === null) continue
      candidatos.push({
        r: {
          chave: `aba:${o.id}:${a.id}`,
          tipo: 'aba',
          titulo: a.nome,
          detalhe: `${o.name} · ${a.area}`,
          href: `/admin/obras/${encodeURIComponent(o.id)}?aba=${a.id}`,
          pontos: pontosDaAba,
        },
        desempate: a.uso * 10_000 + io,
      })
    }

    const pontosDoDiario = SEM_DIA_DE_OBRA.has(o.status ?? '') ? null : pontosNaObra(termos, DIARIO_DE_HOJE, daObra, atual)
    if (pontosDoDiario !== null)
      candidatos.push({
        r: {
          chave: `acao:diario:${o.id}`,
          tipo: 'acao',
          titulo: `${DIARIO_DE_HOJE.nome} — ${o.name}`,
          detalhe: DIARIO_DE_HOJE.detalhe,
          href: linkDaAcao(o.id, 'diario'),
          pontos: pontosDoDiario,
        },
        // Depois das ações gerais (Nova obra, Novo insumo...), na ordem das obras.
        desempate: 1_000 + io,
      })
  })

  const doCatalogo = (lista: readonly ItemDoCatalogo[], tipo: 'insumo' | 'servico', aba: 'insumos' | 'servicos') =>
    lista.forEach((item, i) => {
      const pontos = pontuar(termos, consulta, [normalizar(item.descricao), normalizar(item.codigo)])
      if (pontos === null) return
      const detalhe = [item.codigo, item.unidade, item.ativo === false ? 'inativo' : null].filter(Boolean).join(' · ')
      const href = `${linkDaAba(aba)}&busca=${encodeURIComponent(item.codigo)}`
      candidatos.push({ r: { chave: `${tipo}:${item.id}`, tipo, titulo: item.descricao, detalhe, href, pontos }, desempate: i })
    })
  doCatalogo(dados.servicos, 'servico', 'servicos')
  doCatalogo(dados.insumos, 'insumo', 'insumos')

  candidatos.sort((a, b) =>
    b.r.pontos - a.r.pontos ||
    ORDEM_DO_TIPO.indexOf(a.r.tipo) - ORDEM_DO_TIPO.indexOf(b.r.tipo) ||
    a.desempate - b.desempate)

  const porTipo = new Map<TipoResultado, number>()
  const saida: Resultado[] = []
  for (const { r } of candidatos) {
    const n = porTipo.get(r.tipo) ?? 0
    if (n >= LIMITE_POR_TIPO[r.tipo]) continue
    porTipo.set(r.tipo, n + 1)
    saida.push(r)
    if (saida.length >= LIMITE_TOTAL) break
  }
  return saida
}
