import Image from 'next/image'
import { ehPendente, type Pendente as TipoPendente } from '@/content/pendente'
import type { Foto } from '@/content/fotos'
import { cn } from '@/lib/utils'
import { Pendente } from './Pendente'

type Props = {
  foto: Foto | TipoPendente
  /** escurece a foto para o texto por cima manter contraste AA */
  veu?: 'forte' | 'medio' | 'nenhum'
  prioridade?: boolean
  sizes?: string
  className?: string
}

// Foto que preenche o bloco pai (position: relative). Enquanto a foto não
// chega, mostra um fundo escuro com luz quente e o marcador de pendência.
export function FotoFundo({ foto, veu = 'forte', prioridade, sizes = '100vw', className }: Props) {
  return (
    <div
      aria-hidden={ehPendente(foto) ? undefined : true}
      className={cn('absolute inset-0 overflow-hidden', className)}
    >
      {ehPendente(foto) ? (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_75%_10%,#3a2a1e_0%,#1a1614_45%,#0d0e10_100%)]" />
          <div className="absolute right-4 top-28 max-w-[70%] text-right">
            <Pendente>{foto.pendente}</Pendente>
          </div>
        </>
      ) : (
        <>
          <Image
            src={foto.src}
            alt=""
            fill
            priority={prioridade}
            sizes={sizes}
            className="object-cover"
            style={foto.posicao ? { objectPosition: foto.posicao } : undefined}
          />
          {foto.referencia && (
            <div className="absolute right-4 top-28 z-10 max-w-[70%] text-right">
              <Pendente>foto de referência · {foto.referencia}</Pendente>
            </div>
          )}
        </>
      )}
      {veu !== 'nenhum' && (
        <div
          className={cn(
            'absolute inset-0',
            veu === 'forte'
              ? 'bg-[linear-gradient(90deg,rgba(13,14,16,0.88)_0%,rgba(13,14,16,0.62)_55%,rgba(13,14,16,0.35)_100%)]'
              : 'bg-noite/45',
          )}
        />
      )}
    </div>
  )
}
