import type { Metadata } from 'next'
import Link from 'next/link'
import { lerChamados, lerObra, type ChamadoPainel } from '@/lib/painel/dados'
import { dataHora } from '@/lib/painel/formato'
import { ROTULO_STATUS_CLIENTE, ROTULO_TIPO, type StatusChamado } from '@/lib/painel/chamados'
import { Cabecalho, Pagina, TituloSecao, Vazio } from '@/components/painel/ui'
import { NovoChamado, ResponderChamado } from '@/components/painel/FormChamado'
import { EMPRESA } from '@/content/empresa'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Chamados' }

type Props = { params: Promise<{ id: string }> }

const COR_STATUS: Record<StatusChamado, string> = {
  aberto: 'bg-atencao-fundo text-atencao-texto',
  respondido: 'bg-ok-fundo text-ok-texto',
  resolvido: 'bg-concreto/60 text-aco',
}

function Chamado({ c, obraId, podeEscrever }: { c: ChamadoPainel; obraId: string; podeEscrever: boolean }) {
  const resolvido = c.status === 'resolvido'
  return (
    <li id={`c${c.numero}`} className={cn('scroll-mt-32 bg-branco p-6 ring-1 ring-concreto/70 md:p-8', c.status === 'respondido' && 'border-l-2 border-sinal')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-cinza">
          Nº {c.numero} · {ROTULO_TIPO[c.tipo]} · aberto por {c.aberto_por_nome}
        </p>
        <span className={cn('px-2 py-1 font-mono text-[11px] uppercase tracking-[0.08em]', COR_STATUS[c.status])}>{ROTULO_STATUS_CLIENTE[c.status]}</span>
      </div>
      <h2 className="mt-3 text-[22px] font-light leading-tight tracking-[-0.01em]">{c.assunto}</h2>

      <ol className="mt-5 space-y-4">
        {c.mensagens.map(m => {
          const equipe = m.autor === 'equipe'
          return (
            <li key={m.id} className={cn('max-w-3xl', equipe ? 'border-l-2 border-sinal bg-papel py-3 pl-4 pr-3' : 'border-l border-concreto pl-4')}>
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-cinza">
                <span className={equipe ? 'text-grafite' : undefined}>{equipe ? 'Equipe Tyron' : m.autor_nome}</span> · {dataHora(m.criada_em)}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed text-grafite">{m.texto}</p>
            </li>
          )
        })}
      </ol>

      {resolvido && c.resolvido_em && <p className="mt-4 text-[13px] text-cinza">Resolvido em {dataHora(c.resolvido_em)}.</p>}
      {podeEscrever && <ResponderChamado obraId={obraId} chamadoId={c.id} resolvido={resolvido} />}
    </li>
  )
}

export default async function Chamados({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const { usuario } = r.dados
  const chamados = await lerChamados(id)
  const ativos = chamados?.filter(c => c.status !== 'resolvido') ?? []
  const resolvidos = chamados?.filter(c => c.status === 'resolvido') ?? []
  const podeEscrever = true // EXEMPLO-TEMPORARIO

  return (
    <Pagina>
      <Cabecalho rotulo="Chamados" titulo={<>Fale com a equipe. <span className="italic">Fica registrado.</span></>}>
        Dúvidas, pedidos e problemas da obra abertos aqui ficam guardados com nome, data e hora, junto com a resposta da
        equipe. Nada se perde numa conversa de celular.
      </Cabecalho>

      {chamados === null ? (
        <Vazio titulo="Os chamados ainda não estão disponíveis." texto="Enquanto isso, fale com a equipe pelo WhatsApp." />
      ) : (
        <>
          <section aria-labelledby="t-novo" className="bg-branco p-6 ring-1 ring-concreto/70 md:p-8">
            <TituloSecao><span id="t-novo">Abrir um chamado</span></TituloSecao>
            {podeEscrever ? (
              <NovoChamado obraId={id} />
            ) : (
              <p className="text-sm leading-relaxed text-cinza">
                Visualização da equipe: o cliente abre os chamados por aqui. A equipe responde pelo sistema, na{' '}
                <Link href={`/admin/obras/${id}?aba=chamados`} className="text-grafite underline underline-offset-4">
                  aba Chamados da obra
                </Link>
                .
              </p>
            )}
          </section>

          <section aria-labelledby="t-ativos" className="mt-14">
            <TituloSecao><span id="t-ativos">Em andamento · {ativos.length}</span></TituloSecao>
            {ativos.length ? (
              <ul className="space-y-5">
                {ativos.map(c => <Chamado key={c.id} c={c} obraId={id} podeEscrever={podeEscrever} />)}
              </ul>
            ) : (
              <Vazio titulo="Nenhum chamado em andamento." texto="Quando você abrir um, ele aparece aqui com a resposta da equipe." />
            )}
          </section>

          {resolvidos.length > 0 && (
            <section aria-labelledby="t-resolvidos" className="mt-14">
              <TituloSecao><span id="t-resolvidos">Resolvidos · {resolvidos.length}</span></TituloSecao>
              <ul className="space-y-5">
                {resolvidos.map(c => <Chamado key={c.id} c={c} obraId={id} podeEscrever={podeEscrever} />)}
              </ul>
            </section>
          )}

          <p className="mt-12 text-[13px] leading-relaxed text-cinza">
            Urgência na obra (risco a pessoas ou ao imóvel)? Ligue ou chame no{' '}
            <a href={EMPRESA.whatsapp} className="text-grafite underline underline-offset-4">
              WhatsApp
            </a>{' '}
            e depois registre aqui.
          </p>
        </>
      )}
      <div className="h-8" />
    </Pagina>
  )
}
