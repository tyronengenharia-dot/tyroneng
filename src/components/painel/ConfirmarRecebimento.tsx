'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { confirmarRecebimento, type EstadoRecebimento } from '@/app/painel/obra/[id]/entrega/acoes'

type Props = { obraId: string; obraNome: string; entregueEm: string; ressalvas: number }

// Botão "Confirmar recebimento" com diálogo: declaração, ressalvas e comentário.
export function ConfirmarRecebimento({ obraId, obraNome, entregueEm, ressalvas }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [aberto, setAberto] = useState(false)
  const [estado, enviar, enviando] = useActionState<EstadoRecebimento, FormData>(async (anterior, form) => {
    const r = await confirmarRecebimento(anterior, form)
    if (r.ok) setAberto(false)
    return r
  }, {})

  useEffect(() => {
    const d = dialogo.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
  }, [aberto])

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="h-12 w-full bg-papel px-8 text-[12px] font-medium uppercase tracking-[0.16em] text-grafite transition-colors hover:bg-areia sm:w-auto"
      >
        Confirmar recebimento
      </button>

      <dialog
        ref={dialogo}
        onClose={() => setAberto(false)}
        aria-labelledby="dlg-receber"
        className="marca m-auto w-[min(540px,calc(100vw-24px))] bg-papel p-0 text-grafite backdrop:bg-noite/70 backdrop:backdrop-blur-sm"
      >
        <form action={enviar} className="p-6 md:p-8">
          <input type="hidden" name="obra" value={obraId} />
          <p className="sobrelinha text-ok-texto">Recebimento da obra</p>
          <h2 id="dlg-receber" className="mt-3 text-[26px] font-light leading-tight tracking-[-0.01em]">
            {obraNome}
          </h2>
          <p className="mt-2 font-mono text-[13px] text-aco">Entregue em {entregueEm}</p>

          <p className="mt-6 text-[15px] leading-relaxed">
            {ressalvas
              ? ressalvas === 1
                ? 'A pendência ainda aberta entra no termo como ressalva, e a Tyron segue responsável por ela no prazo combinado.'
                : `As ${ressalvas} pendências ainda abertas entram no termo como ressalvas, e a Tyron segue responsável por elas no prazo combinado.`
              : 'Todas as pendências da vistoria foram resolvidas. O termo sai sem ressalvas.'}
          </p>

          <label className="mt-6 flex items-start gap-3 text-[15px] leading-relaxed">
            <input type="checkbox" name="ciente" value="sim" required className="mt-1 size-4 flex-none accent-grafite" />
            Declaro que recebi a obra, fiz a vistoria final com a equipe e recebi o manual de uso, manutenção e garantias.
          </label>

          <label htmlFor="c-receber" className="sobrelinha mt-6 block text-aco">
            Comentário (opcional)
          </label>
          <textarea
            id="c-receber"
            name="comentario"
            rows={3}
            maxLength={1000}
            placeholder="Alguma observação para registrar no termo?"
            className="mt-2 block w-full resize-y border border-concreto bg-branco p-3 text-[15px] outline-none focus:border-grafite"
          />

          <p className="mt-5 text-[13px] leading-relaxed text-cinza">
            O recebimento fica registrado com o seu nome, a data e a hora, e não pode ser desfeito pelo painel. Os prazos de garantia contam a partir da
            data da entrega.
          </p>
          {estado.erro && (
            <p role="alert" className="mt-4 text-sm text-atraso-texto">
              {estado.erro}
            </p>
          )}

          <div className="mt-8 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setAberto(false)} className="h-12 px-5 text-[12px] font-medium uppercase tracking-[0.16em] text-aco hover:text-grafite">
              Voltar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="inline-flex h-12 items-center gap-2 bg-grafite px-7 text-[12px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco disabled:opacity-60"
            >
              {enviando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              Confirmar
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
