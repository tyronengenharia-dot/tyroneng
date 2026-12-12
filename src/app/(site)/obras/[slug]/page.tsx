import type { Metadata } from 'next'
import { seo } from '@/lib/seo'
import { Fragment } from 'react'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { Button } from '@/components/brand/Button'
import { Container } from '@/components/brand/Container'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { FotoFundo } from '@/components/site/FotoFundo'
import { Valor } from '@/components/site/Pendente'
import { CASES, casePorSlug, type Case } from '@/content/cases'
import { EMPRESA } from '@/content/empresa'
import type { Foto } from '@/content/fotos'
import { CTA_ORCAMENTO } from '@/content/navegacao'
import { ehPendente } from '@/content/pendente'

// Template de case (brief 6.5): capa · ficha técnica · desafio · solução ·
// galeria antes/durante/depois · números · depoimento · CTA.
// Valores em R$ nunca; desvio em % só com autorização (decisão de 11/12/2026).

export const dynamicParams = false

export function generateStaticParams() {
  return CASES.map(c => ({ slug: c.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = casePorSlug((await params).slug)
  if (!c) return {}
  const resumo = ehPendente(c.resumo) ? `${c.categoria} em ${c.cidade}` : c.resumo
  return seo({
    titulo: `${c.nome}: ${resumo}`,
    descricao: `${c.nome}, ${c.categoria.toLowerCase()} em ${c.cidade}. Ficha técnica, prazo previsto e realizado, e fotos da obra da Tyron.`,
    caminho: `/obras/${c.slug}`,
  })
}

function Galeria({ titulo, fotos }: { titulo: string; fotos: Foto[] }) {
  if (fotos.length === 0) return null
  return (
    <div>
      <h3 className="sobrelinha text-aco">{titulo}</h3>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fotos.map(f => (
          <li key={f.src} className="relative aspect-[4/5] overflow-hidden bg-concreto">
            <Image
              src={f.src}
              alt={f.alt}
              fill
              sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

function Ficha({ c }: { c: Case }) {
  const e = EMPRESA
  // `key` em cada valor: o lint pede chave em JSX dentro de array literal
  const linhas: [string, React.ReactNode][] = [
    ['Cliente', c.nome],
    ['Tipo', `${c.tipo} · ${c.categoria}`],
    [
      'Local',
      <Fragment key="l">
        <Valor v={c.bairro} />, {c.cidade}
      </Fragment>,
    ],
    [
      'Área',
      <Fragment key="a">
        <Valor v={c.areaM2} /> m²
      </Fragment>,
    ],
    ['Escopo da Tyron', <Valor key="e" v={c.escopo} />],
    ...(c.projetoArquitetura ? [['Projeto de arquitetura', c.projetoArquitetura] as [string, React.ReactNode]] : []),
    [
      'Prazo',
      <Fragment key="p">
        previsto <Valor v={c.prazoPrevisto} /> · realizado <Valor v={c.prazoRealizado} />
      </Fragment>,
    ],
    [
      'Aditivos',
      <Fragment key="ad">
        <Valor v={c.aditivosPct} /> do contratado
      </Fragment>,
    ],
    ['Responsável técnico', `${e.engenheiro.nomeCurto} · ${e.engenheiro.registro}`],
    ['Ano', c.ano],
  ]
  return (
    <dl className="grid border-t border-grafite/20 sm:grid-cols-2 lg:grid-cols-3">
      {linhas.map(([t, v]) => (
        <div key={t} className="border-b border-grafite/20 py-6 sm:pr-8">
          <dt className="sobrelinha text-[10px] text-aco">{t}</dt>
          <dd className="mt-2 text-lg font-light">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export default async function PaginaCase({ params }: { params: Promise<{ slug: string }> }) {
  const c = casePorSlug((await params).slug)
  if (!c) notFound()
  const e = EMPRESA

  return (
    <>
      {/* 1. Capa */}
      <section
        aria-labelledby="titulo-case"
        className="grao relative -mt-[85px] h-[92svh] min-h-[600px] overflow-hidden bg-noite text-papel"
      >
        <div className="zoom-lento absolute inset-0">
          <FotoFundo foto={c.foto} prioridade veu="nenhum" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(13,14,16,0.6)_0%,rgba(13,14,16,0.15)_30%,rgba(13,14,16,0.55)_60%,rgba(13,14,16,0.9)_100%)]"
        />
        <Container className="relative flex h-full flex-col justify-end pb-28 md:pb-16">
          <p className="aparecer sobrelinha text-texto-escuro-3">
            {c.categoria} · {c.cidade} · {c.ano}
          </p>
          <h1 id="titulo-case" className="titulo-hero mt-6">
            <span className="linha-hero">
              <span>{c.nome}</span>
            </span>
          </h1>
          <p className="aparecer mt-8 max-w-[34em] text-xl font-light leading-[1.6] text-texto-escuro-3">
            <Valor v={c.resumo} />
          </p>
          {ehPendente(c.autorizacao) && (
            <p className="aparecer mt-6">
              <Valor v={c.autorizacao} />
            </p>
          )}
        </Container>
      </section>

      {/* 2. Ficha técnica */}
      <Section aria-labelledby="titulo-ficha" className="py-24 md:py-32">
        <div data-revelar>
          <LinhaDeCota>Ficha técnica</LinhaDeCota>
          <h2 id="titulo-ficha" className="sr-only">
            Ficha técnica
          </h2>
          <div className="mt-12">
            <Ficha c={c} />
          </div>
        </div>
      </Section>

      {/* 3 e 4. Desafio e solução */}
      <Section tom="branco" aria-label="O desafio e a solução" className="py-28 md:py-40">
        <div className="grid gap-20 lg:grid-cols-2 lg:gap-24">
          {[
            { n: '01', t: 'O desafio', v: c.desafio },
            { n: '02', t: 'A solução', v: c.solucao },
          ].map(b => (
            <div key={b.n} data-revelar>
              <span className="block text-[clamp(56px,6vw,96px)] font-extralight leading-none tracking-[-0.04em] text-grafite/50">
                {b.n}
              </span>
              <h2 className="titulo-h2 mt-8">{b.t}</h2>
              <p className="mt-6 max-w-[32em] text-lg font-light leading-[1.8] text-aco">
                <Valor v={b.v} />
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* 5. Galeria */}
      <Section aria-labelledby="titulo-galeria" className="py-28 md:py-40">
        <div data-revelar>
          <LinhaDeCota>Galeria</LinhaDeCota>
          <h2 id="titulo-galeria" className="titulo-h2 mt-8">
            Antes, durante <em className="font-extralight italic">e depois.</em>
          </h2>
        </div>
        <div className="mt-16 space-y-16">
          {ehPendente(c.galeria) ? (
            <div className="border border-dashed border-cinza p-10 text-center">
              <Valor v={c.galeria} />
            </div>
          ) : (
            <>
              <Galeria titulo="Antes" fotos={c.galeria.antes} />
              <Galeria titulo="Durante" fotos={c.galeria.durante} />
              <Galeria titulo="Depois" fotos={c.galeria.depois} />
            </>
          )}
          {c.creditoFotos && <p className="sobrelinha text-[10px] text-aco">Fotos: {c.creditoFotos}</p>}
        </div>
      </Section>

      {/* 6. Números */}
      <section aria-labelledby="titulo-numeros" className="grao relative bg-noite py-28 text-papel md:py-40">
        <Container className="relative">
          <div data-revelar>
            <LinhaDeCota superficie="escuro">Em números</LinhaDeCota>
            <h2 id="titulo-numeros" className="sr-only">
              Em números
            </h2>
            <dl className="mt-14 grid grid-cols-2 border-t border-papel/15 lg:grid-cols-4">
              {[
                { v: c.prazoPrevisto, r: 'prazo previsto' },
                { v: c.prazoRealizado, r: 'prazo realizado' },
                { v: c.aditivosPct, r: 'aditivos sobre o contratado' },
                { v: c.areaM2, r: 'm² de obra' },
              ].map(d => (
                <div
                  key={d.r}
                  className="flex min-w-0 flex-col-reverse justify-end border-b border-papel/15 py-8 pr-6 lg:border-b-0 lg:border-r lg:last:border-r-0 [&:not(:first-child)]:lg:pl-8"
                >
                  <dt className="sobrelinha mt-4 text-[10px] text-texto-escuro-2">{d.r}</dt>
                  <dd className="text-[clamp(36px,3.8vw,60px)] font-extralight leading-[1.05] tracking-[-0.03em] [overflow-wrap:anywhere]">
                    <Valor v={d.v} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      {/* 7. Depoimento (só real e autorizado) */}
      {c.depoimento && (
        <Section aria-label="Depoimento" className="py-28 md:py-40">
          <figure data-revelar className="max-w-[44em]">
            <blockquote className="text-[clamp(26px,3vw,44px)] font-extralight leading-[1.35] tracking-[-0.02em]">
              “{c.depoimento.texto}”
            </blockquote>
            <figcaption className="sobrelinha mt-8 text-aco">
              {c.depoimento.autor} · {c.depoimento.local}
            </figcaption>
          </figure>
        </Section>
      )}

      {/* 8. CTA */}
      <Section tom="branco" aria-labelledby="titulo-cta" className="py-32 md:py-44">
        <div data-revelar>
          <p className="sobrelinha text-aco">Orçamento</p>
          <h2 id="titulo-cta" className="titulo-hero mt-8">
            Conte <em className="font-extralight italic">sua obra.</em>
          </h2>
          <div className="mt-14 grid gap-12 border-t border-grafite/20 pt-10 md:grid-cols-[1fr_auto] md:items-end">
            <p className="max-w-[30em] text-lg font-light leading-[1.7] text-aco">
              Leva um minuto. Em até <Valor v={e.primeiroRetorno} /> você recebe o primeiro retorno.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button href={CTA_ORCAMENTO.href}>Receber proposta</Button>
              <Button href="/obras" variante="secundario">
                Ver outras obras
              </Button>
            </div>
          </div>
        </div>
      </Section>
    </>
  )
}
