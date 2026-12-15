'use client'

import { useActionState } from 'react'
import { Loader2 } from 'lucide-react'
import { convidarPessoa, reenviarConvite, removerPessoa, type EstadoPessoas } from '@/app/painel/obra/[id]/conta/acoes'
import type { PessoaPainel } from '@/lib/painel/dados'
import { cn } from '@/lib/utils'

const ROTULO: Record<string, string> = { titular: 'Titular do contrato', familia: 'Família', arquiteto: 'Arquitetura', outro: 'Convidado' }

const fmt = (ts: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(ts)).replace('.', '')

function situacao(p: PessoaPainel) {
  if (p.eu) return 'Você'
  if (p.ultimo_acesso_em) return `Último acesso em ${fmt(p.ultimo_acesso_em)}`
  if (p.convite_enviado_em) return `Convite enviado em ${fmt(p.convite_enviado_em)} · ainda não entrou`
  return 'Convite ainda não enviado'
}

function Linha({ p, obraId, somenteLeitura }: { p: PessoaPainel; obraId: string; somenteLeitura: boolean }) {
  const [env, reenviar, reenviando] = useActionState<EstadoPessoas, FormData>(reenviarConvite, {})
  const [rem, remover, removendo] = useActionState<EstadoPessoas, FormData>(removerPessoa, {})
  const erro = env.erro ?? rem.erro

  return (
    <li className="py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 sm:flex-1">
          <p className="text-[16px] leading-snug">
            {p.nome}
            <span className="ml-2 text-[11px] uppercase tracking-[0.08em] text-cinza">{ROTULO[p.papel] ?? p.papel}</span>
            {p.pode_aprovar && !p.eu && <span className="ml-2 text-[11px] uppercase tracking-[0.08em] text-ok-texto">decide</span>}
          </p>
          <p className="mt-0.5 break-all text-sm text-aco">{p.email}</p>
          <p className="mt-1 font-mono text-[12px] text-cinza">
            {situacao(p)}
            {p.convidado_por && !p.eu ? ` · convidado por ${p.convidado_por.split(' ')[0]}` : ''}
          </p>
        </div>
        {!somenteLeitura && !p.eu && (
          <div className="flex flex-none items-center gap-4">
            <form action={reenviar}>
              <input type="hidden" name="obra" value={obraId} />
              <input type="hidden" name="acesso" value={p.id} />
              <button disabled={reenviando} className="inline-flex min-h-11 items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-aco hover:text-grafite disabled:opacity-60">
                {reenviando && <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />}
                {env.ok ? 'Convite enviado' : p.convite_enviado_em || p.ultimo_acesso_em ? 'Reenviar convite' : 'Enviar convite'}
              </button>
            </form>
            {p.pode_remover && (
              <form
                action={remover}
                onSubmit={e => {
                  if (!confirm(`Remover ${p.nome}? A pessoa deixa de ver a obra na hora. Dá para convidar de novo depois.`)) e.preventDefault()
                }}
              >
                <input type="hidden" name="obra" value={obraId} />
                <input type="hidden" name="acesso" value={p.id} />
                <button disabled={removendo} className="inline-flex min-h-11 items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-atraso-texto hover:underline disabled:opacity-60">
                  {removendo && <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />}
                  Remover
                </button>
              </form>
            )}
          </div>
        )}
      </div>
      {erro && (
        <p role="alert" className="mt-2 text-sm text-atraso-texto">
          {erro}
        </p>
      )}
    </li>
  )
}

/** Lista de quem acompanha a obra e convite de novas pessoas (titular). A equipe vê em prévia, sem ações. */
export function GerenciarPessoas({ obraId, pessoas, somenteLeitura }: { obraId: string; pessoas: PessoaPainel[]; somenteLeitura: boolean }) {
  const [estado, convidar, convidando] = useActionState<EstadoPessoas, FormData>(convidarPessoa, {})
  const convidados = pessoas.filter(p => p.papel !== 'titular').length
  const v = estado.valores

  return (
    <>
      <ul className="divide-y divide-concreto">
        {pessoas.map(p => (
          <Linha key={p.id} p={p} obraId={obraId} somenteLeitura={somenteLeitura} />
        ))}
      </ul>

      {!somenteLeitura && (
        <form action={convidar} className="mt-8 border-t border-grafite/80 pt-6">
          <input type="hidden" name="obra" value={obraId} />
          <p className="sobrelinha text-aco">Convidar alguém</p>
          <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_190px]">
            <label className="block">
              <span className="text-sm text-aco">Nome</span>
              <input
                name="nome"
                defaultValue={v?.nome}
                required
                minLength={2}
                maxLength={80}
                autoComplete="off"
                className="mt-1 block h-12 w-full border border-concreto bg-branco px-3 text-[15px] outline-none focus:border-grafite"
              />
            </label>
            <label className="block">
              <span className="text-sm text-aco">E-mail</span>
              <input
                name="email"
                type="email"
                defaultValue={v?.email}
                required
                maxLength={200}
                autoComplete="off"
                inputMode="email"
                className="mt-1 block h-12 w-full border border-concreto bg-branco px-3 text-[15px] outline-none focus:border-grafite"
              />
            </label>
            <label className="block">
              <span className="text-sm text-aco">Quem é</span>
              <select name="papel" key={v?.papel ?? "familia"} defaultValue={v?.papel ?? "familia"} className="mt-1 block h-12 w-full border border-concreto bg-branco px-3 text-[15px] outline-none focus:border-grafite">
                <option value="familia">Família</option>
                <option value="arquiteto">Arquitetura</option>
                <option value="outro">Convidado</option>
              </select>
            </label>
          </div>
          <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-cinza">
            Quem você convidar vê o mesmo que você: cronograma, diário com fotos, financeiro e documentos. Só quem a Tyron autoriza decide alterações e
            confirma a entrega. A pessoa recebe um e-mail e entra com um código, sem senha. {convidados}/12 pessoas convidadas.
          </p>
          {estado.erro && (
            <p role="alert" className="mt-4 text-sm text-atraso-texto">
              {estado.erro}
            </p>
          )}
          {estado.ok && (
            <p role="status" className={cn('mt-4 text-sm', estado.aviso ? 'text-atencao-texto' : 'text-ok-texto')}>
              {estado.aviso ?? 'Convite enviado.'}
            </p>
          )}
          <button
            disabled={convidando}
            className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 bg-grafite px-7 text-[12px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco disabled:opacity-60 sm:w-auto"
          >
            {convidando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            Convidar
          </button>
        </form>
      )}
    </>
  )
}
