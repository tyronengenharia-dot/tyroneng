import type { Foto } from './fotos'
import { PENDENTE, type Pendente } from './pendente'

type Texto = string | Pendente

export type TipoCase = 'Residencial' | 'Comercial' | 'Arquitetura'

export type Depoimento = { texto: string; autor: string; local: string }

// Template de case: brief 6.5. Só obras reais, com autorização do cliente.
export type Case = {
  slug: string
  nome: string
  tipo: TipoCase
  categoria: string
  cidade: string
  ano: string
  /** Autorização por escrito do cliente para nome, fotos e números. Sem ela, o case não vai ao ar. */
  autorizacao: true | Pendente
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
  /** Crédito do fotógrafo, quando as fotos forem de um profissional */
  creditoFotos?: string
  /** Opcional (brief): só depoimento real e autorizado */
  depoimento?: Depoimento
}

export const CASES: Case[] = [
  {
    slug: 'magari-cucina',
    nome: 'Magari Cucina',
    tipo: 'Comercial',
    categoria: 'Restaurante',
    cidade: 'Niterói',
    ano: '2026',
    autorizacao: PENDENTE('autorização por escrito do Magari Cucina'),
    bairro: PENDENTE('bairro'),
    resumo: PENDENTE('frase de abertura do case'),
    escopo: PENDENTE('escopo da Tyron'),
    prazoPrevisto: PENDENTE('previsto'),
    prazoRealizado: PENDENTE('real'),
    aditivosPct: PENDENTE('aditivos %'),
    areaM2: PENDENTE('área'),
    desafio: PENDENTE('o desafio da obra'),
    solucao: PENDENTE('as decisões técnicas e o que saiu do plano'),
    foto: PENDENTE('foto profissional da obra entregue, horizontal'),
    galeria: PENDENTE('fotos de antes, durante e da obra pronta'),
  },
]

export function casePorSlug(slug: string) {
  return CASES.find(c => c.slug === slug)
}

// Depoimentos da home: só reais, com nome e autorização. Vazio = seção não aparece.
export const DEPOIMENTOS: Depoimento[] = []
