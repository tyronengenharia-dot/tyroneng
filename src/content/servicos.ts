import type { TipoCase } from './cases'
import { PENDENTE, type Pendente } from './pendente'

// Páginas de serviço (brief 6.1 e 6.8). Os textos vêm do brief: Apêndice A
// (lista de serviços), 4.1–4.3 (mensagem, riscos, arquitetura), 7 (decisões
// com data) e 9 (NBR 16280, CAU). Nada de número, prazo ou promessa nova aqui:
// o que for dado da Tyron entra como PENDENTE até o Rodrigo confirmar.

export type Servico = {
  slug: 'arquitetura' | 'reformas' | 'construcao' | 'comercial'
  numero: string
  /** Rótulo curto (menu, sobrelinha) */
  nome: string
  meta: { titulo: string; descricao: string }
  /** H1 em duas linhas; a segunda vai em itálico */
  titulo: [string, string]
  abertura: string
  /** Valor de `tipo_obra` para já vir marcado no formulário (sem valor = o cliente escolhe) */
  tipoFormulario?: 'arquitetura' | 'construcao' | 'comercial'
  incluido: { titulo: string; itens: { t: string; d?: string }[] }
  destaque: { rotulo: string; frase: string; texto: string }
  /** Quem assina este serviço */
  responsavel: 'engenheiro' | 'arquiteto'
  /** Mostrar a nota "Já tem arquiteto?" (páginas de execução) */
  jaTemArquiteto: boolean
  /** Tipos de case que aparecem como prova nesta página */
  tiposCase: TipoCase[]
}

/**
 * Arquiteto(a) responsável pelos projetos. As normas do CAU pedem nome e
 * registro do responsável técnico em peça publicitária que vende arquitetura
 * (brief 9), e a empresa precisa de registro no CAU como pessoa jurídica.
 * Enquanto for PENDENTE, /arquitetura não vai ao ar.
 */
export const ARQUITETO_RESPONSAVEL: string | Pendente = PENDENTE(
  'arquiteto(a) responsável pelos projetos, com nome e nº do CAU (e registro da Tyron no CAU)',
)

export const SERVICOS: Servico[] = [
  {
    slug: 'arquitetura',
    numero: '01',
    nome: 'Arquitetura e interiores',
    meta: {
      titulo: 'Arquitetura e interiores',
      descricao:
        'Projeto de arquitetura e interiores do estudo preliminar ao executivo, compatibilizado e orçado por etapa, com a obra executada pela mesma equipe. Rio de Janeiro e Niterói.',
    },
    titulo: ['Quem desenha conversa', 'com quem executa.'],
    abertura:
      'Projeto completo de arquitetura e interiores, do estudo preliminar ao executivo, que já nasce compatibilizado com estrutura e instalações e orçado por etapa. Na obra, cada decisão respeita o projeto.',
    tipoFormulario: 'arquitetura',
    incluido: {
      titulo: 'Do estudo ao executivo, com a obra no horizonte.',
      itens: [
        { t: 'Estudo preliminar', d: 'A conversa sobre o que você quer vira o primeiro desenho.' },
        { t: 'Projeto executivo de arquitetura e interiores', d: 'Com RRT registrado.' },
        { t: 'Compatibilização de projetos', d: 'Arquitetura, estrutura e instalações conversando antes da obra.' },
        { t: 'Orçamento por etapa', d: 'Material, mão de obra e prazo de cada etapa.' },
        { t: 'Acompanhamento da obra', d: 'Quem projetou acompanha a execução.' },
      ],
    },
    destaque: {
      rotulo: 'Projeto e obra',
      frase:
        'Um contrato, um cronograma, um painel. Sem empurra-empurra entre escritório de arquitetura e empreiteiro.',
      texto:
        'Quando a mesma equipe projeta e executa, a dúvida da obra chega direto a quem desenhou, e o projeto já sai pensado para ser construído.',
    },
    responsavel: 'arquiteto',
    jaTemArquiteto: false,
    tiposCase: ['Arquitetura'],
  },
  {
    slug: 'reformas',
    numero: '02',
    nome: 'Reformas',
    meta: {
      titulo: 'Reforma de apartamento e casa de alto padrão',
      descricao:
        'Reforma de apartamentos e casas de alto padrão no Rio de Janeiro e em Niterói, com plano de reforma (NBR 16280), ART e aprovação no condomínio. Preço fechado item a item.',
    },
    titulo: ['Reforme sem virar', 'gerente de obra.'],
    abertura:
      'Apartamentos e casas, com plano de reforma (NBR 16280), ART e aprovação no condomínio. Preço fechado item a item, e você acompanha prazo, avanço e pagamentos sem precisar ligar para perguntar.',
    incluido: {
      titulo: 'Tudo o que a reforma pede, num contrato só.',
      itens: [
        { t: 'Visita, medição e levantamento', d: 'No local, com conversa sobre escopo, prazo e investimento.' },
        { t: 'Projeto de arquitetura e interiores', d: 'Com RRT, quando contratado.' },
        { t: 'Plano de reforma e ART', d: 'O documento que o condomínio pede antes do início.' },
        { t: 'Aprovação no condomínio' },
        { t: 'Orçamento por etapa', d: 'Material, mão de obra e prazo, com preço fechado item a item.' },
        { t: 'Execução com engenheiro responsável', d: 'Com nome e CREA.' },
        {
          t: 'Entrega documentada',
          d: 'Vistoria final com você, termo de entrega, garantias e manual de uso e manutenção.',
        },
      ],
    },
    destaque: {
      rotulo: 'Reforma em condomínio',
      frase: 'Em condomínio, a reforma começa no papel.',
      texto:
        'A NBR 16280 exige um plano de reforma feito por profissional habilitado e entregue ao síndico antes de a obra começar. O plano e a ART fazem parte do nosso escopo, junto com a aprovação no condomínio.',
    },
    responsavel: 'engenheiro',
    jaTemArquiteto: true,
    tiposCase: ['Residencial'],
  },
  {
    slug: 'construcao',
    numero: '03',
    nome: 'Construção',
    meta: {
      titulo: 'Construção de residências de alto padrão',
      descricao:
        'Construção de residências no Rio de Janeiro e em Niterói, do terreno à entrega, com orçamento por etapa, ART e cronograma com as decisões que dependem de você.',
    },
    titulo: ['Sua casa, do terreno', 'à entrega.'],
    abertura:
      'Construção de residências com projeto e obra sob o mesmo responsável, orçamento por etapa e a obra inteira aberta para você: cronograma, avanço, financeiro e documentos.',
    tipoFormulario: 'construcao',
    incluido: {
      titulo: 'Uma obra longa, sem nenhuma etapa no escuro.',
      itens: [
        { t: 'Projeto de arquitetura', d: 'Com RRT, quando contratado.' },
        { t: 'Compatibilização de projetos', d: 'Arquitetura, estrutura e instalações antes da obra.' },
        { t: 'Orçamento por etapa', d: 'Material, mão de obra e prazo de cada etapa.' },
        { t: 'Execução com engenheiro responsável', d: 'ART registrada, com nome e CREA.' },
        { t: 'Cronograma vivo', d: 'Etapas, datas e o que está no caminho crítico.' },
        { t: 'Diário de obra com fotos', d: 'O registro do que foi feito em cada dia de trabalho.' },
        {
          t: 'Entrega documentada',
          d: 'Vistoria final com você, termo de entrega, garantias e manual de uso e manutenção.',
        },
      ],
    },
    destaque: {
      rotulo: 'Decisões com data',
      frase: 'Boa parte dos atrasos vem de escolhas que ainda não foram feitas.',
      texto:
        'Revestimento, metais, marcenaria. Em obra de alto padrão, cada escolha tem um dia certo para ser feita. No cronograma, as decisões que dependem de você aparecem com data, antes de virarem atraso.',
    },
    responsavel: 'engenheiro',
    jaTemArquiteto: true,
    tiposCase: ['Residencial'],
  },
  {
    slug: 'comercial',
    numero: '04',
    nome: 'Comercial',
    meta: {
      titulo: 'Obras comerciais de alto padrão: restaurantes, lojas e consultórios',
      descricao:
        'Obras de restaurantes, lojas, consultórios e escritórios no Rio de Janeiro e em Niterói, com prazo amarrado à inauguração. Veja o case Magari Cucina.',
    },
    titulo: ['Obra com data', 'de inauguração.'],
    abertura:
      'Restaurantes, lojas, consultórios e escritórios. O prazo é amarrado à inauguração, e você acompanha o caminho crítico, os pagamentos e as decisões pendentes a cada semana.',
    tipoFormulario: 'comercial',
    incluido: {
      titulo: 'Do projeto à porta aberta.',
      itens: [
        { t: 'Projeto de arquitetura e interiores', d: 'Com RRT, quando contratado.' },
        { t: 'Compatibilização de projetos', d: 'Arquitetura, estrutura e instalações antes da obra.' },
        { t: 'Orçamento por etapa', d: 'Material, mão de obra e prazo, com preço fechado item a item.' },
        { t: 'Execução com engenheiro responsável', d: 'ART registrada, com nome e CREA.' },
        {
          t: 'Cronograma até a inauguração',
          d: 'Com o caminho crítico à vista e as decisões que dependem de você, com data.',
        },
        { t: 'Entrega documentada', d: 'Vistoria final, termo de entrega, garantias e manual de uso e manutenção.' },
      ],
    },
    destaque: {
      rotulo: 'Prazo',
      frase: 'Num negócio, cada semana de obra a mais é uma semana de portas fechadas.',
      texto:
        'Por isso o cronograma mostra o que atrasou, por quê e qual é o plano para recuperar, e não só a data final.',
    },
    responsavel: 'engenheiro',
    jaTemArquiteto: true,
    tiposCase: ['Comercial'],
  },
]

export function servico(slug: Servico['slug']) {
  const s = SERVICOS.find(x => x.slug === slug)
  if (!s) throw new Error(`Serviço desconhecido: ${slug}`)
  return s
}
