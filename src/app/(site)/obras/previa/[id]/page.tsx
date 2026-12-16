import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { PaginaCase } from '@/components/site/PaginaCase'
import { COLUNAS_SITE, paraCase, type ObraSitePublica } from '@/lib/siteObras'
import { createSupabaseServer } from '@/lib/supabaseServer'

// Prévia de uma obra do site (6.01): a página como vai ficar, com o que está salvo
// no banco, publicada ou não. Campo vazio aparece como [pendente]. Só o admin vê:
// a RLS da 0069 não devolve a obra a mais ninguém. Fora do Google e do sitemap.
// Montada a cada visita (usa a sessão), ao contrário das páginas públicas.

export const metadata: Metadata = {
  title: 'Prévia da obra',
  robots: { index: false, follow: false },
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function PreviaObra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()

  const db = await createSupabaseServer()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/obras/previa/${id}`)}`)

  const { data } = await db.from('site_obras').select(COLUNAS_SITE).eq('id', id).maybeSingle()
  if (!data) notFound()
  const o = data as unknown as ObraSitePublica

  return (
    <>
      <PaginaCase c={paraCase(o)} />
      <div className="fixed inset-x-0 bottom-0 z-[60] bg-atencao-fundo text-atencao-texto">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-[clamp(20px,4vw,48px)] py-2.5 font-mono text-xs uppercase tracking-[0.08em]">
          <span>
            Prévia · {o.publicada ? 'obra publicada' : 'rascunho, fora do site'} · o site no ar só muda quando você
            publica
          </span>
          <Link href={`/admin/site/obras/${o.id}`} className="underline underline-offset-4">
            Voltar ao editor
          </Link>
        </div>
      </div>
    </>
  )
}
