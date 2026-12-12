// Marca um dado que só o Rodrigo pode fornecer (brief: "nunca invente dados").
// Na tela vira um marcador visível, e `scripts/check-placeholders.mjs` impede o
// build de produção do site enquanto restar algum `PENDENTE(` ou `<Pendente`.

export type Pendente = { pendente: string }

export function PENDENTE(rotulo: string): Pendente {
  return { pendente: rotulo }
}

export function ehPendente(valor: unknown): valor is Pendente {
  return typeof valor === 'object' && valor !== null && 'pendente' in valor
}
