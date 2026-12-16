// Abre o Postgres embutido (PGlite) dos testes que conferem SQL de verdade.
//
// O pacote NÃO é dependência do projeto: instale só para rodar estes testes, sem
// gravar no package.json (um `npm install` qualquer depois o remove de novo):
//   npm i --no-save @electric-sql/pglite@0.3
//
// Ele é carregado por um nome guardado numa variável, com o tipo descrito aqui. Assim
// a checagem de tipos do build (que passa por todos os .ts, estes testes inclusive) não
// depende de o pacote estar instalado. Importado direto, o build quebraria na Cloudflare.

export type Banco = {
  exec(sql: string): Promise<unknown>
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>
  close(): Promise<void>
}

const PACOTE = '@electric-sql/pglite'

export async function abrirBanco(): Promise<Banco> {
  let pacote: { PGlite: new () => Banco }
  try {
    pacote = await import(PACOTE)
  } catch {
    console.error(`Falta o Postgres embutido dos testes. Instale com:\n  npm i --no-save ${PACOTE}@0.3`)
    process.exit(2)
  }
  return new pacote.PGlite()
}
