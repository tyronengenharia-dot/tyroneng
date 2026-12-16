import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LogOut, UserRound } from 'lucide-react'
import { EMPRESA } from '@/content/empresa'
import { lerBriefing, lerChamados, lerEntrega, lerObra } from '@/lib/painel/dados'
import { ChamadosTopo, NavBase, NavTopo } from '@/components/painel/NavPainel'
import { SugestaoInstalar } from '@/components/painel/SugestaoInstalar'
import { SugestaoAvisos } from '@/components/painel/SugestaoAvisos'
import { sair } from '../../entrar/acoes'

type Props = { children: React.ReactNode; params: Promise<{ id: string }> }

function Aviso({ titulo, texto }: { titulo: string; texto: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-noite px-6 text-papel">
      <div className="max-w-md">
        <Image src="/brand/tyron-logo-branco-240.png" unoptimized alt="Tyron Engenharia" width={67} height={56} className="h-10 w-auto" />
        <h1 className="mt-10 text-[34px] font-extralight leading-tight tracking-[-0.02em]">{titulo}</h1>
        <div className="mt-4 leading-relaxed text-texto-escuro-3">{texto}</div>
        <Link href="/painel" className="mt-8 inline-block text-[12px] uppercase tracking-[0.18em] text-papel underline underline-offset-8">
          Voltar
        </Link>
      </div>
    </main>
  )
}

export default async function ObraLayout({ children, params }: Props) {
  const { id } = await params
  const r = await lerObra(id)

  if (!r.ok) {
    if (r.motivo === 'sem-login') redirect(`/painel/entrar?next=${encodeURIComponent(`/painel/obra/${id}`)}`)
    if (r.motivo === 'indisponivel') {
      return <Aviso titulo="O painel está em manutenção." texto="Tente de novo em alguns minutos." />
    }
    return (
      <Aviso
        titulo="Esta obra não está disponível para você."
        texto={
          <>
            O seu e-mail não tem acesso a esta obra, ou o painel dela ainda não foi aberto. Se acha que é um engano, fale
            com a gente pelo{' '}
            <a href={EMPRESA.whatsapp} className="text-papel underline underline-offset-4">
              WhatsApp
            </a>
            .
          </>
        }
      />
    )
  }

  const d = r.dados
  const base = `/painel/obra/${id}`
  const pendentes = d.decisoes.filter(x => x.status === 'pendente').length
  const [entrega, briefing, chamados] = await Promise.all([lerEntrega(id).then(Boolean), lerBriefing(id).then(Boolean), lerChamados(id)])
  // Chamados com resposta da equipe ainda não respondida pelo cliente
  const respondidos = chamados?.filter(c => c.status === 'respondido').length ?? 0

  return (
    <div className="min-h-dvh pb-[calc(62px+env(safe-area-inset-bottom))] md:pb-0 print:pb-0">
      {d.usuario.equipe && (
        <div className="bg-atencao-fundo text-atencao-texto print:hidden">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-[clamp(20px,4vw,48px)] py-2 font-mono text-[11px] uppercase tracking-[0.08em]">
            <span>
              Visualização da equipe · {d.painel?.ativo ? 'painel ligado para o cliente' : 'painel DESLIGADO: o cliente ainda não vê'}
            </span>
            <Link href={`/admin/obras/${id}?aba=obra-aberta`} className="underline underline-offset-4">
              Configurar no sistema
            </Link>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-noite/95 pt-[env(safe-area-inset-top)] text-papel backdrop-blur print:hidden">
        <div className="mx-auto max-w-[1200px] px-[clamp(20px,4vw,48px)]">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link href="/painel" className="flex min-w-0 items-center gap-4" aria-label="Suas obras">
              <Image src="/brand/tyron-logo-branco-240.png" unoptimized alt="" width={67} height={56} className="h-9 w-auto flex-none" />
              <span aria-hidden="true" className="h-6 w-px flex-none bg-linha-escura" />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium leading-tight">{d.obra.nome}</span>
                <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-texto-escuro-2">Obra Aberta</span>
              </span>
            </Link>
            <div className="flex flex-none items-center gap-1 sm:gap-5">
            {chamados && <ChamadosTopo base={base} respondidos={respondidos} />}
            <Link
              href={`${base}/conta`}
              aria-label="Sua conta: avisos e pessoas"
              className="flex min-h-11 min-w-11 items-center justify-center gap-2 text-[11px] uppercase tracking-[0.16em] text-texto-escuro-2 hover:text-papel sm:min-w-0"
            >
              <UserRound aria-hidden="true" className="size-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">Conta</span>
            </Link>
            <form action={sair}>
              <button
                aria-label="Sair do painel"
                className="flex min-h-11 min-w-11 items-center justify-center gap-2 text-[11px] uppercase tracking-[0.16em] text-texto-escuro-2 hover:text-papel sm:min-w-0"
              >
                <LogOut aria-hidden="true" className="size-4" strokeWidth={1.5} />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </form>
            </div>
          </div>
          <NavTopo base={base} pendentes={pendentes} respondidos={respondidos} entrega={entrega} briefing={briefing} chamados={!!chamados} />
        </div>
      </header>

      {children}

      <footer className="mx-auto max-w-[1200px] px-[clamp(20px,4vw,48px)] py-12 text-[12px] leading-relaxed text-cinza print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-concreto pt-6">
          <span>
            {EMPRESA.nome} · CNPJ {String(EMPRESA.cnpj)} · {EMPRESA.telefone}
          </span>
          {chamados ? (
            <Link href={`${base}/chamados`} className="underline decoration-grafite/30 underline-offset-4 hover:decoration-sinal">
              Falar com a equipe da obra
            </Link>
          ) : (
            <a href={EMPRESA.whatsapp} className="underline decoration-grafite/30 underline-offset-4 hover:decoration-sinal">
              Falar com a equipe da obra
            </a>
          )}
        </div>
      </footer>

      <SugestaoInstalar />
      {!d.usuario.equipe && <SugestaoAvisos chave={process.env.VAPID_PUBLIC_KEY?.trim() || null} />}
      <NavBase base={base} pendentes={pendentes} entrega={entrega} />
    </div>
  )
}
