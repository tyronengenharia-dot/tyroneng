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

export const BRIEFING_VERSAO = 1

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
    id: 'voce',
    titulo: 'Você e a obra',
    intro: 'Para começarmos a conversa do jeito certo: quem são vocês e o que vamos construir.',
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
        ],
      },
      { id: 'responsavel', tipo: 'texto', rotulo: 'Quem está respondendo?', placeholder: 'Seu nome', max: 120 },
      {
        id: 'decisores',
        tipo: 'texto',
        rotulo: 'Quem participa das decisões da obra?',
        ajuda: 'Cônjuge, família, arquiteto(a). Cada um pode ganhar acesso próprio a este painel.',
        max: 300,
      },
      { id: 'endereco', tipo: 'texto', rotulo: 'Endereço da obra', placeholder: 'Rua, número, bairro e cidade', max: 300 },
      {
        id: 'condominio',
        tipo: 'opcao',
        rotulo: 'A obra fica em condomínio?',
        ajuda: 'Condomínios costumam ter regras de horário, acesso de material e aprovação de projeto.',
        opcoes: [
          { v: 'sim', r: 'Sim' },
          { v: 'nao', r: 'Não' },
        ],
      },
      { id: 'condominio_nome', tipo: 'texto', rotulo: 'Qual condomínio?', se: { id: 'condominio', em: ['sim'] }, max: 160 },
      { id: 'area', tipo: 'texto', rotulo: 'Área construída aproximada', placeholder: 'Ex.: 146,51 m²', max: 60 },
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
        id: 'uso',
        tipo: 'opcao',
        rotulo: 'Qual será o uso do imóvel?',
        opcoes: [
          { v: 'moradia', r: 'Moradia da família' },
          { v: 'veraneio', r: 'Casa de veraneio' },
          { v: 'venda', r: 'Investimento para venda' },
          { v: 'aluguel', r: 'Investimento para aluguel' },
          { v: 'outro', r: 'Outro' },
        ],
      },
      {
        id: 'moradores',
        tipo: 'textoLongo',
        rotulo: 'Quem vai usar o imóvel no dia a dia?',
        ajuda: 'Adultos, crianças, idosos, pets, necessidades de acessibilidade, rotina de trabalho em casa.',
        max: 1000,
      },
    ],
  },
  {
    id: 'expectativas',
    titulo: 'O que é importante para você',
    intro: 'Toda obra equilibra prazo, custo e acabamento. Saber o seu peso para cada um guia as escolhas.',
    perguntas: [
      {
        id: 'prioridade',
        tipo: 'opcao',
        rotulo: 'Se precisar escolher uma prioridade, qual seria?',
        opcoes: [
          { v: 'prazo', r: 'Cumprir o prazo' },
          { v: 'custo', r: 'Controlar o custo' },
          { v: 'acabamento', r: 'Qualidade e acabamento' },
          { v: 'equilibrio', r: 'Equilíbrio entre os três' },
        ],
      },
      {
        id: 'padrao',
        tipo: 'opcao',
        rotulo: 'Que padrão de acabamento você imagina?',
        opcoes: [
          { v: 'bom', r: 'Bom padrão, com custo controlado' },
          { v: 'alto', r: 'Alto padrão, marcas nacionais de primeira linha' },
          { v: 'altissimo', r: 'Altíssimo padrão, com itens importados e sob medida' },
          { v: 'definir', r: 'Quero definir com a ajuda da Tyron' },
        ],
      },
      {
        id: 'referencias',
        tipo: 'texto',
        rotulo: 'Referências de estilo',
        ajuda: 'Link de uma pasta do Pinterest, Instagram ou fotos de projetos que você gosta.',
        placeholder: 'https://',
        max: 500,
      },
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
      { id: 'conclusao', tipo: 'texto', rotulo: 'Há uma data em que a obra precisa estar pronta?', placeholder: 'Ex.: dezembro de 2027, ou "sem data fixa"', max: 160 },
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
    intro: 'Ajuda a dimensionar o orçamento e o cronograma físico-financeiro ao que você planeja.',
    perguntas: [
      {
        id: 'faixa',
        tipo: 'opcao',
        rotulo: 'Quanto pretende investir na obra?',
        opcoes: [
          { v: 'ate_300k', r: 'Até R$ 300 mil' },
          { v: '300k_600k', r: 'R$ 300 mil a R$ 600 mil' },
          { v: '600k_1mi', r: 'R$ 600 mil a R$ 1 milhão' },
          { v: '1mi_2mi', r: 'R$ 1 milhão a R$ 2 milhões' },
          { v: 'acima_2mi', r: 'Acima de R$ 2 milhões' },
          { v: 'nao_sei', r: 'Ainda não sei' },
        ],
      },
      {
        id: 'origem',
        tipo: 'multipla',
        rotulo: 'De onde virão os recursos?',
        ajuda: 'Pode marcar mais de uma.',
        opcoes: [
          { v: 'proprio', r: 'Recursos próprios' },
          { v: 'financiamento', r: 'Financiamento bancário' },
          { v: 'venda_imovel', r: 'Venda de outro imóvel' },
          { v: 'consorcio', r: 'Consórcio' },
          { v: 'outro', r: 'Outro' },
        ],
      },
      {
        id: 'banco',
        tipo: 'texto',
        rotulo: 'Qual banco? O crédito já foi aprovado?',
        ajuda: 'Bancos pedem cronograma físico-financeiro em formato próprio; a gente prepara.',
        se: { id: 'origem', em: ['financiamento'] },
        max: 200,
      },
      {
        id: 'ritmo',
        tipo: 'texto',
        rotulo: 'Existe um limite de desembolso por mês?',
        placeholder: 'Ex.: até R$ 40 mil por mês (opcional)',
        max: 200,
      },
    ],
  },
  {
    id: 'terreno',
    titulo: 'Terreno e documentos',
    intro: 'Diga em que pé está cada item. Se ainda não tem, conte se pretende providenciar ou se quer nossa ajuda.',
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
        rotulo: 'Regras do condomínio e aprovação do projeto nele',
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
    id: 'casa',
    titulo: 'O que a obra vai ter',
    intro: 'Cada item abaixo muda projetos, infraestrutura e orçamento. Marque o que deseja, mesmo que ainda seja uma ideia.',
    perguntas: [
      {
        id: 'sistemas',
        tipo: 'multipla',
        rotulo: 'O que você deseja?',
        opcoes: [
          { v: 'piscina', r: 'Piscina' },
          { v: 'gourmet', r: 'Espaço gourmet e churrasqueira' },
          { v: 'fotovoltaica', r: 'Energia solar' },
          { v: 'aquec_solar', r: 'Aquecimento solar de água' },
          { v: 'aquec_gas', r: 'Aquecimento a gás' },
          { v: 'bomba_calor', r: 'Bomba de calor' },
          { v: 'ar', r: 'Ar-condicionado nos ambientes' },
          { v: 'automacao', r: 'Automação' },
          { v: 'seguranca', r: 'Câmeras e alarme' },
          { v: 'gerador', r: 'Gerador' },
          { v: 'reuso', r: 'Aproveitamento de água de chuva' },
          { v: 'carregador', r: 'Carregador de carro elétrico' },
          { v: 'elevador', r: 'Elevador ou plataforma' },
          { v: 'sauna', r: 'Sauna' },
          { v: 'adega', r: 'Adega' },
          { v: 'cinema', r: 'Home theater' },
        ],
      },
      { id: 'sistemas_outros', tipo: 'texto', rotulo: 'Algo mais que não está na lista?', max: 400 },
      {
        id: 'escolhas',
        tipo: 'textoLongo',
        rotulo: 'Já escolheu algum acabamento, marca ou fornecedor?',
        placeholder: 'Ex.: porcelanato 120×120 da marca X, metais Y, esquadrias de alumínio linha Z',
        max: 1500,
      },
      {
        id: 'compra_propria',
        tipo: 'opcao',
        rotulo: 'Pretende comprar algum material por conta própria?',
        opcoes: [
          { v: 'nao', r: 'Não, prefiro que a Tyron compre' },
          { v: 'alguns', r: 'Alguns itens' },
          { v: 'sim', r: 'Sim, a maior parte' },
          { v: 'nao_sei', r: 'Ainda não sei' },
        ],
      },
    ],
  },
  {
    id: 'tyron',
    titulo: 'Como a Tyron pode ajudar',
    intro: 'Por último: o que você espera de nós.',
    perguntas: [
      {
        id: 'servicos',
        tipo: 'multipla',
        rotulo: 'Em que você quer a Tyron ao seu lado?',
        ajuda: 'Pode marcar mais de uma.',
        opcoes: [
          { v: 'orcamento', r: 'Orçamento detalhado por etapa' },
          { v: 'cronograma', r: 'Cronograma de obra e físico-financeiro' },
          { v: 'indicacao', r: 'Indicação de projetistas parceiros' },
          { v: 'compatibilizacao', r: 'Coordenação e compatibilização dos projetos' },
          { v: 'gerenciamento', r: 'Gerenciamento da obra' },
          { v: 'execucao', r: 'Construção (execução da obra)' },
          { v: 'painel', r: 'Acompanhar tudo por este painel' },
        ],
      },
      {
        id: 'executor',
        tipo: 'opcao',
        rotulo: 'Quem vai executar a obra?',
        opcoes: [
          { v: 'tyron', r: 'Quero que a Tyron construa' },
          { v: 'tenho', r: 'Já tenho construtora ou empreiteiro' },
          { v: 'comparar', r: 'Quero comparar propostas' },
          { v: 'indefinido', r: 'Ainda não defini' },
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
      { id: 'observacoes', tipo: 'textoLongo', rotulo: 'Mais alguma coisa que devemos saber?', max: 3000 },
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
