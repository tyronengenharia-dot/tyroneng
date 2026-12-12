import type { Metadata } from 'next'
import { seo } from '@/lib/seo'
import { Button } from '@/components/brand/Button'
import { Container } from '@/components/brand/Container'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { DemoPainel } from '@/components/site/DemoPainel'
import { Valor } from '@/components/site/Pendente'
import { TextoQueAcende } from '@/components/site/TextoQueAcende'
import { EMPRESA } from '@/content/empresa'
import { CTA_ORCAMENTO } from '@/content/navegacao'
import { ESCRITORIOS_PARCEIROS, porExtenso } from '@/content/parceiros'
import { ehPendente } from '@/content/pendente'

// Brief 6.4: método detalhado (o que o cliente recebe em cada etapa) +
// demonstração do painel (#painel) + FAQ. Linguagem visual da 2ª revisão.
// Modelo de contrato: preço fechado item a item, pago por medição (decisão de 11/12/2026).

export const metadata: Metadata = seo({
  titulo: 'Como funciona',
  descricao:
    'O método da Tyron em quatro etapas, do primeiro traço à entrega das chaves, e o painel em que você acompanha cronograma, financeiro, diário e documentos da sua obra.',
  caminho: '/como-funciona',
})

const ETAPAS = [
  {
    n: '01',
    titulo: 'Visita e briefing.',
    texto:
      'Vamos ao local, medimos, levantamos o que existe e conversamos sobre o que você quer: escopo, prazo e investimento.',
    recebe: ['Medição e levantamento do local', 'Escopo, prazo e investimento alinhados com você'],
  },
  {
    n: '02',
    titulo: 'Projeto e orçamento por etapa.',
    texto:
      'O projeto de arquitetura, de um escritório parceiro ou do seu arquiteto, é compatibilizado com estrutura e instalações. O orçamento sai detalhado por etapa, com preço fechado item a item.',
    recebe: [
      'Compatibilização de projetos',
      'Orçamento por etapa: material, mão de obra e prazo',
      'Em reforma de condomínio: plano de reforma (NBR 16280)',
    ],
  },
  {
    n: '03',
    titulo: 'Obra com painel aberto.',
    texto:
      'Com a ART registrada, a obra começa e o painel abre para você. Cada avanço, medição e foto fica visível, e nenhuma alteração entra sem a sua aprovação.',
    recebe: [
      'ART registrada no CREA',
      'Engenheiro responsável com nome e CREA',
      'Cronograma, financeiro e diário com fotos no painel',
      'Alterações com impacto em custo e prazo, para você aprovar',
    ],
  },
  {
    n: '04',
    titulo: 'Entrega documentada.',
    texto:
      'A obra termina com vistoria feita junto com você e tudo documentado para o dia a dia da casa ou do negócio.',
    recebe: ['Vistoria final com você', 'Termo de entrega', 'Garantias', 'Manual de uso e manutenção'],
  },
]

function perguntas(e: typeof EMPRESA) {
  return [
    {
      p: 'O que eu vejo no painel?',
      r: 'O cronograma com previsto e realizado, o avanço físico, o financeiro do seu contrato (contratado, pago e aditivos), o diário de obra com fotos, os documentos e as alterações que esperam a sua aprovação.',
    },
    {
      p: 'Preciso instalar aplicativo?',
      r: 'Não. O painel abre no navegador do celular ou do computador. O acesso é por um link enviado para o seu e-mail, sem senha para decorar.',
    },
    {
      p: 'Quem mais pode ver a obra?',
      r: 'Você decide. Pode dar acesso ao cônjuge, ao seu arquiteto ou a quem mais você autorizar.',
    },
    {
      p: 'E se eu quiser mudar algo durante a obra?',
      r: 'A mudança vira uma alteração (aditivo) com o impacto em custo e prazo descrito. Ela só entra na obra depois que você aprova no painel, e fica registrado quem decidiu e quando.',
    },
    {
      p: 'Como funcionam os pagamentos?',
      r: 'O preço é fechado item a item no orçamento. Você paga por medição: o que foi executado no período é medido e cobrado. No painel você acompanha o valor contratado, o que já foi pago e os aditivos aprovados.',
    },
    {
      p: 'Vocês fazem o projeto de arquitetura?',
      r: `Não. A Tyron executa a obra. O projeto vem do seu arquiteto ou de um escritório parceiro, como ${porExtenso(ESCRITORIOS_PARCEIROS)}, e o arquiteto pode acompanhar a obra pelo painel também.`,
    },
    // só aparece com a data definida (dado pendente não vai para o texto da resposta)
    ...(ehPendente(e.painelDisponivelDesde)
      ? []
      : [
          {
            p: 'A partir de quando o painel está disponível?',
            r: `Para obras contratadas a partir de ${e.painelDisponivelDesde}.`,
          },
        ]),
    {
      p: 'Onde vocês atendem?',
      r: `${e.atendimento}. O escritório fica na ${e.endereco.bairro}.`,
    },
  ]
}

export default function ComoFunciona() {
  const e = EMPRESA
  const faq = perguntas(e)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.p, acceptedAnswer: { '@type': 'Answer', text: f.r } })),
  }

  return (
    <>
      {/* ── Abertura ─────────────────────────────────────────── */}
      <section aria-labelledby="titulo-pagina" className="bg-papel pb-20 pt-24 md:pb-28 md:pt-36">
        <Container>
          <p className="aparecer sobrelinha text-aco">Como funciona</p>
          <h1 id="titulo-pagina" className="titulo-hero mt-8 max-w-[11em]">
            <span className="linha-hero">
              <span>Do primeiro traço</span>
            </span>{' '}
            <span className="linha-hero">
              <span>
                às <em className="font-extralight italic">chaves.</em>
              </span>
            </span>
          </h1>
          <div className="aparecer mt-14 grid gap-10 border-t border-grafite/20 pt-10 md:mt-20 md:grid-cols-[1fr_auto] md:items-end">
            <p className="max-w-[34em] text-lg font-light leading-[1.7] text-aco">
              Quatro etapas, cada uma com o que você recebe no fim, e um painel em que você acompanha a obra inteira.
              Sem caixa-preta em nenhum momento.
            </p>
            <nav aria-label="Nesta página">
              <ol className="sobrelinha flex flex-wrap gap-x-8 gap-y-3 text-[11px] text-aco">
                {[
                  ['#metodo', 'O método'],
                  ['#painel', 'O painel'],
                  ['#contrato', 'Contrato'],
                  ['#perguntas', 'Perguntas'],
                ].map(([href, rotulo], i) => (
                  <li key={href}>
                    <a href={href} className="underline-offset-[6px] hover:text-grafite hover:underline">
                      {String(i + 1).padStart(2, '0')} {rotulo}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </Container>
      </section>

      {/* ── 01 O método ──────────────────────────────────────── */}
      <Section id="metodo" aria-labelledby="titulo-metodo" tom="branco" className="py-28 md:py-40">
        <div data-revelar className="max-w-[40em]">
          <LinhaDeCota>01 · O método</LinhaDeCota>
          <h2 id="titulo-metodo" className="titulo-h2 mt-8">
            Quatro etapas. <em className="font-extralight italic">Nenhuma no escuro.</em>
          </h2>
        </div>
        <ol className="mt-20 border-t border-grafite/20 md:mt-28">
          {ETAPAS.map(et => (
            <li
              key={et.n}
              data-revelar
              className="grid gap-x-14 gap-y-8 border-b border-grafite/20 py-14 md:py-20 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
            >
              <div className="flex gap-8 md:gap-12">
                <span className="text-[clamp(56px,7vw,112px)] font-extralight leading-[0.85] tracking-[-0.04em] text-grafite/50">
                  {et.n}
                </span>
                <div>
                  <h3 className="text-[clamp(28px,2.8vw,42px)] font-light leading-[1.1] tracking-[-0.025em]">
                    {et.titulo}
                  </h3>
                  <p className="mt-5 max-w-[30em] font-light leading-[1.7] text-aco">{et.texto}</p>
                </div>
              </div>
              <div className="lg:pt-2">
                <p className="sobrelinha text-[11px] text-aco">O que você recebe</p>
                <ul className="mt-4 border-t border-concreto">
                  {et.recebe.map(r => (
                    <li key={r} className="flex items-center gap-4 border-b border-concreto py-4 font-light">
                      <span aria-hidden="true" className="h-px w-4 flex-none bg-sinal" />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {/* ── 02 O painel (demonstração) ───────────────────────── */}
      <section id="painel" aria-labelledby="titulo-demo" className="grao relative bg-noite py-28 text-papel md:py-40">
        <Container className="relative">
          <div data-revelar className="max-w-[42em]">
            <LinhaDeCota superficie="escuro">02 · O painel</LinhaDeCota>
            <h2 id="titulo-demo" className="titulo-h1 mt-8">
              Abra a obra. <em className="font-extralight italic">Experimente.</em>
            </h2>
            <p className="mt-8 text-lg font-light leading-[1.7] text-texto-escuro-3">
              Esta é uma obra de demonstração, com dados fictícios. Escolha uma parte do painel para ver o que você
              acompanha durante a sua obra.
            </p>
          </div>
          <div className="mt-16 md:mt-24">
            <DemoPainel />
          </div>
          <p className="sobrelinha mt-16 border-t border-papel/15 pt-8 text-[11px] text-texto-escuro-2">
            Disponível para obras contratadas a partir de <Valor v={e.painelDisponivelDesde} />
          </p>
        </Container>
      </section>

      {/* ── 03 Contrato e pagamentos ─────────────────────────── */}
      <Section id="contrato" aria-labelledby="titulo-contrato" className="py-28 md:py-44">
        <LinhaDeCota>03 · Contrato e pagamentos</LinhaDeCota>
        <h2 id="titulo-contrato" className="sr-only">
          Contrato e pagamentos
        </h2>
        <TextoQueAcende
          texto="Preço fechado, item a item. Você paga por medição, pelo que foi executado. E nenhuma alteração entra na obra sem a sua aprovação."
          className="texto-manifesto mt-10 max-w-[19em]"
        />
        <dl className="mt-20 grid gap-px border border-grafite/15 bg-grafite/15 md:mt-28 md:grid-cols-3">
          {[
            { t: 'Contratado', d: 'O valor fechado no orçamento, item a item, por etapa.' },
            { t: 'Pago', d: 'A soma das medições: o que foi executado, conferido e cobrado.' },
            { t: 'Aditivos', d: 'As alterações que você aprovou, cada uma com o impacto em custo e prazo.' },
          ].map(k => (
            <div key={k.t} data-revelar className="bg-papel p-8 md:p-10">
              <dt className="text-[clamp(28px,2.6vw,40px)] font-extralight tracking-[-0.025em]">{k.t}</dt>
              <dd className="mt-4 font-light leading-[1.7] text-aco">{k.d}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* ── 04 Perguntas ─────────────────────────────────────── */}
      <Section id="perguntas" aria-labelledby="titulo-perguntas" tom="branco" className="py-28 md:py-40">
        <div className="grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div data-revelar>
            <LinhaDeCota>04 · Perguntas</LinhaDeCota>
            <h2 id="titulo-perguntas" className="titulo-h2 mt-8">
              O que costumam <em className="font-extralight italic">perguntar.</em>
            </h2>
            <p className="mt-6 max-w-[24em] font-light leading-[1.7] text-aco">
              Ficou alguma dúvida? Em até <Valor v={e.primeiroRetorno} /> você recebe o primeiro retorno.
            </p>
            <div className="mt-8">
              <Button href={e.whatsapp} variante="terciario">
                Perguntar no WhatsApp
              </Button>
            </div>
          </div>
          <div className="border-t border-grafite/20">
            {faq.map(f => (
              <details key={f.p} className="group border-b border-grafite/20">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 py-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite [&::-webkit-details-marker]:hidden">
                  <span className="text-[clamp(20px,1.8vw,26px)] font-light tracking-[-0.015em]">{f.p}</span>
                  <span aria-hidden="true" className="relative size-4 flex-none">
                    <span className="absolute left-0 top-1/2 h-px w-4 bg-grafite" />
                    <span className="absolute left-1/2 top-0 h-4 w-px bg-grafite transition-transform duration-300 group-open:scale-y-0" />
                  </span>
                </summary>
                <p className="max-w-[38em] pb-8 font-light leading-[1.7] text-aco">{f.r}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      {/* ── Fechamento ───────────────────────────────────────── */}
      <section aria-labelledby="titulo-cta" className="grao relative bg-noite py-32 text-papel md:py-48">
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
                <Button href={CTA_ORCAMENTO.href} superficie="escuro">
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

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </>
  )
}
