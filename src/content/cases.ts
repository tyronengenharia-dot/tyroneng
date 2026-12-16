import type { Foto } from './fotos'
import type { Pendente } from './pendente'

// Campo vazio só aparece na prévia de um rascunho, como marcador de pendente:
// obra publicada tem tudo (a migration 0069 não publica com campo vazio).
type Texto = string | Pendente

export type TipoCase = 'Residencial' | 'Comercial'

export type Depoimento = { texto: string; autor: string; local: string }

// Template de case: brief 6.5. Só obras reais, com autorização do cliente.
//
// Desde 15/12/2026 as obras ficam no banco (tabela site_obras, migration 0069),
// são editadas em /admin/site/obras e o site as lê no build, a cada publicação
// (src/lib/siteObrasDados.ts). A Magari Cucina, que estava escrita aqui, foi para
// o banco na própria 0069.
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
  /** O que a Tyron fez, com o detalhe do escopo. */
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
  galeria: { antes: Foto[]; durante: Foto[]; depois: Foto[] }
  /** Escritório que fez o projeto de arquitetura (a Tyron executa; parceria) */
  projetoArquitetura?: string
  /** Crédito do fotógrafo, quando as fotos forem de um profissional */
  creditoFotos?: string
  /** Opcional (brief): só depoimento real e autorizado */
  depoimento?: Depoimento
}
