import type { Foto } from './fotos'
import type { Pendente } from './pendente'

type Texto = string | Pendente

export type TipoCase = 'Residencial' | 'Comercial'

export type Depoimento = { texto: string; autor: string; local: string }

// Template de case: brief 6.5. Só obras reais, com autorização do cliente.
export type Case = {
  slug: string
  nome: string
  tipo: TipoCase
  categoria: string
  cidade: string
  ano: string
  bairro: Texto
  /** Frase de abertura do case (ex.: "restaurante de alto padrão em Niterói, entregue para a inauguração") */
  resumo: Texto
  /** O que a Tyron fez: Arquitetura? Engenharia? Ambos? Com o detalhe do escopo. */
  escopo: Texto
  // Ficha numérica (decisão de 11/12/2026): prazo previsto × realizado e
  // aditivos em % do contratado. Nunca valor em R$ sem autorização escrita.
  /** curto, ex.: '14 semanas' */
  prazoPrevisto: Texto
  prazoRealizado: Texto
  aditivosPct: Texto
  /** só o número; o "m²" é acrescentado na tela */
  areaM2: Texto
  desafio: Texto
  solucao: Texto
  /** Foto principal do case: horizontal, ≥ 2000 px, obra entregue */
  foto: Foto | Pendente
  /** Galeria: 3–6 de antes/durante e 8–15 da obra pronta */
  galeria: { antes: Foto[]; durante: Foto[]; depois: Foto[] } | Pendente
  /** Escritório que fez o projeto de arquitetura (a Tyron executa; parceria) */
  projetoArquitetura?: string
  /** Crédito do fotógrafo, quando as fotos forem de um profissional */
  creditoFotos?: string
  /** Opcional (brief): só depoimento real e autorizado */
  depoimento?: Depoimento
}

const f = (arquivo: string, largura: number, altura: number, alt: string): Foto => ({
  src: `/site/obras/magari/${arquivo}.jpg`,
  alt,
  largura,
  altura,
})

// Enviado pelo Rodrigo em 12/12/2026. Ajustes só de escrita (palavra "obra" que
// faltava, crase, pontuação): o Leonardo precisa aprovar esta versão.
const DEPOIMENTO_MAGARI: Depoimento = {
  texto:
    'O Rodrigo (Tyron Engenharia) entregou exatamente o que o projeto da Balsa Arquitetura pretendia. Por mais que fosse uma grande obra e surgisse uma surpresa, o Rodrigo estava sempre à frente para resolver. Muito feliz pela entrega, e agora é tocar o restaurante.',
  autor: 'Leonardo',
  local: 'sócio do Magari Cucina, Icaraí',
}

export const CASES: Case[] = [
  {
    slug: 'magari-cucina',
    nome: 'Magari Cucina',
    tipo: 'Comercial',
    categoria: 'Restaurante',
    cidade: 'Niterói',
    ano: '2026',
    // Autorização: Leonardo (sócio), por WhatsApp em 12/12/2026, uso total em marketing
    // do nome e das fotos do Magari (print guardado com o Rodrigo).
    // Dados enviados pelo Rodrigo em 12/12/2026. Obra de 01/05/2026 a 07/12/2026
    // (entrega prevista para 01/12/2026).
    bairro: 'Icaraí',
    resumo:
      'Retrofit completo de um prédio antigo em Icaraí, transformado em restaurante com cozinha industrial. Entregue sem aditivos.',
    escopo:
      'Retrofit completo do edifício: elétrica e instalações hidrossanitárias refeitas, cozinha industrial e acabamentos que misturam o moderno e o rústico, com detalhes da cultura italiana.',
    projetoArquitetura: 'Balsa Arquitetura',
    prazoPrevisto: '214 dias',
    prazoRealizado: '220 dias',
    aditivosPct: '0%',
    areaM2: '306,93',
    desafio:
      'Toda reforma é um tiro no escuro: você vê a maquiagem por fora, mas não o que está escondido atrás de cada parede. Num prédio antigo, mais ainda. Era preciso transformar essa edificação num ambiente extremamente limpo e organizado para uma cozinha industrial, sem demolir nem danificar detalhes construtivos que precisavam ficar.',
    solucao:
      'Toda a elétrica foi refeita para acompanhar o aumento de carga da cozinha, e todas as instalações hidrossanitárias foram refeitas. Os detalhes construtivos originais foram protegidos e reaproveitados durante a obra. Com o projeto da Balsa Arquitetura bem resolvido, não houve nenhum aditivo de contrato; a entrega saiu 6 dias depois da data prevista.',
    // Fotos provisórias, do celular do Rodrigo (12/12/2026), até chegarem as do
    // fotógrafo profissional. Originais em /MAGARI (fora do git); versões do site
    // sem metadados em /public/site/obras/magari/. As de "depois" têm só 960 px.
    foto: {
      src: '/site/obras/magari/capa-fachada.jpg',
      alt: 'Fachada do Magari Cucina, sobrado de esquina pintado de verde, com portas e janelas de esquadria escura',
      largura: 2400,
      altura: 3200,
      posicao: 'center 60%',
    },
    galeria: {
      antes: [
        f(
          'antes-fachada',
          1125,
          2000,
          'Antes: o sobrado da esquina com a fachada descascada e as portas de enrolar fechadas',
        ),
        f('antes-demolicao', 1500, 2000, 'Antes: demolição interna, com entulho de tijolos no salão'),
        f('antes-parede-tijolos', 1500, 2000, 'Antes: parede de tijolos antiga revelada durante a demolição'),
      ],
      durante: [
        f(
          'durante-cozinha',
          1500,
          2000,
          'Durante: cozinha industrial com piso e paredes revestidos em cerâmica branca',
        ),
        {
          ...f('durante-forno', 1125, 2000, 'Durante: forno de pizza instalado e revestido com pastilhas'),
          posicao: 'center 75%',
        },
        f('durante-pendentes', 1125, 2000, 'Durante: luminárias pendentes no pé-direito duplo, ainda com andaime'),
        f('durante-forro', 1500, 2000, 'Durante: forro decorativo em relevo no corredor'),
        f('durante-cobertura', 1125, 2000, 'Durante: estrutura metálica e cobertura de vidro do terraço'),
        f('durante-piso', 1500, 2000, 'Durante: assentamento do piso cerâmico'),
      ],
      depois: [
        f('depois-salao', 960, 1280, 'Depois: salão com mesas redondas, escada de madeira e o bar ao fundo'),
        f('depois-parede-tijolos', 960, 1280, 'Depois: mesa junto à parede de tijolos antiga, mantida aparente'),
        f(
          'depois-pendentes',
          960,
          1280,
          'Depois: pendentes de vidro, forro em relevo e jardineira sobre a parede de tijolos',
        ),
        f('depois-bar', 960, 1280, 'Depois: bar com bancada de pedra escura e prateleira de garrafas iluminada'),
        f(
          'depois-mezanino',
          960,
          1280,
          'Depois: salão visto do mezanino, com mesa redonda de pedra e plantas pendentes',
        ),
      ],
    },
    depoimento: DEPOIMENTO_MAGARI,
  },
]

export function casePorSlug(slug: string) {
  return CASES.find(c => c.slug === slug)
}

// Depoimentos da home: só reais, com nome e autorização. Vazio = seção não aparece.
export const DEPOIMENTOS: Depoimento[] = [DEPOIMENTO_MAGARI]
