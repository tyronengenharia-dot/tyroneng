// Menu do site (brief 6.2). A ordem aqui é a ordem na tela.
export const SERVICOS_MENU = [
  { href: '/reformas', rotulo: 'Reformas' },
  { href: '/construcao', rotulo: 'Construção' },
  { href: '/comercial', rotulo: 'Comercial' },
  { href: '/construcao-para-investidores', rotulo: 'Para investidores' },
]

export const MENU = [
  { href: '/como-funciona', rotulo: 'Como funciona' },
  { href: '/obras', rotulo: 'Obras' },
  { rotulo: 'Serviços', filhos: SERVICOS_MENU },
  { href: '/sobre', rotulo: 'Sobre' },
] as const

export const CTA_ORCAMENTO = { href: '/contato', rotulo: 'Pedir orçamento' }

// "Área do cliente" (menu e rodapé) só aparece quando o painel estiver no ar com
// obra real (brief: não prometer o painel antes da Fase 4). Ligado em 15/12/2026
// com o OK do Rodrigo (item 4.08).
export const PAINEL_NO_AR = true
