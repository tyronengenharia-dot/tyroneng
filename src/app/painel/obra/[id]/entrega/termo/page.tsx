import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { lerEntrega, lerObra } from '@/lib/painel/dados'
import { dataCurta, dataHora, dataLonga } from '@/lib/painel/formato'
import { duracao } from '@/lib/painel/entrega'
import { Pagina, Vazio } from '@/components/painel/ui'
import { Imprimir } from '@/components/painel/Imprimir'
import { EMPRESA } from '@/content/empresa'

export const metadata: Metadata = { title: 'Termo de entrega' }

type Props = { params: Promise<{ id: string }> }

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-concreto py-3 sm:grid-cols-[180px_1fr] sm:gap-6">
      <dt className="sobrelinha text-aco">{rotulo}</dt>
      <dd className="m-0 leading-relaxed">{children}</dd>
    </div>
  )
}

// Termo de entrega e recebimento gerado com os dados da obra. Imprime em A4
// (o cabeçalho e a navegação do painel somem na impressão).
export default async function TermoPage({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const d = r.dados
  const e = await lerEntrega(id)
  const voltar = `/painel/obra/${id}/entrega`

  if (!e || e.status !== 'entregue' || !e.entregue_em) {
    return (
      <Pagina className="py-16">
        <Vazio titulo="O termo fica pronto na entrega." texto="Depois da vistoria final e das correções, a equipe registra a entrega e o termo aparece aqui." />
      </Pagina>
    )
  }

  // Ressalvas: as gravadas no recebimento; antes dele, as pendências ainda abertas
  const ressalvas = e.recebido ? e.recebido.ressalvas : e.pendencias.filter(p => !p.resolvida_em)
  const end = EMPRESA.endereco
  const rt = d.responsavel
  const garantias = e.sistemas.flatMap(s => s.garantias.map(g => ({ sistema: s.nome, ...g })))

  return (
    <Pagina className="pb-16 print:px-0 print:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-4 py-8 print:hidden">
        <Link href={voltar} className="inline-flex min-h-11 items-center gap-2 text-[12px] uppercase tracking-[0.16em] text-aco hover:text-grafite">
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.5} /> Voltar à entrega
        </Link>
        <Imprimir />
      </div>

      <article className="mx-auto max-w-[820px] bg-branco p-[clamp(24px,5vw,64px)] text-grafite ring-1 ring-concreto/70 print:max-w-none print:p-0 print:ring-0">
        <header className="flex items-start justify-between gap-6 border-b-2 border-grafite pb-6">
          <div>
            <p className="sobrelinha text-aco">Obra Aberta · {EMPRESA.nome}</p>
            <h1 className="mt-3 text-[clamp(24px,3vw,34px)] font-light leading-tight tracking-[-0.01em]">Termo de entrega e recebimento de obra</h1>
          </div>
          <Image src="/brand/tyron-logo-preto-240.png" unoptimized alt="Tyron Engenharia" width={67} height={56} className="h-12 w-auto flex-none" />
        </header>

        <dl className="mt-6">
          <Linha rotulo="Contratada">
            {EMPRESA.nome} · CNPJ {String(EMPRESA.cnpj)}
            <br />
            <span className="text-aco">
              {end.logradouro}, {end.numero} · {end.bairro} · {end.cidade}/{end.uf}
            </span>
          </Linha>
          {rt?.nome && (
            <Linha rotulo="Responsável técnico">
              {rt.nome}
              {rt.titulo ? ` · ${rt.titulo}` : ''}
              {rt.crea ? ` · CREA ${rt.crea}` : ''}
            </Linha>
          )}
          <Linha rotulo="Contratante">{d.obra.cliente ?? '—'}</Linha>
          <Linha rotulo="Obra">
            {d.obra.nome}
            {d.obra.local ? <span className="text-aco"> · {d.obra.local}</span> : null}
          </Linha>
          {d.obra.contrato_numero && (
            <Linha rotulo="Contrato">
              nº {d.obra.contrato_numero}
              {d.obra.contrato_assinatura ? `, assinado em ${dataLonga(d.obra.contrato_assinatura)}` : ''}
            </Linha>
          )}
          {e.vistoria_em && <Linha rotulo="Vistoria final">{dataLonga(e.vistoria_em)}</Linha>}
          <Linha rotulo="Entrega">{dataLonga(e.entregue_em)}</Linha>
        </dl>

        <div className="mt-8 space-y-4 text-[15px] leading-relaxed">
          <p>
            Pelo presente termo, a <strong className="font-medium">{EMPRESA.nome}</strong> entrega a obra acima identificada, executada conforme o contrato e
            seus aditivos, e o(a) contratante declara recebê-la após a vistoria final realizada em conjunto com a equipe técnica.
          </p>
          <p>
            {ressalvas.length
              ? 'O recebimento se dá com as ressalvas listadas abaixo, que a contratada se compromete a corrigir nos prazos indicados, sem custo para o(a) contratante.'
              : 'O recebimento se dá sem ressalvas: todas as pendências apontadas na vistoria final foram corrigidas.'}
          </p>
          <p>
            Os prazos de garantia contam a partir da data de entrega. Os cuidados de uso e as manutenções necessárias para preservá-la estão no manual de
            uso, manutenção e garantias, disponível no painel Obra Aberta. A garantia de solidez e segurança da construção segue o art. 618 do Código Civil
            (5 anos).
          </p>
        </div>

        {ressalvas.length > 0 && (
          <section className="mt-8">
            <h2 className="sobrelinha text-aco">Ressalvas</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed">
              {ressalvas.map((p, i) => (
                <li key={i}>
                  {p.ambiente && <span className="text-aco">{p.ambiente} · </span>}
                  {p.descricao}
                  {p.prazo && <span className="font-mono text-[13px] text-aco"> · corrigir até {dataCurta(p.prazo)}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {e.manual_publicado && garantias.length > 0 && (
          <section className="mt-8 break-inside-avoid">
            <h2 className="sobrelinha text-aco">Prazos de garantia</h2>
            <table className="mt-3 w-full border-collapse text-[14px]">
              <tbody>
                {garantias.map((g, i) => (
                  <tr key={i} className="border-t border-concreto">
                    <td className="py-2 pr-4 text-aco">{g.sistema}</td>
                    <td className="py-2 pr-4">{g.item}</td>
                    <td className="py-2 text-right font-mono text-[13px] whitespace-nowrap">{duracao(g.meses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section className="mt-10 break-inside-avoid">
          {e.recebido ? (
            <div className="border-l-2 border-ok-escuro bg-ok-fundo/40 px-5 py-4 text-[15px] leading-relaxed">
              <p className="sobrelinha text-ok-texto">Recebimento confirmado eletronicamente</p>
              <p className="mt-2">
                Por <strong className="font-medium">{e.recebido.nome}</strong>, no painel Obra Aberta, em {dataHora(e.recebido.em)} (horário de Brasília), com
                acesso confirmado por código ou link enviado ao e-mail cadastrado para acompanhar a obra.
              </p>
              {e.recebido.comentario && <p className="mt-2 text-aco">Comentário: “{e.recebido.comentario}”</p>}
            </div>
          ) : (
            <div className="grid gap-12 pt-10 sm:grid-cols-2">
              <div className="border-t border-grafite pt-2 text-sm">
                {EMPRESA.nome}
                {rt?.nome && <span className="block text-aco">{rt.nome}</span>}
              </div>
              <div className="border-t border-grafite pt-2 text-sm">
                Contratante
                {d.obra.cliente && <span className="block text-aco">{d.obra.cliente}</span>}
              </div>
            </div>
          )}
        </section>

        <footer className="mt-10 border-t border-concreto pt-4 font-mono text-[11px] text-cinza">
          {EMPRESA.nome} · {EMPRESA.telefone} · {EMPRESA.email} · documento gerado pelo painel Obra Aberta
        </footer>
      </article>
    </Pagina>
  )
}
