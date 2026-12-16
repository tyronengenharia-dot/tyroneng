// 2.087 · Carregamento das telas da Central: aparece na hora ao navegar ou trocar o filtro, com a barra de
// módulos (layout) ainda visível e utilizável, até o servidor terminar de ler os dados.
import { Loader2 } from 'lucide-react'

const bloco = 'animate-pulse rounded-xl bg-zinc-900 motion-reduce:animate-none'

export default function CarregandoCentral() {
  return <div role="status" aria-live="polite" className="mx-auto max-w-7xl space-y-5 p-4 sm:p-8">
    <p className="flex items-center gap-2 text-sm text-zinc-400">
      <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" /> Carregando…
    </p>
    <div aria-hidden className="space-y-5">
      <div className={`${bloco} h-8 w-72`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className={`${bloco} h-24`} />)}</div>
      <div className={`${bloco} h-72`} />
    </div>
  </div>
}
