import { PENDENTE, type Pendente } from './pendente'

export type Foto = { src: string; alt: string; largura: number; altura: number }

// Fotografia é o que mais dá "alto padrão" ao site (revisão de 11/12/2026).
// Só fotos de obra entregue, com qualidade profissional (brief 5.6): mínimo de
// 2000 px no lado maior, nada de imagem comprimida pelo WhatsApp, alt descritivo
// e autorização do cliente. Arquivos em /public/site/fotos/.
export const FOTOS: Record<'hero' | 'projetoEObra' | 'painel', Foto | Pendente> = {
  /** Fundo do topo da home: horizontal, ≥ 2400 px, ambiente pronto, luz quente */
  hero: PENDENTE('foto de obra entregue para o topo, horizontal, ≥ 2400 px'),
  /** Seção "Projeto e obra sob o mesmo teto": vertical, detalhe de acabamento ou projeto na obra */
  projetoEObra: PENDENTE('foto vertical: detalhe de acabamento ou projeto em obra'),
  /** Fundo da seção do painel: obra em andamento, organizada, equipe com EPI */
  painel: PENDENTE('foto de obra em andamento, organizada, com equipe de EPI'),
}
