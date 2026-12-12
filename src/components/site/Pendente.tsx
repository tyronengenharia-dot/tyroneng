import { ehPendente, type Pendente as TipoPendente } from '@/content/pendente'

// Marcador visível de dado que falta. Nunca deve chegar ao site publicado:
// o build com SITE_PUBLICO=1 falha se encontrar um (scripts/check-placeholders.mjs).
export function Pendente({ children }: { children: React.ReactNode }) {
  return (
    <span
      title="Dado pendente: o Rodrigo precisa fornecer"
      className="mx-0.5 inline-block bg-atencao-fundo px-1 font-mono text-[0.85em] text-atencao-texto outline-1 outline-dashed outline-atencao-texto/60"
    >
      [{children}]
    </span>
  )
}

/** Mostra o texto, ou o marcador se o dado ainda estiver pendente. */
export function Valor({ v }: { v: string | TipoPendente }) {
  return ehPendente(v) ? <Pendente>{v.pendente}</Pendente> : <>{v}</>
}
