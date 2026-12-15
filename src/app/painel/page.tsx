import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowUpRight } from 'lucide-react'
import { lerMinhasObras, lerSessao, ROTULO_PAPEL } from '@/lib/painel/dados'
import { EMPRESA } from '@/content/empresa'
import { sair } from './entrar/acoes'

export const metadata: Metadata = { title: 'Suas obras' }

export default async function MinhasObras() {
  const sessao = await lerSessao()
  if (!sessao) redirect('/painel/entrar')

  const r = await lerMinhasObras()
  const obras = r.ok ? r.dados : []
  // Cliente com uma obra só vai direto para ela.
  if (r.ok && obras.length === 1 && obras[0].papel) redirect(`/painel/obra/${obras[0].id}`)

  return (
    <main className="min-h-dvh bg-noite text-papel">
      <div className="mx-auto max-w-[1100px] px-[clamp(20px,4vw,48px)] pb-24 pt-[max(24px,env(safe-area-inset-top))]">
        <header className="flex items-center justify-between py-4">
          <Image src="/brand/tyron-logo-branco-240.png" unoptimized alt="Tyron Engenharia" width={67} height={56} className="h-10 w-auto" />
          <form action={sair}>
            <button className="min-h-11 text-[12px] uppercase tracking-[0.18em] text-texto-escuro-2 hover:text-papel">
              Sair
            </button>
          </form>
        </header>

        <p className="sobrelinha mt-14 text-texto-escuro-2">Obra Aberta</p>
        <h1 className="mt-3 text-[clamp(36px,5vw,64px)] font-extralight leading-[1.02] tracking-[-0.03em]">
          {obras.length > 1 ? 'Suas obras.' : obras.length ? 'Sua obra.' : 'Nenhuma obra por aqui ainda.'}
        </h1>

        {!r.ok && (
          <p className="mt-6 max-w-lg text-texto-escuro-3">
            O painel está em manutenção. Tente de novo em alguns minutos.
          </p>
        )}

        {r.ok && obras.length === 0 && sessao.equipe && (
          <p className="mt-6 max-w-lg leading-relaxed text-texto-escuro-3">
            Você está como equipe. Para ver o painel de uma obra, abra a obra no sistema, aba{' '}
            <em>Obra Aberta</em>, e use “Ver como o cliente”.{' '}
            <Link href="/admin/obras" className="text-papel underline underline-offset-4">
              Ir para as obras
            </Link>
          </p>
        )}

        {r.ok && obras.length === 0 && !sessao.equipe && (
          <p className="mt-6 max-w-lg leading-relaxed text-texto-escuro-3">
            O e-mail {sessao.email} ainda não está ligado a nenhuma obra com o painel aberto. Se a sua obra já
            começou, fale com a gente no{' '}
            <a href={EMPRESA.whatsapp} className="text-papel underline underline-offset-4">
              WhatsApp
            </a>
            .
          </p>
        )}

        <ul className="mt-12 grid gap-5 md:grid-cols-2">
          {obras.map(o => (
            <li key={o.id}>
              <Link
                href={`/painel/obra/${o.id}`}
                className="group relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden bg-grafite p-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-papel"
              >
                {o.capa_url && (
                  // eslint-disable-next-line @next/next/no-img-element -- capa vem de endereço externo cadastrado pela equipe
                  <img
                    src={o.capa_url}
                    alt=""
                    className="absolute inset-0 -z-20 size-full object-cover opacity-70 transition-transform duration-[1.2s] group-hover:scale-[1.03]"
                    style={{ objectPosition: o.capa_posicao ?? 'center' }}
                  />
                )}
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-noite via-noite/40 to-transparent" />
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="sobrelinha text-texto-escuro-3">
                      {o.papel ? ROTULO_PAPEL[o.papel] : o.ativo ? 'Painel ligado' : 'Painel desligado'}
                    </p>
                    <h2 className="mt-2 text-[26px] font-light leading-tight">{o.nome}</h2>
                    {o.local && <p className="mt-1 text-sm text-texto-escuro-2">{o.local}</p>}
                  </div>
                  <ArrowUpRight aria-hidden="true" className="size-6 flex-none text-papel/70 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" strokeWidth={1.3} />
                </div>
                {o.pendentes > 0 && (
                  <span className="absolute right-5 top-5 bg-sinal px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-sobre-sinal">
                    {o.pendentes} {o.pendentes === 1 ? 'decisão' : 'decisões'}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
