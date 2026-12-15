import type { Metadata } from 'next'
import { Bell, BellOff } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { lerObra, ROTULO_PAPEL } from '@/lib/painel/dados'
import { Cabecalho, Cartao, Pagina } from '@/components/painel/ui'
import { alterarAvisos } from './acoes'

export const metadata: Metadata = { title: 'Avisos' }

type Props = { params: Promise<{ id: string }> }

export default async function ContaPage({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null // o layout já mostra o motivo
  const d = r.dados

  const db = await createSupabaseServer()
  const { data: pref, error } = await db.rpc('painel_avisos_preferencia', { p_obra_id: id })
  const preferencia = (error ? null : pref) as { email: string; avisos_email: boolean } | null
  const indisponivel = !!error

  return (
    <Pagina className="pb-16">
      <Cabecalho rotulo="Avisos" titulo={<>A obra avisa <span className="italic">você.</span></>}>
        Quando surgir uma decisão para você, ela chega por e-mail na hora. Diário novo, medição aprovada e pagamento
        registrado vêm num resumo, no máximo uma vez por dia, no fim da tarde.
      </Cabecalho>

      <Cartao className="max-w-2xl">
        {d.usuario.equipe ? (
          <p className="leading-relaxed text-aco">
            Visualização da equipe: cada pessoa que acompanha a obra liga ou desliga os próprios avisos aqui. Na aba
            Obra Aberta do sistema você vê quem recebe.
          </p>
        ) : indisponivel || !preferencia ? (
          <p className="leading-relaxed text-aco">Os avisos por e-mail ainda não estão disponíveis nesta obra.</p>
        ) : (
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="mt-0.5 grid size-10 flex-none place-items-center bg-papel ring-1 ring-concreto">
                {preferencia.avisos_email ? (
                  <Bell aria-hidden="true" className="size-5" strokeWidth={1.5} />
                ) : (
                  <BellOff aria-hidden="true" className="size-5 text-cinza" strokeWidth={1.5} />
                )}
              </span>
              <div>
                <p className="text-[17px]">{preferencia.avisos_email ? 'Avisos ligados' : 'Avisos desligados'}</p>
                <p className="mt-1 text-sm leading-relaxed text-aco">
                  {preferencia.avisos_email ? 'Enviados para ' : 'Nada é enviado para '}
                  <span className="text-grafite">{preferencia.email}</span>
                  {d.usuario.papel ? <> · {ROTULO_PAPEL[d.usuario.papel]}</> : null}
                </p>
              </div>
            </div>
            <form action={alterarAvisos}>
              <input type="hidden" name="obra" value={id} />
              <input type="hidden" name="receber" value={preferencia.avisos_email ? 'nao' : 'sim'} />
              <button className="min-h-11 w-full border border-grafite px-5 text-[12px] uppercase tracking-[0.16em] hover:bg-grafite hover:text-papel sm:w-auto">
                {preferencia.avisos_email ? 'Desligar avisos' : 'Ligar avisos'}
              </button>
            </form>
          </div>
        )}
      </Cartao>

      <p className="mt-6 max-w-2xl text-sm leading-relaxed text-cinza">
        Mesmo com os avisos desligados, tudo continua no painel. Os e-mails nunca trazem custo nem dados de outras pessoas.
      </p>
    </Pagina>
  )
}
