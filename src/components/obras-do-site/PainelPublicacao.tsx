'use client'

import { useState } from 'react'
import { Rocket } from 'lucide-react'
import { toast } from 'sonner'
import { publicarSite } from '@/app/admin/site/obras/acoes'
import { Btn, Modal } from '@/components/ui'
import { cn } from '@/lib/utils'
import { haAlteracaoNaoPublicada, type EstadoSite } from '@/services/siteObrasService'
import { quando, useAgora } from './comum'

// Publicação do site (6.01): mostra se há mudança que ainda não está no ar e pede
// um build novo à Cloudflare. O site leva uns 5 minutos para atualizar.

const MINUTOS_DO_BUILD = 10

export function PainelPublicacao({
  estado,
  gatilho,
  publicadas,
  onPublicado,
}: {
  estado: EstadoSite | null
  /** null = ainda verificando */
  gatilho: boolean | null
  /** Nomes das obras publicadas, na ordem (para a confirmação). null = não carregado. */
  publicadas: string[] | null
  onPublicado: () => void
}) {
  const [confirmar, setConfirmar] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const pendente = haAlteracaoNaoPublicada(estado)
  const pedida = estado?.publicacao_pedida_em ?? null
  const agora = useAgora()
  const recente = pedida && agora ? agora - new Date(pedida).getTime() < MINUTOS_DO_BUILD * 60_000 : false

  async function publicar() {
    setEnviando(true)
    const r = await publicarSite()
    setEnviando(false)
    setConfirmar(false)
    if (!r.ok) {
      toast.error(r.erro)
      return
    }
    toast.success('Publicação pedida. O site atualiza em uns 5 minutos.')
    onPublicado()
  }

  return (
    <section
      className={cn(
        'rounded-2xl border p-5',
        pendente ? 'border-amber-400/25 bg-amber-400/[0.05]' : 'border-white/[0.08] bg-[#111]',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-white">
            <span
              aria-hidden="true"
              className={cn('inline-block size-2 rounded-full', pendente ? 'bg-amber-300' : 'bg-green-400')}
            />
            {pendente ? 'Há alterações que ainda não estão no site' : 'O site está em dia com as obras publicadas'}
          </p>
          <p className="mt-1 text-xs text-white/45">
            {pedida ? `Última publicação pedida em ${quando(pedida)}.` : 'Nenhuma publicação pedida por aqui ainda.'}
            {recente && ' O site leva uns 5 minutos para atualizar.'}
            {pendente && ' Rascunhos nunca aparecem no site.'}
          </p>
        </div>
        <Btn
          variant={pendente ? 'primary' : 'ghost'}
          size="md"
          onClick={() => setConfirmar(true)}
          disabled={!gatilho || enviando}
          title={gatilho === false ? 'Falta configurar o gatilho de publicação' : undefined}
        >
          <Rocket size={15} /> {pendente ? 'Publicar no site' : 'Publicar de novo'}
        </Btn>
      </div>

      {gatilho === false && (
        <p className="mt-4 rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-xs leading-relaxed text-amber-200/80">
          Para este botão funcionar, crie o gatilho de publicação no painel da Cloudflare e salve o endereço como{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5">CLOUDFLARE_DEPLOY_HOOK_URL</code> (passo 9 de{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5">docs/cloudflare/publicacao.md</code>). Até lá, o site
          atualiza as obras a cada envio de código ao GitHub.
        </p>
      )}

      {confirmar && (
        <Modal
          title="Publicar o site agora?"
          subtitle="A Cloudflare monta o site de novo com o que está publicado aqui"
          onClose={() => !enviando && setConfirmar(false)}
          footer={
            <>
              <Btn onClick={() => setConfirmar(false)} disabled={enviando}>
                Cancelar
              </Btn>
              <Btn variant="primary" size="md" onClick={publicar} disabled={enviando}>
                {enviando ? 'Pedindo...' : 'Publicar'}
              </Btn>
            </>
          }
        >
          {publicadas && (
            <div className="text-sm text-white/70">
              {publicadas.length === 0 ? (
                <p>Nenhuma obra está publicada: a página de obras vai ficar vazia.</p>
              ) : (
                <>
                  <p>
                    {publicadas.length === 1 ? 'Vai ao ar 1 obra:' : `Vão ao ar ${publicadas.length} obras, nesta ordem:`}
                  </p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-white/85">
                    {publicadas.map((n, i) => (
                      <li key={`${i}-${n}`}>
                        {n}
                        {i === 0 && <span className="text-white/40"> · destaque da home</span>}
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          )}
          <p className="text-xs leading-relaxed text-white/40">
            Leva uns 5 minutos. Até lá, o site continua como está. Rascunhos não aparecem.
          </p>
        </Modal>
      )}
    </section>
  )
}
