import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { Button } from '@/components/brand/Button'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { EMPRESA } from '@/content/empresa'
import { OFERTA, ofertaAberta } from '@/content/oferta'
import { seo } from '@/lib/seo'

// 7.04. Trancada: 404 até existir uma oferta numa plataforma autorizada pela
// CVM, com texto aprovado pelo advogado (regras em src/content/oferta.ts).
// A página só aponta para a plataforma: a oferta, as condições e os riscos
// ficam lá. Sem formulário e sem número de retorno.

export async function generateMetadata(): Promise<Metadata> {
  await connection()
  if (!ofertaAberta(OFERTA, new Date())) return { robots: { index: false, follow: false } }
  return {
    ...seo({
      titulo: `${OFERTA.empreendimento}: oferta na ${OFERTA.plataforma.nome}`,
      descricao: `Oferta pública do empreendimento ${OFERTA.empreendimento}, feita pela plataforma ${OFERTA.plataforma.nome}, autorizada pela CVM. Condições e riscos na plataforma.`,
      caminho: '/investimento',
    }),
    robots: OFERTA.indexar ? undefined : { index: false, follow: false },
  }
}

export default async function Investimento() {
  // Lido a cada visita: no dia seguinte ao encerramento, a página some sozinha.
  await connection()
  const o = OFERTA
  if (!ofertaAberta(o, new Date())) notFound()

  const e = EMPRESA
  const fim = new Date(`${o.encerraEm}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
  const p = 'mt-4 leading-relaxed text-aco'

  return (
    <Section aria-labelledby="titulo-investimento" className="pt-12 md:pt-16">
      <div className="max-w-[44em]">
        <LinhaDeCota>Oferta pública · {o.plataforma.nome}</LinhaDeCota>
        <h1 id="titulo-investimento" className="titulo-h1 mt-6">{o.empreendimento}</h1>
        <p className="sobrelinha mt-4 text-aco">
          {o.local} · aberta até {fim}
        </p>

        {o.resumo.map(t => (
          <p key={t} className={p}>{t}</p>
        ))}

        <p className={p}>
          A oferta é feita <strong className="font-medium text-grafite">exclusivamente pela plataforma {o.plataforma.nome}</strong>,
          autorizada pela CVM. As condições, os documentos e os riscos estão lá. Quem capta é {o.emissora.nome}, CNPJ{' '}
          {o.emissora.cnpj}.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
          <Button href={o.plataforma.urlOferta} target="_blank" rel="noopener noreferrer">
            Ver a oferta na {o.plataforma.nome}
          </Button>
          <a href={o.plataforma.urlAutorizacao} target="_blank" rel="noopener noreferrer" className="text-aco underline underline-offset-4">
            Conferir a autorização da plataforma na CVM
          </a>
        </div>

        <aside aria-labelledby="titulo-avisos" className="mt-12 border-l-2 border-sinal bg-concreto/40 px-6 py-5">
          <h2 id="titulo-avisos" className="sobrelinha text-grafite">Avisos da plataforma</h2>
          {o.avisos.map(t => (
            <p key={t} className="mt-3 text-[15px] leading-relaxed text-aco">{t}</p>
          ))}
        </aside>

        <h2 className="titulo-h3 mt-12">Para sua segurança</h2>
        <p className={p}>
          A Tyron não recebe dinheiro de investimento por este site, por WhatsApp, por e-mail nem por transferência
          bancária. Todo aporte é feito dentro da plataforma {o.plataforma.nome}. Se alguém pedir de outro jeito em nome da
          Tyron, não pague e avise pelo {e.email}.
        </p>

        <h2 className="titulo-h3 mt-12">Quem constrói</h2>
        <p className={p}>
          {e.nome}, CNPJ {String(e.cnpj)}, com {e.engenheiro.nomeCurto} ({e.engenheiro.registro}) como responsável técnico.
          Veja as <Link href="/obras" className="text-grafite underline underline-offset-4">obras entregues</Link> e{' '}
          <Link href="/como-funciona" className="text-grafite underline underline-offset-4">como acompanhamos cada etapa</Link>.
        </p>
      </div>
    </Section>
  )
}
