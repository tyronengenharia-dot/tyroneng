import { PENDENTE, type Pendente } from './pendente'

export type Foto = {
  src: string
  alt: string
  largura: number
  altura: number
  /** Ponto da foto que fica visível quando ela é cortada (CSS object-position), ex.: 'center 60%' */
  posicao?: string
  /** Preenchido em fotos de REFERÊNCIA (não são obra da Tyron): diz o que deve substituí-la */
  referencia?: string
}

// Foto de referência visual: serve para a prévia mostrar o clima desejado, mas
// NÃO é obra da Tyron. Aparece marcada na prévia e, como os dados pendentes, faz
// o build com SITE_PUBLICO=1 falhar (scripts/check-placeholders.mjs).
export function REFERENCIA(substituirPor: string, foto: Omit<Foto, 'referencia'>): Foto {
  return { ...foto, referencia: substituirPor }
}

// Fotografia é o que mais dá "alto padrão" ao site (revisão de 11/12/2026).
// Só fotos de obra entregue, com qualidade profissional (brief 5.6): mínimo de
// 2000 px no lado maior, nada de imagem comprimida pelo WhatsApp, alt descritivo
// e autorização do cliente. Arquivos em /public/site/fotos/.
export const FOTOS: Record<'hero' | 'projetoEObra' | 'painel', Foto | Pendente> = {
  /** Fundo do topo da home: ambiente pronto, luz quente */
  // Obra da Tyron (fotos enviadas pelo Rodrigo em 12/12/2026). Vertical: no
  // computador a foto é cortada na horizontal, centrada nas poltronas e no sofá.
  hero: {
    src: '/site/fotos/sala-estar-escritorio.jpg',
    alt: 'Sala de estar de escritório com duas poltronas de madeira escura, mesa de centro de mármore, sofá de couro caramelo e estantes com painel ripado de madeira',
    largura: 1500,
    altura: 2000,
    posicao: 'center 62%',
  },
  /** Seção "Arquitetura em parceria": vertical, detalhe de acabamento */
  projetoEObra: {
    src: '/site/fotos/detalhe-mesa-marmore.jpg',
    alt: 'Mesa de centro de mármore marrom com livro e bowl de vidro; ao fundo, poltrona de madeira escura e janela com persiana',
    largura: 1500,
    altura: 2000,
  },
  /** Fundo da seção do painel: obra em andamento, organizada, equipe com EPI */
  painel: PENDENTE('foto de obra em andamento, organizada, com equipe de EPI'),
}
