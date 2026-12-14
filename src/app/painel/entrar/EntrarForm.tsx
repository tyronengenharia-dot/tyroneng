'use client'

import { useActionState, useState } from 'react'
import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react'
import { confirmarCodigo, pedirCodigo, type EstadoEntrada } from './acoes'

type Props = { emailInicial: string; next: string; aviso?: string }

const campo =
  'block w-full border-0 border-b border-grafite/25 bg-transparent px-0 py-3 text-[17px] text-grafite outline-none transition-colors placeholder:text-chumbo focus:border-grafite'

function Botao({ pendente, children }: { pendente: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pendente}
      className="mt-8 inline-flex h-[52px] w-full items-center justify-center gap-3 bg-grafite px-8 text-[13px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite disabled:opacity-60"
    >
      {pendente ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
      {children}
      {!pendente && <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.6} />}
    </button>
  )
}

export function EntrarForm({ emailInicial, next, aviso }: Props) {
  const [estadoEmail, pedir, pedindo] = useActionState<EstadoEntrada, FormData>(pedirCodigo, {
    etapa: 'email',
    email: emailInicial,
  })
  const [estadoCodigo, confirmar, confirmando] = useActionState<EstadoEntrada, FormData>(confirmarCodigo, {
    etapa: 'codigo',
    email: '',
  })
  // "Usar outro e-mail" descarta a resposta atual; um novo envio gera outra.
  const [descartado, setDescartado] = useState<EstadoEntrada | null>(null)

  const naEtapaCodigo = estadoEmail.etapa === 'codigo' && estadoEmail !== descartado
  const email = estadoEmail.email

  if (naEtapaCodigo) {
    return (
      <div>
        <p className="sobrelinha text-aco">Passo 2 de 2</p>
        <h2 className="mt-3 text-[34px] font-light leading-tight tracking-[-0.02em]">Confira seu e-mail.</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-aco">
          Se <strong className="font-medium text-grafite">{email}</strong> tiver acesso a uma obra, você vai receber um
          código de 6 dígitos e um link de entrada. Pode levar até um minuto; confira também o spam.
        </p>

        <form action={confirmar} className="mt-8" noValidate>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="next" value={next} />
          <label htmlFor="codigo" className="sobrelinha text-aco">
            Código
          </label>
          <input
            id="codigo"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            autoFocus
            required
            aria-invalid={!!estadoCodigo.erro}
            aria-describedby={estadoCodigo.erro ? 'erro-codigo' : undefined}
            className={`${campo} font-mono text-[28px] tracking-[0.45em]`}
            placeholder="000000"
          />
          {estadoCodigo.erro && (
            <p id="erro-codigo" role="alert" className="mt-3 text-sm text-atraso-texto">
              {estadoCodigo.erro}
            </p>
          )}
          <Botao pendente={confirmando}>Entrar na obra</Botao>
        </form>

        <button
          type="button"
          onClick={() => setDescartado(estadoEmail)}
          className="mt-6 inline-flex min-h-11 items-center gap-2 text-[13px] uppercase tracking-[0.14em] text-aco hover:text-grafite"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.6} /> Usar outro e-mail ou pedir de novo
        </button>
      </div>
    )
  }

  return (
    <div>
      <p className="sobrelinha text-aco">Área do cliente</p>
      <h2 className="mt-3 text-[34px] font-light leading-tight tracking-[-0.02em]">Entrar sem senha.</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-aco">
        Digite o e-mail cadastrado na sua obra. Enviamos um código de acesso na hora.
      </p>
      {aviso && (
        <p role="status" className="mt-6 border-l-2 border-sinal bg-branco px-4 py-3 text-sm text-aco">
          {aviso}
        </p>
      )}

      <form action={pedir} className="mt-8" noValidate>
        <input type="hidden" name="next" value={next} />
        <label htmlFor="email" className="sobrelinha text-aco">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          defaultValue={email}
          required
          aria-invalid={!!estadoEmail.erro}
          aria-describedby={estadoEmail.erro ? 'erro-email' : undefined}
          className={campo}
          placeholder="voce@email.com"
        />
        {estadoEmail.erro && (
          <p id="erro-email" role="alert" className="mt-3 text-sm text-atraso-texto">
            {estadoEmail.erro}
          </p>
        )}
        <Botao pendente={pedindo}>Receber código</Botao>
      </form>
    </div>
  )
}
