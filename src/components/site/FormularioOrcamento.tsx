'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef } from 'react'
import { enviarOrcamento, type EstadoOrcamento } from '@/app/(site)/contato/acoes'
import { INVESTIMENTOS, PRAZOS_INICIO, TEM_PROJETO, TIPOS_OBRA_FORMULARIO } from '@/content/orcamento'
import { cn } from '@/lib/utils'
import { lerOrigem } from './RastreioOrigem'

const campo =
  'mt-2 block h-[52px] w-full border-[1.5px] border-grafite bg-branco px-4 text-[17px] text-grafite ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite aria-[invalid=true]:border-atraso-texto'
const rotulo = 'block font-medium'
const obrigatorio = (
  <span aria-hidden="true" className="text-atraso-texto">
    {' '}
    *
  </span>
)

function Erro({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null
  return (
    <p id={id} className="mt-2 text-sm font-medium text-atraso-texto">
      {msg}
    </p>
  )
}

type Opcoes = readonly { valor: string; rotulo: string }[]

function Escolha({
  nome,
  legenda,
  opcoes,
  obrig,
  erro,
  valor,
}: {
  nome: string
  legenda: string
  opcoes: Opcoes
  obrig?: boolean
  erro?: string
  valor?: string
}) {
  return (
    <fieldset aria-describedby={erro ? `erro-${nome}` : undefined}>
      <legend className={rotulo}>
        {legenda}
        {obrig && obrigatorio}
      </legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {opcoes.map(o => (
          <label
            key={o.valor}
            className="flex min-h-11 cursor-pointer items-center gap-2 border-[1.5px] border-concreto bg-branco px-4 has-[:checked]:border-grafite has-[:checked]:bg-papel has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-grafite"
          >
            <input
              type="radio"
              name={nome}
              value={o.valor}
              defaultChecked={valor === o.valor}
              required={obrig}
              className="accent-grafite"
            />
            {o.rotulo}
          </label>
        ))}
      </div>
      <Erro id={`erro-${nome}`} msg={erro} />
    </fieldset>
  )
}

/** `tipoInicial`: tipo de obra já marcado quando o cliente vem de uma página de serviço (`/contato?tipo=…`). */
export function FormularioOrcamento({ tipoInicial }: { tipoInicial?: string } = {}) {
  const [estado, acao, enviando] = useActionState<EstadoOrcamento, FormData>(enviarOrcamento, {})
  const origemRef = useRef<HTMLInputElement>(null)
  const abertoRef = useRef<HTMLInputElement>(null)
  const erros = estado.erros ?? {}
  const v = estado.valores ?? (tipoInicial ? { tipo_obra: tipoInicial } : {})

  // Preenche os campos ocultos direto no DOM (não é estado de tela).
  useEffect(() => {
    if (origemRef.current && !origemRef.current.value) origemRef.current.value = lerOrigem()
    if (abertoRef.current && !abertoRef.current.value) abertoRef.current.value = String(Date.now())
  }, [])

  const inv = (n: string) => (erros[n] ? { 'aria-invalid': true, 'aria-describedby': `erro-${n}` } : {})

  return (
    <form action={acao} noValidate className="space-y-8" aria-describedby={estado.erroGeral ? 'erro-geral' : undefined}>
      {estado.erroGeral && (
        <p
          id="erro-geral"
          role="alert"
          className="border-l-4 border-atraso-texto bg-atraso-fundo px-4 py-3 font-medium text-atraso-texto"
        >
          {estado.erroGeral}
        </p>
      )}
      {Object.keys(erros).length > 0 && (
        <p
          role="alert"
          className="border-l-4 border-atraso-texto bg-atraso-fundo px-4 py-3 font-medium text-atraso-texto"
        >
          Confira os campos marcados abaixo.
        </p>
      )}

      {/* Isca para robôs: fora da tela e fora da ordem de tabulação */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site da empresa
          <input type="text" name="site_empresa" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <input ref={origemRef} type="hidden" name="origem" defaultValue={v.origem} />
      <input ref={abertoRef} type="hidden" name="aberto_em" defaultValue={v.aberto_em} />

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="nome" className={rotulo}>
            Nome{obrigatorio}
          </label>
          <input
            id="nome"
            name="nome"
            autoComplete="name"
            required
            defaultValue={v.nome}
            className={campo}
            {...inv('nome')}
          />
          <Erro id="erro-nome" msg={erros.nome} />
        </div>
        <div>
          <label htmlFor="whatsapp" className={rotulo}>
            WhatsApp{obrigatorio}
          </label>
          <input
            id="whatsapp"
            name="whatsapp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            placeholder="(21) 98765-4321"
            defaultValue={v.whatsapp}
            className={campo}
            {...inv('whatsapp')}
          />
          <Erro id="erro-whatsapp" msg={erros.whatsapp} />
        </div>
        <div>
          <label htmlFor="email" className={rotulo}>
            E-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={v.email}
            className={campo}
            {...inv('email')}
          />
          <Erro id="erro-email" msg={erros.email} />
        </div>
        <div>
          <label htmlFor="local" className={rotulo}>
            Bairro ou cidade da obra{obrigatorio}
          </label>
          <input id="local" name="local" required defaultValue={v.local} className={campo} {...inv('local')} />
          <Erro id="erro-local" msg={erros.local} />
        </div>
      </div>

      <Escolha
        nome="tipo_obra"
        legenda="Tipo de obra"
        opcoes={TIPOS_OBRA_FORMULARIO}
        obrig
        erro={erros.tipo_obra}
        valor={v.tipo_obra}
      />

      <div className="sm:max-w-[calc(50%-12px)]">
        <label htmlFor="metragem" className={rotulo}>
          Metragem aproximada
        </label>
        <input
          id="metragem"
          name="metragem"
          inputMode="numeric"
          placeholder="Ex.: 120 m²"
          defaultValue={v.metragem}
          className={campo}
        />
      </div>

      <Escolha
        nome="prazo_inicio"
        legenda="Quando quer começar"
        opcoes={PRAZOS_INICIO}
        obrig
        erro={erros.prazo_inicio}
        valor={v.prazo_inicio}
      />
      <Escolha
        nome="investimento"
        legenda="Investimento estimado"
        opcoes={INVESTIMENTOS}
        obrig
        erro={erros.investimento}
        valor={v.investimento}
      />
      <Escolha
        nome="tem_projeto"
        legenda="Já tem projeto de arquitetura?"
        opcoes={TEM_PROJETO}
        erro={erros.tem_projeto}
        valor={v.tem_projeto}
      />

      <div>
        <label htmlFor="mensagem" className={rotulo}>
          Conte um pouco da obra
        </label>
        <textarea
          id="mensagem"
          name="mensagem"
          rows={5}
          maxLength={2000}
          defaultValue={v.mensagem}
          className={cn(campo, 'h-auto py-3 leading-relaxed')}
          {...inv('mensagem')}
        />
        <Erro id="erro-mensagem" msg={erros.mensagem} />
      </div>

      <div>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="consentimento"
            required
            defaultChecked={v.consentimento === 'on'}
            className="mt-1 size-5 flex-none accent-grafite"
            {...inv('consentimento')}
          />
          <span>
            Concordo que a Tyron use estes dados para responder ao meu pedido de orçamento, conforme a{' '}
            <Link href="/privacidade" className="font-semibold underline underline-offset-4">
              política de privacidade
            </Link>
            .{obrigatorio}
          </span>
        </label>
        <Erro id="erro-consentimento" msg={erros.consentimento} />
      </div>

      <div className="flex flex-wrap items-center gap-6">
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex h-[52px] items-center justify-center whitespace-nowrap bg-grafite px-8 text-[13px] font-medium uppercase tracking-[0.16em] text-papel transition-colors hover:bg-aco focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite disabled:opacity-60"
        >
          {enviando ? 'Enviando…' : 'Receber proposta'}
        </button>
        <p className="text-sm text-aco">
          <span aria-hidden="true" className="text-atraso-texto">
            *
          </span>{' '}
          obrigatório
        </p>
      </div>
    </form>
  )
}
