import type { TipoCase } from './cases'

// Páginas de serviço (brief 6.1 e 6.8). Arquitetura não é vendida pela Tyron
// (decisão do Rodrigo, 12/12/2026): projetos vêm de escritórios parceiros ou do
// arquiteto do cliente; a Tyron executa. Os textos vêm do brief: Apêndice A
// (lista de serviços), 4.1–4.3 (mensagem, riscos, arquitetura), 7 (decisões
// com data) e 9 (NBR 16280, CAU). Nada de número, prazo ou promessa nova aqui:
// o que for dado da Tyron entra como PENDENTE até o Rodrigo confirmar.

export type Servico = {
  slug: 'reformas' | 'construcao' | 'comercial' | 'construcao-para-investidores'
  numero: string
  /** Rótulo curto (menu, sobrelinha) */
  nome: string
  meta: { titulo: string; descricao: string }
  /** H1 em duas linhas; a segunda vai em itálico */
  titulo: [string, string]
  abertura: string
  /** Valor de `tipo_obra` para já vir marcado no formulário (sem valor = o cliente escolhe) */
  tipoFormulario?: 'construcao' | 'comercial'
  incluido: { titulo: string; itens: { t: string; d?: string }[] }
  destaque: { rotulo: string; frase: string; texto: string }
  /** Mostrar a nota "Já tem arquiteto?" (páginas de execução) */
  jaTemArquiteto: boolean
  /** Tipos de case que aparecem como prova nesta página */
  tiposCase: TipoCase[]
  /** Nota em destaque depois do "incluído" (ex.: o que a página NÃO oferece) */
  nota?: { rotulo: string; texto: string }
}

export const SERVICOS: Servico[] = [
  {
    slug: 'reformas',
    numero: '01',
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
        { t: 'Execução do projeto de arquitetura', d: 'De um escritório parceiro ou do seu arquiteto.' },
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
    jaTemArquiteto: true,
    tiposCase: ['Residencial'],
  },
  {
    slug: 'construcao',
    numero: '02',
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
        { t: 'Execução do projeto de arquitetura', d: 'De um escritório parceiro ou do seu arquiteto.' },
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
    jaTemArquiteto: true,
    tiposCase: ['Residencial'],
  },
  {
    slug: 'comercial',
    numero: '03',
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
        { t: 'Execução do projeto de arquitetura', d: 'De um escritório parceiro ou do seu arquiteto.' },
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
    jaTemArquiteto: true,
    tiposCase: ['Comercial'],
  },
  {
    // 7.x (15/12/2026): serviço de construção para quem investe em imóvel. NÃO é
    // oferta de investimento: nada de cota, rentabilidade ou captação (Resolução
    // CVM 160: página aberta é oferta pública; cota de empreendimento é valor
    // mobiliário). A captação de capital é outro item (7.x, via plataforma
    // autorizada pela CVM, depois do advogado).
    slug: 'construcao-para-investidores',
    numero: '04',
    nome: 'Para investidores',
    meta: {
      titulo: 'Construção para investidores: casas e salas para vender ou alugar',
      descricao:
        'Construção para quem investe em imóvel no Rio de Janeiro e em Niterói: custo e prazo antes de começar, preço por etapa, pagamento por medição e o financeiro da obra aberto no celular.',
    },
    titulo: ['Seu capital na obra,', 'à vista o tempo todo.'],
    abertura:
      'Para quem tem o terreno ou o capital e quer construir para vender ou alugar. Estimamos custo e prazo antes de você decidir, fechamos o preço por etapa e você acompanha cada medição e cada pagamento no painel da obra.',
    incluido: {
      titulo: 'O que um investidor precisa para decidir e acompanhar.',
      itens: [
        {
          t: 'Custo e prazo antes de decidir',
          d: 'Estimativa de obra para o seu estudo de viabilidade, antes de fechar o terreno ou o projeto.',
        },
        { t: 'Execução do projeto de arquitetura', d: 'De um escritório parceiro ou do seu arquiteto.' },
        { t: 'Orçamento por etapa', d: 'Material, mão de obra e prazo, com preço fechado item a item.' },
        { t: 'Pagamento por medição', d: 'Você paga o que foi executado e medido, etapa por etapa.' },
        { t: 'Execução com engenheiro responsável', d: 'ART registrada, com nome e CREA.' },
        {
          t: 'Obra Aberta',
          d: 'Cronograma, avanço, diário com fotos, medições, pagamentos e documentos no painel da obra.',
        },
        {
          t: 'Entrega documentada',
          d: 'Termo de entrega, garantias e manual de uso e manutenção: o que o comprador ou o inquilino vai pedir.',
        },
      ],
    },
    destaque: {
      rotulo: 'Prazo é dinheiro',
      frase: 'Em imóvel para investir, cada mês de atraso é um mês sem venda ou aluguel.',
      texto:
        'Por isso o cronograma mostra o caminho crítico, o que atrasou, por quê e qual é o plano para recuperar. E o financeiro mostra o que já foi medido e pago, sem você precisar pedir relatório.',
    },
    jaTemArquiteto: true,
    tiposCase: ['Residencial', 'Comercial'],
    nota: {
      rotulo: 'Para deixar claro',
      texto:
        'A Tyron presta o serviço de construção. O imóvel e o investimento são seus: não captamos recursos nem oferecemos participação em empreendimentos.',
    },
  },
]

export function servico(slug: Servico['slug']) {
  const s = SERVICOS.find(x => x.slug === slug)
  if (!s) throw new Error(`Serviço desconhecido: ${slug}`)
  return s
}
