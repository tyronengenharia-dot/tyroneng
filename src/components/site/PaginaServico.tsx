import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/brand/Button'
import { Container } from '@/components/brand/Container'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { CASES } from '@/content/cases'
import { EMPRESA } from '@/content/empresa'
import { CTA_ORCAMENTO } from '@/content/navegacao'
import { ARQUITETO_RESPONSAVEL, SERVICOS, type Servico } from '@/content/servicos'
import { CartaoCase } from './CartaoCase'
import { Valor } from './Pendente'
import { TextoQueAcende } from './TextoQueAcende'

// Modelo único das páginas de serviço (2.07): abertura · o que está incluído ·
// destaque do serviço · o que vale em toda obra · obras do tipo · outros
// serviços · CTA. O conteúdo fica em src/content/servicos.ts.

export function metadataServico(s: Servico): Metadata {
  return {
    title: s.meta.titulo,
    description: s.meta.descricao,
    alternates: { canonical: `/${s.slug}` },
  }
}

function hrefOrcamento(s: Servico) {
  return s.tipoFormulario ? `${CTA_ORCAMENTO.href}?tipo=${s.tipoFormulario}` : CTA_ORCAMENTO.href
}

export function PaginaServico({ s }: { s: Servico }) {
  const e = EMPRESA
  const cases = CASES.filter(c => s.tiposCase.includes(c.tipo))
  const outros = SERVICOS.filter(x => x.slug !== s.slug)

  // Quem vende arquitetura mostra o responsável com registro no CAU (brief 9);
  // nas páginas de obra, o projeto de arquitetura também é oferecido.
  const arquiteto = (
    <>
      Arquitetura: <Valor v={ARQUITETO_RESPONSAVEL} />
    </>
  )
  const garantias: { t: string; v: React.ReactNode; link?: { href: string; rotulo: string } }[] = [
    s.responsavel === 'arquiteto'
      ? { t: 'Quem assina o projeto', v: <Valor v={ARQUITETO_RESPONSAVEL} /> }
      : {
          t: 'Quem assina a obra',
          v: (
            <>
              {e.engenheiro.nomeCurto} · {e.engenheiro.registro}
              <span className="mt-3 block text-base text-aco">{arquiteto}</span>
            </>
          ),
        },
    s.responsavel === 'arquiteto'
      ? { t: 'Registro', v: 'RRT em todo projeto, e ART quando a Tyron executa a obra.' }
      : { t: 'Registro', v: 'ART em toda obra, e RRT quando há projeto de arquitetura.' },
    { t: 'Contrato', v: 'Preço fechado, item a item. Você paga por medição, pelo que foi executado.' },
    {
      t: 'Painel da obra',
      v: (
        <>
          Cronograma, financeiro, diário e documentos abertos para você, em obras contratadas a partir de{' '}
          <Valor v={e.painelDisponivelDesde} />.
        </>
      ),
      link: { href: '/como-funciona#painel', rotulo: 'Ver demonstração' },
    },
  ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: s.meta.titulo,
    description: s.meta.descricao,
    url: `${e.url}/${s.slug}`,
    areaServed: e.cidadesAtendidas.map(c => ({ '@type': 'City', name: c })),
    provider: { '@type': 'GeneralContractor', name: e.nome, url: e.url, telephone: e.telefoneE164 },
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* 1. Abertura */}
      <section aria-labelledby="titulo-servico" className="bg-papel pb-24 pt-24 md:pb-36 md:pt-36">
        <Container>
          <p className="aparecer sobrelinha text-aco">
            Serviços · {s.numero} · {s.nome}
          </p>
          <h1 id="titulo-servico" className="titulo-hero mt-8 max-w-[12em]">
            <span className="linha-hero">
              <span>{s.titulo[0]}</span>
            </span>{' '}
            <span className="linha-hero">
              <span>
                <em className="font-extralight italic">{s.titulo[1]}</em>
              </span>
            </span>
          </h1>
          <div className="aparecer mt-12 grid gap-10 border-t border-grafite/20 pt-10 md:mt-16 md:grid-cols-[1fr_auto] md:items-end">
            <p className="max-w-[36em] text-lg font-light leading-[1.7] text-aco">{s.abertura}</p>
            <div className="flex flex-wrap gap-4">
              <Button href={hrefOrcamento(s)}>Pedir orçamento</Button>
              <Button href="/como-funciona" variante="terciario">
                Como funciona
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. O que está incluído */}
      <Section tom="branco" aria-labelledby="titulo-incluido" className="py-28 md:py-40">
        <div className="grid gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
          <div data-revelar className="lg:sticky lg:top-32 lg:self-start">
            <LinhaDeCota>O que está incluído</LinhaDeCota>
            <h2 id="titulo-incluido" className="titulo-h2 mt-8">
              {s.incluido.titulo}
            </h2>
          </div>
          <ol className="border-t border-grafite/20">
            {s.incluido.itens.map((it, i) => (
              <li
                key={it.t}
                data-revelar
                className="grid grid-cols-[48px_1fr] gap-x-6 border-b border-grafite/20 py-8 md:grid-cols-[64px_1fr]"
              >
                <span className="sobrelinha pt-2 text-aco">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <p className="text-[clamp(22px,2.2vw,30px)] font-light tracking-[-0.02em]">{it.t}</p>
                  {it.d && <p className="mt-2 font-light leading-[1.7] text-aco">{it.d}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* 3. Destaque do serviço */}
      <section aria-labelledby="titulo-destaque" className="grao relative bg-noite py-32 text-papel md:py-48">
        <Container className="relative">
          <LinhaDeCota superficie="escuro">{s.destaque.rotulo}</LinhaDeCota>
          <h2 id="titulo-destaque" className="sr-only">
            {s.destaque.rotulo}
          </h2>
          <TextoQueAcende texto={s.destaque.frase} className="texto-manifesto mt-10 max-w-[19em]" />
          <p data-revelar className="mt-14 max-w-[36em] text-lg font-light leading-[1.8] text-texto-escuro-3">
            {s.destaque.texto}
          </p>
        </Container>
      </section>

      {/* 4. O que vale em toda obra */}
      <Section aria-labelledby="titulo-garantias" className="py-28 md:py-40">
        <div data-revelar>
          <LinhaDeCota>Em toda obra da Tyron</LinhaDeCota>
          <h2 id="titulo-garantias" className="titulo-h2 mt-8 max-w-[16em]">
            Responsável com nome, registro e <em className="font-extralight italic">contrato claro.</em>
          </h2>
        </div>
        <dl className="mt-16 grid border-t border-grafite/20 md:grid-cols-2">
          {garantias.map((g, i) => (
            <div
              key={g.t}
              data-revelar
              className={`border-b border-grafite/20 py-10 md:pr-12 ${i % 2 === 1 ? 'md:border-l md:pl-12' : ''}`}
            >
              <dt className="sobrelinha text-aco">{g.t}</dt>
              <dd className="mt-4 text-[clamp(20px,1.9vw,26px)] font-light leading-[1.45] tracking-[-0.01em]">
                {g.v}
                {g.link && (
                  <Link
                    href={g.link.href}
                    className="mt-5 block w-fit text-[13px] font-medium uppercase tracking-[0.16em] underline underline-offset-[6px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-grafite"
                  >
                    {g.link.rotulo} →
                  </Link>
                )}
              </dd>
            </div>
          ))}
        </dl>

        {s.jaTemArquiteto && (
          <p
            data-revelar
            className="mt-14 max-w-[40em] border-l-2 border-sinal pl-6 text-lg font-light leading-[1.7] text-aco"
          >
            <span className="font-medium text-grafite">Já tem arquiteto?</span> Executamos projetos de outros
            escritórios, e o seu arquiteto acompanha a obra no painel também.
          </p>
        )}
      </Section>

      {/* 5. Obras deste tipo (só reais) */}
      {cases.length > 0 && (
        <Section tom="branco" aria-labelledby="titulo-obras" className="py-28 md:py-40">
          <div data-revelar className="flex flex-wrap items-end justify-between gap-8">
            <div>
              <LinhaDeCota>Obra entregue</LinhaDeCota>
              <h2 id="titulo-obras" className="titulo-h2 mt-8">
                Obra boa mostra <em className="font-extralight italic">número.</em>
              </h2>
            </div>
            <Button href="/obras" variante="terciario">
              Ver todas as obras
            </Button>
          </div>
          <ul className="mt-16 grid gap-x-10 gap-y-24 md:grid-cols-2">
            {cases.map((c, i) => {
              const grande = i === 0 && cases.length % 2 === 1
              return (
                <li key={c.slug} data-revelar className={grande ? 'md:col-span-2' : undefined}>
                  <CartaoCase c={c} grande={grande} />
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      {/* 6. Outros serviços */}
      <Section aria-labelledby="titulo-outros" className="py-24 md:py-32">
        <h2 id="titulo-outros" className="sobrelinha text-aco">
          Outros serviços
        </h2>
        <ul className="mt-8 border-t border-grafite/20">
          {outros.map(o => (
            <li key={o.slug} className="border-b border-grafite/20">
              <Link
                href={`/${o.slug}`}
                className="group relative flex items-baseline gap-8 py-8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite"
              >
                <span className="sobrelinha w-10 flex-none text-aco">{o.numero}</span>
                <span className="text-[clamp(24px,2.6vw,38px)] font-extralight tracking-[-0.025em] transition-transform duration-500 group-hover:translate-x-3">
                  {o.nome}
                </span>
                <span aria-hidden="true" className="ml-auto text-xl">
                  →
                </span>
                <span
                  aria-hidden="true"
                  className="absolute bottom-[-1px] left-0 h-px w-0 bg-sinal transition-[width] duration-700 group-hover:w-full"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      {/* 7. CTA */}
      <section aria-labelledby="titulo-cta" className="grao relative bg-noite py-32 text-papel md:py-44">
        <Container className="relative">
          <div data-revelar>
            <p className="sobrelinha text-texto-escuro-2">Orçamento</p>
            <h2 id="titulo-cta" className="titulo-hero mt-8">
              Conte <em className="font-extralight italic">sua obra.</em>
            </h2>
            <div className="mt-14 grid gap-12 border-t border-papel/20 pt-10 md:grid-cols-[1fr_auto] md:items-end">
              <p className="max-w-[30em] text-lg font-light leading-[1.7] text-texto-escuro-3">
                Leva um minuto. Em até <Valor v={e.primeiroRetorno} /> você recebe o primeiro retorno.
              </p>
              <div className="flex flex-wrap gap-4">
                <Button href={hrefOrcamento(s)} superficie="escuro">
                  Receber proposta
                </Button>
                <Button href={e.whatsapp} variante="secundario" superficie="escuro">
                  WhatsApp
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  )
}
