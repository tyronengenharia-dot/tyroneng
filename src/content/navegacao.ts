// Menu do site (brief 6.2). A ordem aqui é a ordem na tela.
export const SERVICOS_MENU = [
  { href: '/reformas', rotulo: 'Reformas' },
  { href: '/construcao', rotulo: 'Construção' },
  { href: '/comercial', rotulo: 'Comercial' },
]

export const MENU = [
  { href: '/como-funciona', rotulo: 'Como funciona' },
  { href: '/obras', rotulo: 'Obras' },
  { href: '/arquitetura', rotulo: 'Arquitetura' },
  { rotulo: 'Serviços', filhos: SERVICOS_MENU },
  { href: '/sobre', rotulo: 'Sobre' },
] as const

export const CTA_ORCAMENTO = { href: '/contato', rotulo: 'Pedir orçamento' }

// "Área do cliente" só aparece quando o painel estiver no ar com obra real
// (brief: não prometer o painel antes da Fase 4).
export const PAINEL_NO_AR = false
