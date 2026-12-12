import { PENDENTE, type Pendente } from './pendente'

export type Foto = {
  src: string
  alt: string
  largura: number
  altura: number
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
  /** Fundo do topo da home: horizontal, ≥ 2400 px, ambiente pronto, luz quente */
  // Referência enviada pelo Rodrigo em 11/12/2026 (não é obra da Tyron).
  hero: REFERENCIA('foto real de obra entregue no lugar desta referência (capa)', {
    src: '/site/fotos/capa-living.jpg',
    alt: 'Sala de estar com painel de madeira, parede de travertino iluminada, sofá curvo claro e jardim tropical atrás da janela',
    largura: 2000,
    altura: 1126,
  }),
  /** Seção "Projeto e obra sob o mesmo teto": vertical, detalhe de acabamento ou projeto na obra */
  // Referência enviada pelo Rodrigo em 11/12/2026 (não é obra da Tyron).
  projetoEObra: REFERENCIA('foto real de detalhe de acabamento no lugar desta referência', {
    src: '/site/fotos/detalhe-porta-travertino.jpg',
    alt: 'Detalhe de porta ripada de madeira com puxador de latão ao lado de pilar revestido em travertino',
    largura: 1947,
    altura: 2000,
  }),
  /** Fundo da seção do painel: obra em andamento, organizada, equipe com EPI */
  painel: PENDENTE('foto de obra em andamento, organizada, com equipe de EPI'),
}
