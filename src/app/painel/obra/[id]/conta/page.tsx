import type { Metadata } from 'next'
import { Bell, BellOff } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { lerObra, lerPessoas, ROTULO_PAPEL } from '@/lib/painel/dados'
import { iniciais } from '@/lib/painel/formato'
import { Cabecalho, Cartao, Pagina, TituloSecao } from '@/components/painel/ui'
import { GerenciarPessoas } from '@/components/painel/GerenciarPessoas'
import { AvisosCelular } from '@/components/painel/AvisosCelular'
import { alterarAvisos } from './acoes'

export const metadata: Metadata = { title: 'Sua conta' }

type Props = { params: Promise<{ id: string }> }

// Conta do cliente nesta obra: avisos por e-mail (5.02), no celular (5.06) e quem acompanha (5.04).
export default async function ContaPage({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null // o layout já mostra o motivo
  const d = r.dados

  const db = await createSupabaseServer()
  const [{ data: pref, error }, pessoas] = await Promise.all([db.rpc('painel_avisos_preferencia', { p_obra_id: id }), lerPessoas(id)])
  const preferencia = (error ? null : pref) as { email: string; avisos_email: boolean } | null
  const indisponivel = !!error
  const titular = d.usuario.papel === 'titular'
  const nomeTitular = d.pessoas.find(p => p.papel === 'titular')?.nome
  const chavePush = process.env.VAPID_PUBLIC_KEY?.trim() || null

  return (
    <Pagina className="pb-16">
      <Cabecalho rotulo="Sua conta" titulo={<>Do seu <span className="italic">jeito.</span></>}>
        Escolha como a obra avisa você{titular ? ' e quem mais acompanha com você' : ''}.
      </Cabecalho>

      <div className="space-y-14 md:space-y-20">
        <section aria-labelledby="t-avisos" className="max-w-3xl">
          <TituloSecao>
            <span id="t-avisos">Avisos</span>
          </TituloSecao>
          <Cartao>
            {d.usuario.equipe ? (
              <p className="leading-relaxed text-aco">
                Visualização da equipe: cada pessoa que acompanha a obra liga ou desliga os próprios avisos aqui. Na aba Obra Aberta do sistema você vê quem
                recebe.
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
                      <span className="break-all text-grafite">{preferencia.email}</span>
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
          {chavePush && (
            <Cartao className="mt-3">
              <AvisosCelular chave={chavePush} equipe={d.usuario.equipe} />
            </Cartao>
          )}
          <p className="mt-4 text-sm leading-relaxed text-cinza">
            Por e-mail, decisão nova chega na hora. Diário, medição aprovada e pagamento vêm num resumo, no máximo uma vez por dia, no fim da tarde. Mesmo com os avisos
            desligados, tudo continua no painel; os e-mails nunca trazem custo nem dados de outras pessoas.
          </p>
        </section>

        <section id="pessoas" aria-labelledby="t-pessoas" className="max-w-3xl scroll-mt-28">
          <TituloSecao>
            <span id="t-pessoas">Quem acompanha a obra</span>
          </TituloSecao>
          <Cartao>
            {pessoas && (titular || d.usuario.equipe) ? (
              <>
                {d.usuario.equipe && (
                  <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-atencao-texto">
                    Prévia da equipe: o titular convida e remove por aqui. Você gerencia na aba Obra Aberta.
                  </p>
                )}
                <GerenciarPessoas obraId={id} pessoas={pessoas} somenteLeitura={d.usuario.equipe} />
              </>
            ) : (
              <>
                <ul className="flex flex-wrap gap-3">
                  {d.pessoas.map((p, i) => (
                    <li key={i} className="flex items-center gap-3 bg-papel py-2 pl-2 pr-4 ring-1 ring-concreto/70">
                      <span aria-hidden="true" className="flex size-9 items-center justify-center bg-concreto font-mono text-[12px]">
                        {iniciais(p.nome)}
                      </span>
                      <span>
                        <span className="block text-sm">{p.nome}</span>
                        <span className="block text-[11px] uppercase tracking-[0.08em] text-cinza">{ROTULO_PAPEL[p.papel]}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-sm leading-relaxed text-aco">
                  {d.usuario.equipe
                    ? 'Prévia da equipe: depois da migration 0057, o titular convida e remove pessoas por aqui.'
                    : titular
                    ? 'Convidar e remover pessoas pelo painel ainda não está disponível nesta obra. Fale com a equipe.'
                    : `Para incluir ou tirar alguém, fale com ${nomeTitular ? nomeTitular.split(' ')[0] : 'o titular do contrato'}.`}
                </p>
              </>
            )}
          </Cartao>
        </section>
      </div>
    </Pagina>
  )
}
