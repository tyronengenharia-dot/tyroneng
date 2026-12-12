import type { Pendente } from './pendente'

// Parceiros comerciais exibidos no site (pedido do Rodrigo em 11/12/2026):
// empresas que trabalham junto, fornecedores e marcas usadas nas obras.
// Só nomes reais enviados pelo Rodrigo. Logo: arquivo em /public/site/parceiros/
// (SVG ou PNG transparente, enviado pela própria empresa ou tirado do site oficial
// dela). Sem logo, o nome aparece em texto.

export type CategoriaParceiro = 'arquitetura' | 'parceiro' | 'fornecedor' | 'marca'

export type Parceiro = {
  nome: string
  categoria: CategoriaParceiro
  /** ex.: '/site/parceiros/nome.svg' */
  logo?: string
  /** largura/altura reais do arquivo, para não deslocar a página */
  logoLargura?: number
  logoAltura?: number
  site?: string
}

export const ROTULO_CATEGORIA: Record<CategoriaParceiro, string> = {
  arquitetura: 'Escritórios de arquitetura',
  parceiro: 'Empresas parceiras',
  fornecedor: 'Fornecedores',
  marca: 'Marcas que usamos',
}

// Lista enviada pelo Rodrigo em 12/12/2026 (sem logos por enquanto: aparecem os nomes).
export const PARCEIROS: Parceiro[] = [
  { nome: 'Balsa Arquitetura', categoria: 'arquitetura' },
  { nome: 'Tici Andrade Arquitetura', categoria: 'arquitetura' },
  { nome: 'Artefacto', categoria: 'fornecedor' },
  { nome: 'EletroMax Caxias', categoria: 'fornecedor' },
]

/** Escritórios de arquitetura parceiros, para citar no texto (home, sobre, serviços) */
export const ESCRITORIOS_PARCEIROS = PARCEIROS.filter(p => p.categoria === 'arquitetura').map(p => p.nome)

/** "A, B e C" */
export function porExtenso(nomes: string[]) {
  return nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

// Enquanto a lista estiver vazia, a seção mostra este marcador na prévia (e trava
// a publicação). Ao preencher PARCEIROS, troque por null; com a lista vazia e
// null, a seção some.
export const AVISO_PARCEIROS: Pendente | null = null
