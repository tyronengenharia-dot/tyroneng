import { PENDENTE, type Pendente } from './pendente'

// Parceiros comerciais exibidos no site (pedido do Rodrigo em 11/12/2026):
// empresas que trabalham junto, fornecedores e marcas usadas nas obras.
// Só nomes reais enviados pelo Rodrigo. Logo: arquivo em /public/site/parceiros/
// (SVG ou PNG transparente, enviado pela própria empresa ou tirado do site oficial
// dela). Sem logo, o nome aparece em texto.

export type CategoriaParceiro = 'parceiro' | 'fornecedor' | 'marca'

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
  parceiro: 'Empresas parceiras',
  fornecedor: 'Fornecedores',
  marca: 'Marcas que usamos',
}

export const PARCEIROS: Parceiro[] = []

// Enquanto a lista estiver vazia, a seção mostra este marcador na prévia (e trava
// a publicação). Ao preencher PARCEIROS, troque por null; com a lista vazia e
// null, a seção some.
export const AVISO_PARCEIROS: Pendente | null = PENDENTE('lista de parceiros, fornecedores e marcas, com logos')
