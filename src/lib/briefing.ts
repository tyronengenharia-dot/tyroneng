// Briefing do cliente (Obra Aberta, item 5.07, migration 0066).
//
// Questionário padrão da Tyron para o primeiro atendimento: o cliente responde no
// painel (/painel/obra/<id>/briefing) e as respostas ficam gravadas na obra
// (obra_briefing.respostas). As perguntas moram aqui, no código, e as respostas
// são guardadas pela chave (id) de cada pergunta: dá para melhorar o texto sem
// mexer no banco. Ao TROCAR o sentido de uma pergunta, crie um id novo (o antigo
// continua legível no admin como "pergunta antiga").
//
// Projetos e documentos não são "tem / não tem": cada um diz em que pé está e se
// há interesse em fazer (pedido do Rodrigo, 15/12/2026).
//
// Versão 2 (15/12/2026): briefing de CONSTRUTORA, não de arquitetura. Sem
// perguntas de projeto/estilo/padrão (são do arquiteto e do memorial), sem origem
// do dinheiro nem limite de desembolso, sem "quem vai executar" (é a Tyron).
// Investimento vira só um aviso de custo médio com "Estou ciente".

export const BRIEFING_VERSAO = 2

export type Opcao = { v: string; r: string }

/** Mostrar a pergunta só quando outra resposta contém um destes valores. */
type Condicao = { id: string; em: string[] }

type Base = { id: string; rotulo: string; ajuda?: string; se?: Condicao }

export type Pergunta =
  | (Base & { tipo: 'texto'; placeholder?: string; max?: number })
  | (Base & { tipo: 'textoLongo'; placeholder?: string; max?: number })
  | (Base & { tipo: 'opcao'; opcoes: Opcao[] })
  | (Base & { tipo: 'multipla'; opcoes: Opcao[] })
  | (Base & { tipo: 'situacao'; opcoes: Opcao[]; nota?: string })
  /** Informação para o cliente ler; a resposta é só a confirmação ("ciente"). */
  | (Base & { tipo: 'aviso'; botao: string })

export type Secao = { id: string; titulo: string; intro?: string; perguntas: Pergunta[] }

export type RespostaSituacao = { s: string; nota?: string }
export type Resposta = string | string[] | RespostaSituacao
export type Respostas = Record<string, Resposta>

// ── Situações de projeto e documento ────────────────────────────────────────────
// A ordem é a da tela. "quero_tyron" e "nao_sei" são oportunidades de serviço.

export const SITUACOES_PROJETO: Opcao[] = [
  { v: 'tenho', r: 'Já tenho' },
  { v: 'andamento', r: 'Em elaboração' },
  { v: 'vou_fazer', r: 'Vou contratar' },
  { v: 'quero_tyron', r: 'Quero apoio da Tyron' },
  { v: 'nao_sei', r: 'Não sei se preciso' },
  { v: 'nao_aplica', r: 'Não se aplica' },
]

export const SITUACOES_DOCUMENTO: Opcao[] = [
  { v: 'tenho', r: 'Já tenho' },
  { v: 'andamento', r: 'Em andamento' },
  { v: 'vou_fazer', r: 'Vou providenciar' },
  { v: 'quero_tyron', r: 'Quero apoio da Tyron' },
  { v: 'nao_sei', r: 'Não sei' },
  { v: 'nao_aplica', r: 'Não se aplica' },
]

/** Agrupamento para o diagnóstico da equipe. */
export const GRUPO_SITUACAO: Record<string, 'tem' | 'caminho' | 'falta' | 'oportunidade' | 'fora'> = {
  tenho: 'tem',
  andamento: 'caminho',
  vou_fazer: 'falta',
  quero_tyron: 'oportunidade',
  nao_sei: 'oportunidade',
  nao_aplica: 'fora',
}

const NOVA = { id: 'tipo_obra', em: ['construcao', 'ampliacao', 'reforma_casa'] }
const PROJ = 'Quem fez ou está fazendo? (opcional)'

// ── Perguntas ────────────────────────────────────────────────────────────────────

export const SECOES: Secao[] = [
  {
    id: 'obra',
    titulo: 'A obra',
    intro: 'O básico para entendermos o que vamos construir e onde.',
    perguntas: [
      {
        id: 'tipo_obra',
        tipo: 'opcao',
        rotulo: 'Que tipo de obra é?',
        opcoes: [
          { v: 'construcao', r: 'Construção de casa' },
          { v: 'ampliacao', r: 'Ampliação' },
          { v: 'reforma_casa', r: 'Reforma de casa' },
          { v: 'reforma_apartamento', r: 'Reforma de apartamento' },
          { v: 'comercial', r: 'Obra comercial' },
          { v: 'outro', r: 'Outro' },
        ],
      },
      { id: 'tipo_obra_outro', tipo: 'texto', rotulo: 'Conte qual é a obra', se: { id: 'tipo_obra', em: ['outro'] }, max: 200 },
      { id: 'endereco', tipo: 'texto', rotulo: 'Endereço da obra', placeholder: 'Rua, número, bairro e cidade', max: 300 },
      {
        id: 'condominio',
        tipo: 'opcao',
        rotulo: 'A obra fica em condomínio?',
        ajuda: 'Condomínios costumam ter regras de horário, entrada de material e aprovação de projeto.',
        opcoes: [
          { v: 'sim', r: 'Sim' },
          { v: 'nao', r: 'Não' },
        ],
      },
      { id: 'condominio_nome', tipo: 'texto', rotulo: 'Qual condomínio?', se: { id: 'condominio', em: ['sim'] }, max: 160 },
      { id: 'area', tipo: 'texto', rotulo: 'Área a construir ou reformar', placeholder: 'Ex.: 146,51 m²', max: 60 },
      {
        id: 'pavimentos',
        tipo: 'opcao',
        rotulo: 'Quantos pavimentos?',
        se: NOVA,
        opcoes: [
          { v: '1', r: 'Térreo' },
          { v: '2', r: 'Dois' },
          { v: '3', r: 'Três ou mais' },
          { v: 'subsolo', r: 'Com subsolo' },
        ],
      },
      {
        id: 'ocupacao',
        tipo: 'opcao',
        rotulo: 'Vai ter alguém no imóvel durante a obra?',
        ajuda: 'Muda a organização do canteiro, os horários, a proteção dos ambientes e a limpeza.',
        opcoes: [
          { v: 'vazio', r: 'Não, o imóvel fica vazio' },
          { v: 'morando', r: 'Sim, alguém vai morar' },
          { v: 'trabalhando', r: 'Sim, vai funcionar como trabalho ou comércio' },
          { v: 'parcial', r: 'Só em parte do imóvel' },
        ],
      },
      {
        id: 'decisores',
        tipo: 'texto',
        rotulo: 'Quem mais participa das decisões da obra?',
        ajuda: 'Cônjuge, família, arquiteto(a). Cada um pode ganhar acesso próprio a este painel.',
        max: 300,
      },
    ],
  },
  {
    id: 'prazos',
    titulo: 'Prazos',
    intro: 'Com as datas que você tem em mente, montamos o cronograma da obra.',
    perguntas: [
      {
        id: 'inicio',
        tipo: 'opcao',
        rotulo: 'Quando gostaria de começar a obra?',
        opcoes: [
          { v: 'imediato', r: 'O quanto antes' },
          { v: '1_3', r: 'Em 1 a 3 meses' },
          { v: '3_6', r: 'Em 3 a 6 meses' },
          { v: '6_mais', r: 'Daqui a mais de 6 meses' },
          { v: 'nao_sei', r: 'Ainda não sei' },
        ],
      },
      { id: 'conclusao', tipo: 'texto', rotulo: 'Quando pretende ver a obra pronta?', placeholder: 'Ex.: dezembro de 2027, ou "sem data fixa"', max: 160 },
      {
        id: 'preocupacoes',
        tipo: 'textoLongo',
        rotulo: 'O que mais preocupa você nesta obra?',
        ajuda: 'Experiências ruins, medos, o que não pode acontecer de jeito nenhum. Vamos cuidar disso desde o início.',
        max: 1500,
      },
    ],
  },
  {
    id: 'investimento',
    titulo: 'Investimento',
    intro: 'Uma referência para você chegar ao orçamento sabendo a ordem de grandeza de uma obra.',
    perguntas: [{ id: 'custo_ciente', tipo: 'aviso', rotulo: 'Custo médio de referência', botao: 'Estou ciente' }],
  },
  {
    id: 'local',
    titulo: 'Local e documentos',
    intro: 'Diga em que pé está cada documento. Se ainda não tem, conte se pretende providenciar ou se quer nossa ajuda.',
    perguntas: [
      { id: 'doc_matricula', tipo: 'situacao', rotulo: 'Matrícula atualizada do imóvel', ajuda: 'Confirma a propriedade e eventuais restrições.', opcoes: SITUACOES_DOCUMENTO },
      {
        id: 'doc_aprovacao',
        tipo: 'situacao',
        rotulo: 'Projeto aprovado na prefeitura e alvará',
        ajuda: 'Licença para construir. Reformas internas às vezes dispensam.',
        opcoes: SITUACOES_DOCUMENTO,
      },
      {
        id: 'doc_condominio',
        tipo: 'situacao',
        rotulo: 'Regras de obra do condomínio e aprovação do projeto nele',
        se: { id: 'condominio', em: ['sim'] },
        opcoes: SITUACOES_DOCUMENTO,
      },
      {
        id: 'doc_topografia',
        tipo: 'situacao',
        rotulo: 'Levantamento topográfico',
        ajuda: 'Mostra os desníveis do terreno e define cortes, aterros, muros e drenagem.',
        se: NOVA,
        opcoes: SITUACOES_DOCUMENTO,
      },
      {
        id: 'doc_sondagem',
        tipo: 'situacao',
        rotulo: 'Sondagem do solo (SPT)',
        ajuda: 'Sem ela, a fundação é estimada às cegas. É um dos maiores riscos de custo de uma casa.',
        se: NOVA,
        opcoes: SITUACOES_DOCUMENTO,
      },
      {
        id: 'terreno_hoje',
        tipo: 'opcao',
        rotulo: 'Como está o terreno hoje?',
        se: NOVA,
        opcoes: [
          { v: 'limpo', r: 'Limpo e livre' },
          { v: 'vegetacao', r: 'Com mato ou árvores' },
          { v: 'demolir', r: 'Com construção a demolir' },
          { v: 'iniciada', r: 'Com obra já iniciada' },
        ],
      },
      {
        id: 'ligacoes',
        tipo: 'multipla',
        rotulo: 'O que já chega ao terreno?',
        se: NOVA,
        opcoes: [
          { v: 'agua', r: 'Água' },
          { v: 'esgoto', r: 'Rede de esgoto' },
          { v: 'energia', r: 'Energia' },
          { v: 'gas', r: 'Gás encanado' },
          { v: 'nao_sei', r: 'Não sei' },
        ],
      },
      {
        id: 'acesso',
        tipo: 'opcao',
        rotulo: 'Como é o acesso de caminhão até a obra?',
        ajuda: 'Define frete, descarga de material e retirada de entulho.',
        opcoes: [
          { v: 'livre', r: 'Rua larga, o caminhão para na porta' },
          { v: 'restrito', r: 'Rua estreita, ladeira ou horário restrito' },
          { v: 'dificil', r: 'Só a pé ou por escadaria' },
          { v: 'nao_sei', r: 'Não sei' },
        ],
      },
      {
        id: 'canteiro',
        tipo: 'opcao',
        rotulo: 'Há espaço no local para guardar material e uma caçamba?',
        opcoes: [
          { v: 'sim', r: 'Sim, com folga' },
          { v: 'pouco', r: 'Pouco espaço' },
          { v: 'nao', r: 'Não há espaço' },
        ],
      },
      {
        id: 'vizinhos',
        tipo: 'opcao',
        rotulo: 'Há construções encostadas nas divisas?',
        ajuda: 'Pede cuidado na fundação e uma vistoria dos vizinhos antes de começar.',
        se: NOVA,
        opcoes: [
          { v: 'sim', r: 'Sim' },
          { v: 'nao', r: 'Não' },
          { v: 'nao_sei', r: 'Não sei' },
        ],
      },
    ],
  },
  {
    id: 'projetos',
    titulo: 'Projetos',
    intro:
      'Quanto mais completo o conjunto de projetos, mais preciso o orçamento e menos surpresa na obra. Não tem problema não ter tudo agora: diga em que pé está cada um e se tem interesse em fazer.',
    perguntas: [
      {
        id: 'proj_arquitetonico',
        tipo: 'situacao',
        rotulo: 'Arquitetônico executivo',
        ajuda: 'Diferente do projeto aprovado na prefeitura: traz cotas, cortes, detalhes, paginação de pisos e esquadrias.',
        opcoes: SITUACOES_PROJETO,
        nota: PROJ,
      },
      {
        id: 'proj_estrutural',
        tipo: 'situacao',
        rotulo: 'Estrutural e fundações',
        ajuda: 'Define concreto, aço e fundação, uma das maiores fatias do custo.',
        opcoes: SITUACOES_PROJETO,
        nota: PROJ,
      },
      { id: 'proj_hidro', tipo: 'situacao', rotulo: 'Hidrossanitário', ajuda: 'Água fria e quente, esgoto e águas de chuva.', opcoes: SITUACOES_PROJETO, nota: PROJ },
      { id: 'proj_eletrico', tipo: 'situacao', rotulo: 'Elétrico', ajuda: 'Pontos, circuitos e quadro de cargas. Evita quebrar parede depois.', opcoes: SITUACOES_PROJETO, nota: PROJ },
      { id: 'proj_dados', tipo: 'situacao', rotulo: 'Rede, telefonia, câmeras e automação', opcoes: SITUACOES_PROJETO, nota: PROJ },
      { id: 'proj_gas', tipo: 'situacao', rotulo: 'Gás', opcoes: SITUACOES_PROJETO, nota: PROJ },
      {
        id: 'proj_clima',
        tipo: 'situacao',
        rotulo: 'Climatização (ar-condicionado)',
        ajuda: 'Tubulação, drenos e posição das máquinas, que entram antes do reboco e do forro.',
        opcoes: SITUACOES_PROJETO,
        nota: PROJ,
      },
      {
        id: 'proj_impermeabilizacao',
        tipo: 'situacao',
        rotulo: 'Impermeabilização',
        ajuda: 'Lajes, banheiros, piscina e jardineiras: onde mais aparecem problemas depois da entrega.',
        opcoes: SITUACOES_PROJETO,
        nota: PROJ,
      },
      { id: 'proj_luminotecnico', tipo: 'situacao', rotulo: 'Luminotécnico', ajuda: 'Iluminação de cada ambiente e o que ela exige de forro e pontos.', opcoes: SITUACOES_PROJETO, nota: PROJ },
      {
        id: 'proj_interiores',
        tipo: 'situacao',
        rotulo: 'Interiores e marcenaria',
        ajuda: 'Armários, painéis e bancadas. A posição de tomadas e pontos de água depende dele.',
        opcoes: SITUACOES_PROJETO,
        nota: PROJ,
      },
      { id: 'proj_paisagismo', tipo: 'situacao', rotulo: 'Paisagismo', opcoes: SITUACOES_PROJETO, nota: PROJ },
      { id: 'proj_piscina', tipo: 'situacao', rotulo: 'Piscina', opcoes: SITUACOES_PROJETO, nota: PROJ },
      { id: 'proj_energia', tipo: 'situacao', rotulo: 'Energia solar e aquecimento de água', opcoes: SITUACOES_PROJETO, nota: PROJ },
      {
        id: 'proj_compatibilizacao',
        tipo: 'situacao',
        rotulo: 'Compatibilização dos projetos',
        ajuda: 'Cruza todos os projetos para achar conflitos (viga contra tubo, duto contra forro) antes da obra, não durante.',
        opcoes: SITUACOES_PROJETO,
        nota: PROJ,
      },
      {
        id: 'memorial',
        tipo: 'situacao',
        rotulo: 'Memorial descritivo e lista de acabamentos',
        ajuda: 'Pisos, revestimentos, louças, metais e esquadrias. É o que mais move o preço final.',
        opcoes: SITUACOES_PROJETO,
        nota: PROJ,
      },
      {
        id: 'projetos_link',
        tipo: 'texto',
        rotulo: 'Link da pasta com os arquivos',
        ajuda: 'Google Drive, Dropbox ou WeTransfer. Se preferir, envie pelo WhatsApp da equipe.',
        placeholder: 'https://',
        max: 500,
      },
      {
        id: 'projetistas',
        tipo: 'textoLongo',
        rotulo: 'Quem são os profissionais envolvidos?',
        ajuda: 'Arquiteto(a), engenheiro(a) e projetistas, com contato se quiser. Conversamos direto com eles.',
        max: 1500,
      },
    ],
  },
  {
    id: 'materiais',
    titulo: 'Materiais e mão de obra',
    intro: 'Como você imagina a divisão das compras entre você e a Tyron. Isso define o escopo do orçamento.',
    perguntas: [
      {
        id: 'fornecimento',
        tipo: 'opcao',
        rotulo: 'O que a Tyron deve fornecer?',
        opcoes: [
          { v: 'completo', r: 'Tudo: mão de obra e materiais' },
          { v: 'sem_acabamento', r: 'Mão de obra e material básico; os acabamentos eu compro' },
          { v: 'mao_obra', r: 'Só a mão de obra; os materiais eu compro' },
          { v: 'conversar', r: 'Quero conversar sobre a melhor opção' },
        ],
      },
      {
        id: 'compra_cliente',
        tipo: 'multipla',
        rotulo: 'O que você pretende comprar?',
        ajuda: 'Pode marcar mais de um. A Tyron passa as quantidades e confere tudo na entrega.',
        se: { id: 'fornecimento', em: ['sem_acabamento', 'mao_obra'] },
        opcoes: [
          { v: 'pisos', r: 'Pisos e revestimentos' },
          { v: 'loucas', r: 'Louças e metais' },
          { v: 'esquadrias', r: 'Portas e janelas' },
          { v: 'bancadas', r: 'Bancadas e pedras' },
          { v: 'iluminacao', r: 'Luminárias' },
          { v: 'marcenaria', r: 'Marcenaria' },
          { v: 'ar', r: 'Aparelhos de ar-condicionado' },
          { v: 'basico', r: 'Material básico (cimento, aço, blocos…)' },
        ],
      },
      {
        id: 'ja_comprado',
        tipo: 'opcao',
        rotulo: 'Já comprou algum material para a obra?',
        ajuda: 'Precisamos prever onde guardar e conferir antes de usar.',
        opcoes: [
          { v: 'sim', r: 'Sim' },
          { v: 'nao', r: 'Não' },
        ],
      },
      { id: 'ja_comprado_quais', tipo: 'texto', rotulo: 'O que já foi comprado?', se: { id: 'ja_comprado', em: ['sim'] }, max: 500 },
    ],
  },
  {
    id: 'tyron',
    titulo: 'Com a Tyron',
    intro: 'A Tyron constrói a sua obra. Aqui você diz no que mais quer a gente cuidando junto com você.',
    perguntas: [
      {
        id: 'servicos',
        tipo: 'multipla',
        rotulo: 'Além da construção, em que mais a Tyron pode ajudar?',
        ajuda: 'Pode marcar mais de um.',
        opcoes: [
          { v: 'orcamento', r: 'Orçamento detalhado por etapa' },
          { v: 'cronograma', r: 'Cronograma físico-financeiro' },
          { v: 'banco', r: 'Cronograma e medições no padrão do banco (financiamento)' },
          { v: 'indicacao', r: 'Indicação de projetistas parceiros' },
          { v: 'compatibilizacao', r: 'Coordenação e compatibilização dos projetos' },
          { v: 'legalizacao', r: 'Alvará, habite-se e averbação' },
          { v: 'compras', r: 'Cotação e compra dos acabamentos' },
        ],
      },
      {
        id: 'visita',
        tipo: 'opcao',
        rotulo: 'Qual o melhor período para a nossa visita técnica ao local?',
        opcoes: [
          { v: 'manha', r: 'Manhã' },
          { v: 'tarde', r: 'Tarde' },
          { v: 'sabado', r: 'Sábado' },
          { v: 'combinar', r: 'Vamos combinar' },
        ],
      },
      {
        id: 'experiencia',
        tipo: 'opcao',
        rotulo: 'Já passou por uma obra antes?',
        opcoes: [
          { v: 'primeira', r: 'É a primeira' },
          { v: 'reforma', r: 'Já fiz reforma' },
          { v: 'construcao', r: 'Já construí' },
        ],
      },
      {
        id: 'contato',
        tipo: 'multipla',
        rotulo: 'Como prefere falar com a gente?',
        opcoes: [
          { v: 'whatsapp', r: 'WhatsApp' },
          { v: 'ligacao', r: 'Ligação' },
          { v: 'email', r: 'E-mail' },
          { v: 'reuniao', r: 'Reunião presencial' },
          { v: 'video', r: 'Videochamada' },
        ],
      },
      { id: 'horario', tipo: 'texto', rotulo: 'Melhor dia e horário para conversar', placeholder: 'Ex.: dias úteis depois das 18h', max: 200 },
      { id: 'observacoes', tipo: 'textoLongo', rotulo: 'Mais alguma coisa que devemos saber sobre a obra?', max: 3000 },
    ],
  },
]

// ── Utilitários ──────────────────────────────────────────────────────────────────

const PERGUNTAS = new Map(SECOES.flatMap(s => s.perguntas.map(p => [p.id, p] as const)))

export function pergunta(id: string) {
  return PERGUNTAS.get(id)
}

export function visivel(p: Pergunta, r: Respostas) {
  if (!p.se) return true
  const v = r[p.se.id]
  if (typeof v === 'string') return p.se.em.includes(v)
  if (Array.isArray(v)) return v.some(x => p.se!.em.includes(x))
  return false
}

export function respondida(p: Pergunta, v: Resposta | undefined) {
  if (v == null) return false
  if (p.tipo === 'situacao') return typeof v === 'object' && !Array.isArray(v) && !!v.s
  if (Array.isArray(v)) return v.length > 0
  return typeof v === 'string' && v.trim() !== ''
}

export function progresso(r: Respostas, secoes: Secao[] = SECOES) {
  let total = 0
  let feitas = 0
  for (const s of secoes)
    for (const p of s.perguntas) {
      if (!visivel(p, r)) continue
      total++
      if (respondida(p, r[p.id])) feitas++
    }
  return { total, feitas, pct: total ? Math.round((feitas / total) * 100) : 0 }
}

function rotuloOpcao(opcoes: Opcao[], v: string) {
  return opcoes.find(o => o.v === v)?.r ?? v
}

/** Resposta em texto legível (admin e resumo). null = sem resposta. */
export function respostaTexto(p: Pergunta, v: Resposta | undefined): string | null {
  if (!respondida(p, v)) return null
  if (p.tipo === 'situacao') {
    const x = v as RespostaSituacao
    return rotuloOpcao(p.opcoes, x.s) + (x.nota ? ` · ${x.nota}` : '')
  }
  if (p.tipo === 'aviso') return 'Ciente'
  if (p.tipo === 'opcao') return rotuloOpcao(p.opcoes, v as string)
  if (p.tipo === 'multipla') return (v as string[]).map(x => rotuloOpcao(p.opcoes, x)).join(', ')
  return (v as string).trim()
}

/**
 * Limpa o que chega do navegador: só perguntas conhecidas, só opções válidas,
 * textos aparados e cortados no limite. Respostas de perguntas que deixaram de
 * existir são mantidas como estavam (vindas do banco, não do formulário).
 */
export function limparRespostas(entrada: unknown, anteriores: Respostas = {}): Respostas {
  const saida: Respostas = {}
  for (const [id, v] of Object.entries(anteriores)) if (!PERGUNTAS.has(id)) saida[id] = v
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return saida

  for (const [id, bruto] of Object.entries(entrada as Record<string, unknown>)) {
    const p = PERGUNTAS.get(id)
    if (!p) continue
    if (p.tipo === 'texto' || p.tipo === 'textoLongo') {
      if (typeof bruto !== 'string') continue
      const t = bruto.trim().slice(0, p.max ?? 500)
      if (t) saida[id] = t
    } else if (p.tipo === 'aviso') {
      if (bruto === 'ciente') saida[id] = 'ciente'
    } else if (p.tipo === 'opcao') {
      if (typeof bruto === 'string' && p.opcoes.some(o => o.v === bruto)) saida[id] = bruto
    } else if (p.tipo === 'multipla') {
      if (!Array.isArray(bruto)) continue
      const lista = p.opcoes.map(o => o.v).filter(v => bruto.includes(v))
      if (lista.length) saida[id] = lista
    } else if (p.tipo === 'situacao') {
      if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) continue
      const { s, nota } = bruto as { s?: unknown; nota?: unknown }
      if (typeof s !== 'string' || !p.opcoes.some(o => o.v === s)) continue
      const n = typeof nota === 'string' ? nota.trim().slice(0, 200) : ''
      saida[id] = n ? { s, nota: n } : { s }
    }
  }
  return saida
}

/** Itens de situação (projetos e documentos) agrupados, para o diagnóstico da equipe. */
export function diagnostico(r: Respostas) {
  const grupos = { tem: [], caminho: [], falta: [], oportunidade: [], fora: [], semResposta: [] } as Record<
    'tem' | 'caminho' | 'falta' | 'oportunidade' | 'fora' | 'semResposta',
    { id: string; rotulo: string; situacao: string | null; nota?: string }[]
  >
  for (const s of SECOES)
    for (const p of s.perguntas) {
      if (p.tipo !== 'situacao' || !visivel(p, r)) continue
      const v = r[p.id] as RespostaSituacao | undefined
      if (!v?.s) {
        grupos.semResposta.push({ id: p.id, rotulo: p.rotulo, situacao: null })
        continue
      }
      grupos[GRUPO_SITUACAO[v.s] ?? 'semResposta'].push({ id: p.id, rotulo: p.rotulo, situacao: rotuloOpcao(p.opcoes, v.s), nota: v.nota })
    }
  return grupos
}
