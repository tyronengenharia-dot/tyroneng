// 1.027 · Validação de cada registro antes de aceitar a página.
// Registro sem identificação utilizável é rejeitado (conta em `rejeicoes`).
// Campo inválido em registro aproveitável é descartado e o registro segue (conta em `ajustes`).

/** Quantidade por motivo, gravada por página em licitacao_coletas (1.026/1.027). */
export type Contagem = Record<string, number>

export class Validacao {
  readonly rejeicoes: Contagem = {}
  readonly ajustes: Contagem = {}

  rejeitar(motivo: string) {
    this.rejeicoes[motivo] = (this.rejeicoes[motivo] ?? 0) + 1
  }

  /** Data em AAAA-MM-DD[THH:MM[:SS[.fff]]][zona] com dia real e ano entre 1990 e 2100. */
  data(valor: unknown, campo: string): string | null {
    if (valor === null || valor === undefined || valor === '') return null
    const texto = typeof valor === 'string' ? valor.trim() : ''
    const partes = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(texto)
    if (partes) {
      const [, a, m, d, h = '0', min = '0', s = '0'] = partes
      const dia = new Date(Date.UTC(+a, +m - 1, +d))
      if (+a >= 1990 && +a <= 2100 && dia.getUTCMonth() === +m - 1 && dia.getUTCDate() === +d && +h < 24 && +min < 60 && +s < 60) {
        return valor as string // sem alteração: dado válido gera a mesma versão de antes
      }
    }
    this.ajustar('data inválida: ' + campo)
    return null
  }

  /**
   * Valor em reais: número finito entre 0 e 1 trilhão, devolvido sem alteração para
   * que dados válidos gerem a mesma versão de antes. Ausente vira nulo sem ajuste.
   */
  valor(valor: unknown, campo = 'valor'): number | null {
    if (valor === null || valor === undefined) return null
    if (typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 1e12) return valor
    this.ajustar('valor inválido: ' + campo)
    return null
  }

  /** CNPJ com 14 dígitos e dígitos verificadores corretos. */
  cnpj(valor: unknown, campo = 'cnpj'): string | null {
    if (valor === null || valor === undefined || valor === '') return null
    const texto = String(valor)
    if (cnpjValido(texto)) return texto
    this.ajustar('CNPJ inválido: ' + campo)
    return null
  }

  private ajustar(motivo: string) {
    this.ajustes[motivo] = (this.ajustes[motivo] ?? 0) + 1
  }
}

export function cnpjValido(cnpj: string) {
  if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false
  const digito = (base: string, pesos: number[]) => {
    const resto = pesos.reduce((soma, peso, i) => soma + Number(base[i]) * peso, 0) % 11
    return resto < 2 ? 0 : 11 - resto
  }
  const pesos = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  return digito(cnpj, pesos) === Number(cnpj[12]) && digito(cnpj, [6, ...pesos]) === Number(cnpj[13])
}

/** Texto aparado e não vazio, ou nulo. */
export function preenchido(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : null
}

/**
 * Recusa a página quando a maioria dos registros é rejeitada: sinal de mudança de
 * formato na fonte. A execução para com o erro e o cursor preservados.
 */
export function conferirPagina(fonte: string, aceitos: number, rejeicoes: Contagem) {
  const rejeitados = Object.values(rejeicoes).reduce((a, b) => a + b, 0)
  const recebidos = aceitos + rejeitados
  if (recebidos >= 10 && rejeitados * 2 > recebidos) {
    const motivos = Object.entries(rejeicoes).map(([m, n]) => `${m}: ${n}`).join('; ')
    throw new Error(`Página recusada em ${fonte}: ${rejeitados} de ${recebidos} registros inválidos (${motivos}).`)
  }
}
