import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { EMPRESA } from '@/content/empresa'
import { lerSessao } from '@/lib/painel/dados'
import { EntrarForm } from './EntrarForm'

export const metadata: Metadata = { title: 'Entrar' }

type Props = { searchParams: Promise<{ next?: string; email?: string; link?: string; saiu?: string }> }

export default async function Entrar({ searchParams }: Props) {
  const sp = await searchParams
  if (await lerSessao()) redirect(sp.next?.startsWith('/painel') ? sp.next : '/painel')

  const aviso =
    sp.link === 'invalido'
      ? 'Esse link venceu ou já foi usado. Peça um código novo.'
      : sp.saiu
        ? 'Você saiu do painel.'
        : undefined

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Imagem e assinatura */}
      <section className="grao relative isolate flex min-h-[38dvh] flex-col justify-between overflow-hidden bg-noite p-6 text-papel sm:p-10 lg:min-h-dvh lg:p-14">
        <Image
          src="/site/fotos/sala-estar-escritorio.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 55vw, 100vw"
          className="-z-20 object-cover opacity-55"
          style={{ objectPosition: 'center 62%' }}
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-noite via-noite/50 to-noite/30" />

        <Image src="/brand/tyron-logo-branco-240.png" unoptimized alt="Tyron Engenharia" width={67} height={56} className="h-11 w-auto" />

        <div className="max-w-xl pt-16">
          <p className="sobrelinha text-texto-escuro-3">Obra Aberta</p>
          <h1 className="mt-4 text-[clamp(38px,5.4vw,76px)] font-extralight leading-[0.98] tracking-[-0.035em]">
            Sua obra,
            <br />
            <span className="italic">aberta</span> para você.
          </h1>
          <p className="mt-5 hidden max-w-md text-[15px] leading-relaxed text-texto-escuro-3 sm:block">
            Cronograma, diário com fotos, medições, documentos e decisões, no mesmo sistema que a equipe usa para
            conduzir a obra.
          </p>
        </div>
      </section>

      {/* Formulário */}
      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-[420px]">
          <EntrarForm emailInicial={sp.email ?? ''} next={sp.next ?? '/painel'} aviso={aviso} />

          <div className="mt-12 border-t border-concreto pt-6 text-[13px] leading-relaxed text-cinza">
            O acesso é liberado pela Tyron para quem acompanha cada obra. Não recebeu o convite?{' '}
            <a href={EMPRESA.whatsapp} className="text-grafite underline decoration-grafite/30 underline-offset-4 hover:decoration-sinal">
              Fale com a gente no WhatsApp
            </a>
            .
          </div>
          <p className="mt-6 text-[13px] text-cinza">
            Você é da equipe?{' '}
            <a href="/login" className="text-grafite underline decoration-grafite/30 underline-offset-4 hover:decoration-sinal">
              Entre no sistema
            </a>
          </p>
        </div>
      </section>
    </main>
  )
}
