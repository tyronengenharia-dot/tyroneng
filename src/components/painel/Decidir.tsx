'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { decidir, type EstadoDecisao } from '@/app/painel/obra/[id]/decisoes/acoes'
import { cn } from '@/lib/utils'

type Props = {
  obraId: string
  decisaoId: string
  titulo: string
  impacto: string
}

// Botões Aprovar/Recusar com confirmação (diálogo nativo) e comentário opcional.
export function Decidir({ obraId, decisaoId, titulo, impacto }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [escolha, setEscolha] = useState<'aprovar' | 'recusar' | null>(null)
  const [estado, enviar, enviando] = useActionState<EstadoDecisao, FormData>(async (anterior, form) => {
    const r = await decidir(anterior, form)
    if (r.ok) setEscolha(null)
    return r
  }, {})

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (escolha && !d.open) d.showModal()
    if (!escolha && d.open) d.close()
  }, [escolha])

  const aprovar = escolha === 'aprovar'

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setEscolha('recusar')}
          className="h-12 flex-1 border border-grafite/40 px-6 text-[12px] font-medium uppercase tracking-[0.16em] text-grafite transition-colors hover:border-grafite sm:flex-none"
        >
          Recusar
        </button>
        <button
          type="button"
          onClick={() => setEscolha('aprovar')}
          className="h-12 flex-1 bg-grafite px-8 text-[12px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco sm:flex-none"
        >
          Aprovar
        </button>
      </div>

      <dialog
        ref={dialogo}
        onClose={() => setEscolha(null)}
        aria-labelledby={`dlg-${decisaoId}`}
        className="marca m-auto w-[min(520px,calc(100vw-24px))] bg-papel p-0 text-grafite backdrop:bg-noite/70 backdrop:backdrop-blur-sm"
      >
        <form action={enviar} className="p-6 md:p-8">
          <input type="hidden" name="obra" value={obraId} />
          <input type="hidden" name="decisao" value={decisaoId} />
          <input type="hidden" name="escolha" value={escolha ?? ''} />

          <p className={cn('sobrelinha', aprovar ? 'text-ok-texto' : 'text-atraso-texto')}>{aprovar ? 'Aprovar alteração' : 'Recusar alteração'}</p>
          <h2 id={`dlg-${decisaoId}`} className="mt-3 text-[26px] font-light leading-tight tracking-[-0.01em]">
            {titulo}
          </h2>
          <p className="mt-2 font-mono text-[13px] text-aco">{impacto}</p>

          <label htmlFor={`c-${decisaoId}`} className="sobrelinha mt-8 block text-aco">
            Comentário {aprovar ? '(opcional)' : '(recomendado)'}
          </label>
          <textarea
            id={`c-${decisaoId}`}
            name="comentario"
            rows={3}
            maxLength={1000}
            placeholder={aprovar ? 'Alguma observação para a equipe?' : 'Conte o motivo, para a equipe propor outra solução.'}
            className="mt-2 block w-full resize-y border border-concreto bg-branco p-3 text-[15px] outline-none focus:border-grafite"
          />

          <p className="mt-5 text-[13px] leading-relaxed text-cinza">
            A decisão fica registrada com o seu nome, a data e a hora, e não pode ser desfeita pelo painel.
          </p>
          {estado.erro && (
            <p role="alert" className="mt-4 text-sm text-atraso-texto">
              {estado.erro}
            </p>
          )}

          <div className="mt-8 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setEscolha(null)} className="h-12 px-5 text-[12px] font-medium uppercase tracking-[0.16em] text-aco hover:text-grafite">
              Voltar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className={cn(
                'inline-flex h-12 items-center gap-2 px-7 text-[12px] font-medium uppercase tracking-[0.16em] transition-colors disabled:opacity-60',
                aprovar ? 'bg-grafite text-papel hover:bg-aco' : 'bg-atraso-texto text-papel hover:bg-atraso-texto/90',
              )}
            >
              {enviando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {aprovar ? 'Confirmar aprovação' : 'Confirmar recusa'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
