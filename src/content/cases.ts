import { PENDENTE, type Pendente } from './pendente'

type Texto = string | Pendente

export type Case = {
  slug: string
  nome: string
  tipo: 'Residencial' | 'Comercial' | 'Arquitetura'
  categoria: string
  cidade: string
  ano: string
  // Ficha numérica (decisão de 11/12/2026): prazo previsto × realizado e
  // aditivos em % do contratado. Nunca valor em R$ sem autorização escrita.
  prazoPrevisto: Texto
  prazoRealizado: Texto
  aditivosPct: Texto
  areaM2: Texto
  escopo: Texto
}

// Só obras reais, com autorização do cliente. Não completar com exemplo.
export const CASES: Case[] = [
  {
    slug: 'magari-cucina',
    nome: 'Magari Cucina',
    tipo: 'Comercial',
    categoria: 'Restaurante',
    cidade: 'Niterói',
    ano: '2026',
    prazoPrevisto: PENDENTE('previsto'),
    prazoRealizado: PENDENTE('real'),
    aditivosPct: PENDENTE('aditivos %'),
    areaM2: PENDENTE('m²'),
    escopo: PENDENTE('escopo'),
  },
]

export const CASE_RECENTE = {
  slug: 'magari-cucina',
  nome: 'Magari Cucina, Niterói',
  escopo: PENDENTE('Escopo') as Texto,
  semanas: PENDENTE('N') as Texto,
}

// Depoimentos: só reais, com nome e autorização. Vazio = seção não aparece.
export const DEPOIMENTOS: { texto: string; autor: string; local: string }[] = []
