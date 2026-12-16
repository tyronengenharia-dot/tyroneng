'use client'

import { useActionState, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { abrirChamado, responderChamado, type EstadoChamado } from '@/app/painel/obra/[id]/chamados/acoes'
import { LIMITE_ASSUNTO, LIMITE_TEXTO, TIPOS_CHAMADO, type TipoChamado } from '@/lib/painel/chamados'
import { cn } from '@/lib/utils'

const botao =
  'inline-flex h-12 items-center justify-center gap-2 bg-grafite px-7 text-[12px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco disabled:opacity-60'

/** Abrir um chamado: tipo, assunto e o que a pessoa precisa. */
export function NovoChamado({ obraId }: { obraId: string }) {
  const [tipo, setTipo] = useState<TipoChamado | ''>('')
  const [assunto, setAssunto] = useState('')
  const [texto, setTexto] = useState('')
  const [estado, enviar, enviando] = useActionState<EstadoChamado, FormData>(async (anterior, form) => {
    const r = await abrirChamado(anterior, form)
    if (r.ok) {
      setTipo('')
      setAssunto('')
      setTexto('')
    }
    return r
  }, {})

  return (
    <form action={enviar} className="space-y-6">
      <input type="hidden" name="obra" value={obraId} />
      <fieldset>
        <legend className="sobrelinha text-aco">Tipo</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {TIPOS_CHAMADO.map(t => (
            <label
              key={t.valor}
              className={cn(
                'flex min-h-11 cursor-pointer gap-3 border p-4 transition-colors',
                tipo === t.valor ? 'border-grafite bg-papel' : 'border-concreto bg-branco hover:border-grafite/40',
              )}
            >
              <input
                type="radio"
                name="tipo"
                value={t.valor}
                checked={tipo === t.valor}
                onChange={() => setTipo(t.valor)}
                required
                className="mt-1 size-4 flex-none accent-[#141619]"
              />
              <span>
                <span className="block text-[15px] font-medium">{t.rotulo}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-cinza">{t.ajuda}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="ch-assunto" className="sobrelinha block text-aco">
          Assunto
        </label>
        <input
          id="ch-assunto"
          name="assunto"
          value={assunto}
          onChange={e => setAssunto(e.target.value)}
          required
          minLength={3}
          maxLength={LIMITE_ASSUNTO}
          placeholder="Ex.: Tomada a mais na cozinha"
          className="mt-2 block h-12 w-full border border-concreto bg-branco px-3 text-[15px] outline-none focus:border-grafite"
        />
      </div>

      <div>
        <label htmlFor="ch-texto" className="sobrelinha block text-aco">
          O que você precisa
        </label>
        <textarea
          id="ch-texto"
          name="texto"
          value={texto}
          onChange={e => setTexto(e.target.value)}
          required
          rows={5}
          maxLength={LIMITE_TEXTO}
          placeholder="Conte com detalhes: onde, o quê e, se for o caso, até quando."
          className="mt-2 block w-full resize-y border border-concreto bg-branco p-3 text-[15px] leading-relaxed outline-none focus:border-grafite"
        />
      </div>

      {estado.erro && (
        <p role="alert" className="text-sm text-atraso-texto">
          {estado.erro}
        </p>
      )}
      {estado.ok && (
        <p role="status" className="bg-ok-fundo px-4 py-3 text-sm text-ok-texto">
          Chamado nº {estado.numero} aberto. A equipe foi avisada e a resposta aparece aqui.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-md text-[13px] leading-relaxed text-cinza">Fica registrado com o seu nome, a data e a hora. Todos que acompanham a obra veem.</p>
        <button type="submit" disabled={enviando} className={botao}>
          {enviando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          Abrir chamado
        </button>
      </div>
    </form>
  )
}

/** Responder dentro de um chamado (reabre, se estiver resolvido). */
export function ResponderChamado({ obraId, chamadoId, resolvido }: { obraId: string; chamadoId: string; resolvido: boolean }) {
  const [texto, setTexto] = useState('')
  const [estado, enviar, enviando] = useActionState<EstadoChamado, FormData>(async (anterior, form) => {
    const r = await responderChamado(anterior, form)
    if (r.ok) setTexto('')
    return r
  }, {})

  return (
    <form action={enviar} className="mt-5">
      <input type="hidden" name="obra" value={obraId} />
      <input type="hidden" name="chamado" value={chamadoId} />
      <label htmlFor={`r-${chamadoId}`} className="sr-only">
        Sua mensagem
      </label>
      <textarea
        id={`r-${chamadoId}`}
        name="texto"
        value={texto}
        onChange={e => setTexto(e.target.value)}
        required
        rows={2}
        maxLength={LIMITE_TEXTO}
        placeholder={resolvido ? 'Ainda precisa de algo? Escreva e o chamado volta para a equipe.' : 'Escreva uma mensagem para a equipe'}
        className="block w-full resize-y border border-concreto bg-branco p-3 text-[15px] leading-relaxed outline-none focus:border-grafite"
      />
      {estado.erro && (
        <p role="alert" className="mt-2 text-sm text-atraso-texto">
          {estado.erro}
        </p>
      )}
      <div className="mt-3 flex justify-end">
        <button type="submit" disabled={enviando || !texto.trim()} className={cn(botao, 'h-11 px-5')}>
          {enviando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          {resolvido ? 'Reabrir e enviar' : 'Enviar'}
        </button>
      </div>
    </form>
  )
}
