// Chamados do cliente (item 5.09, migration 0071): rótulos usados no painel, no
// admin e nos avisos. As regras (quem pode, situação, limite) ficam no banco.

export type TipoChamado = 'duvida' | 'pedido' | 'problema' | 'outro'
export type StatusChamado = 'aberto' | 'respondido' | 'resolvido'

export const TIPOS_CHAMADO: { valor: TipoChamado; rotulo: string; ajuda: string }[] = [
  { valor: 'duvida', rotulo: 'Dúvida', ajuda: 'Uma pergunta sobre a obra, o contrato ou o andamento.' },
  { valor: 'pedido', rotulo: 'Pedido', ajuda: 'Algo que você quer que a equipe faça ou mude.' },
  { valor: 'problema', rotulo: 'Problema', ajuda: 'Um defeito, dano ou algo que não está certo.' },
  { valor: 'outro', rotulo: 'Outro assunto', ajuda: 'Qualquer outra coisa que deva ficar registrada.' },
]

export const ROTULO_TIPO: Record<TipoChamado, string> = {
  duvida: 'Dúvida',
  pedido: 'Pedido',
  problema: 'Problema',
  outro: 'Outro',
}

/** Como o cliente lê a situação. */
export const ROTULO_STATUS_CLIENTE: Record<StatusChamado, string> = {
  aberto: 'Com a equipe',
  respondido: 'Respondido',
  resolvido: 'Resolvido',
}

/** Como a equipe lê a situação. */
export const ROTULO_STATUS_EQUIPE: Record<StatusChamado, string> = {
  aberto: 'Aguardando a equipe',
  respondido: 'Respondido',
  resolvido: 'Resolvido',
}

export const LIMITE_ASSUNTO = 120
export const LIMITE_TEXTO = 4000

export const ehTipo = (v: string): v is TipoChamado => TIPOS_CHAMADO.some(t => t.valor === v)
export const ehStatus = (v: string): v is StatusChamado => v === 'aberto' || v === 'respondido' || v === 'resolvido'
