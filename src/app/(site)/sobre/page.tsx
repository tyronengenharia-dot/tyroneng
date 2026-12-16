import type { Metadata } from 'next'
import { seo } from '@/lib/seo'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from '@/components/brand/Button'
import { Container } from '@/components/brand/Container'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { Contador } from '@/components/site/Contador'
import { Valor } from '@/components/site/Pendente'
import { TextoQueAcende } from '@/components/site/TextoQueAcende'
import { EMPRESA, enderecoEmUmaLinha } from '@/content/empresa'
import { CTA_ORCAMENTO } from '@/content/navegacao'
import { ehPendente } from '@/content/pendente'
import { ESCRITORIOS_PARCEIROS, porExtenso } from '@/content/parceiros'

// 2.08 /sobre (brief 6.1: "Responsáveis técnicos e método", objetivo: confiança).
// Só dados já confirmados (src/content/empresa.ts) e textos do brief.

export const metadata: Metadata = seo({
  titulo: 'Sobre',
  descricao:
    'A Tyron Engenharia: responsável técnico com nome e registro, método de obra e os dados da empresa. Obras de alto padrão no Rio de Janeiro e em Niterói desde 2021.',
  caminho: '/sobre',
})

const COMPROMISSOS = [
  { t: 'Responsável com nome e registro', d: 'Quem assina a obra aparece na ART, com nome e número do CREA.' },
  { t: 'ART em toda obra', d: 'Registrada no CREA antes do início da obra.' },
  { t: 'Preço fechado, item a item', d: 'Você paga por medição, pelo que foi executado.' },
  { t: 'Nenhuma alteração sem a sua aprovação', d: 'Cada mudança chega com o impacto em custo e prazo.' },
  { t: 'Plano de reforma em condomínio', d: 'Conforme a NBR 16280, entregue ao síndico antes do início.' },
  { t: 'Entrega documentada', d: 'Vistoria final com você, termo de entrega, garantias e manual de uso e manutenção.' },
]

export default function Sobre() {
  const e = EMPRESA

  const dados: { t: string; v: React.ReactNode }[] = [
    { t: 'Empresa', v: e.nome },
    { t: 'CNPJ', v: <Valor v={e.cnpj} /> },
    { t: 'Endereço', v: enderecoEmUmaLinha() },
    { t: 'Atendimento', v: e.atendimento },
    {
      t: 'Telefone e WhatsApp',
      v: (
        <a href={e.whatsapp} className="underline underline-offset-4">
          {e.telefone}
        </a>
      ),
    },
    {
      t: 'E-mail',
      v: (
        <a href={`mailto:${e.email}`} className="underline underline-offset-4">
          {e.email}
        </a>
      ),
    },
    {
      t: 'Instagram',
      v: (
        <a href={e.instagram.url} className="underline underline-offset-4" rel="noopener" target="_blank">
          {e.instagram.usuario}
        </a>
      ),
    },
  ]

  return (
    <>
      {/* 1. Abertura */}
      <section aria-labelledby="titulo-sobre" className="bg-papel pb-24 pt-24 md:pb-36 md:pt-36">
        <Container>
          <p className="aparecer sobrelinha text-aco">Sobre a Tyron</p>
          <h1 id="titulo-sobre" className="titulo-hero mt-8 max-w-[13em]">
            <span className="linha-hero">
              <span>Obra não precisa</span>
            </span>{' '}
            <span className="linha-hero">
              <span>
                ser <em className="font-extralight italic">um ato de fé.</em>
              </span>
            </span>
          </h1>
          <p className="aparecer mt-12 max-w-[36em] border-t border-grafite/20 pt-10 text-lg font-light leading-[1.7] text-aco md:mt-16">
            Engenharia de obras para quem vai investir alto numa reforma ou construção e não quer perder o controle do
            prazo, do dinheiro e de quem responde pelo quê.
          </p>
        </Container>
      </section>

      {/* 2. Números */}
      <section aria-labelledby="titulo-numeros" className="grao relative bg-noite py-24 text-papel md:py-32">
        <Container className="relative">
          <h2 id="titulo-numeros" className="sr-only">
            A Tyron em números
          </h2>
          <dl data-revelar className="grid grid-cols-2 border-t border-papel/15 lg:grid-cols-4">
            {[
              {
                v: ehPendente(e.obrasEntregues) ? (
                  <Valor v={e.obrasEntregues} />
                ) : (
                  <Contador valor={e.obrasEntregues} />
                ),
                r: 'obras entregues',
              },
              { v: <Valor v={e.desdeAno} />, r: 'desde' },
              { v: '2', r: 'cidades atendidas' },
              { v: 'ART', r: 'em toda obra' },
            ].map(d => (
              <div
                key={d.r}
                className="flex min-w-0 flex-col-reverse border-b border-papel/15 py-8 pr-6 lg:border-b-0 lg:border-r lg:last:border-r-0 [&:not(:first-child)]:lg:pl-8"
              >
                <dt className="sobrelinha mt-4 text-[10px] text-texto-escuro-2">{d.r}</dt>
                <dd className="text-[clamp(44px,5vw,76px)] font-extralight leading-none tracking-[-0.03em]">{d.v}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* 3. Responsáveis técnicos */}
      <section aria-labelledby="titulo-responsaveis" className="grid bg-papel lg:grid-cols-2">
        <div className="relative min-h-[560px] lg:min-h-[860px]">
          <Image
            src={e.engenheiro.foto}
            alt={`${e.engenheiro.nomeCurto} no escritório da Tyron`}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover object-[50%_20%]"
          />
        </div>
        <div data-revelar className="flex items-center px-[clamp(20px,6vw,104px)] py-24 lg:py-32">
          <div className="max-w-[32em]">
            <LinhaDeCota>Responsáveis técnicos</LinhaDeCota>
            <h2 id="titulo-responsaveis" className="titulo-h2 mt-8">
              Quem assina <em className="font-extralight italic">a sua obra.</em>
            </h2>
            <p className="mt-12 text-[30px] font-extralight tracking-[-0.02em]">{e.engenheiro.nomeCurto}</p>
            <p className="sobrelinha mt-2 text-aco">{e.engenheiro.registro}</p>
            <p className="mt-8 text-lg font-light leading-[1.7] text-aco">
              {e.engenheiro.formacao}. Aprendeu gestão de obra e de equipe numa construtora em Niterói e desenvolveu o
              sistema que a Tyron usa para controlar prazo, custo e documentos de cada obra.
            </p>
            <div className="mt-12 border-t border-grafite/20 pt-8">
              <p className="sobrelinha text-aco">Arquitetura</p>
              <p className="mt-3 text-lg font-light leading-[1.7]">
                Em parceria com escritórios de arquitetura, como {porExtenso(ESCRITORIOS_PARCEIROS)}, ou com o arquiteto
                do cliente. A Tyron executa o projeto.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. O sistema */}
      <section aria-labelledby="titulo-sistema" className="grao relative bg-noite py-32 text-papel md:py-48">
        <Container className="relative">
          <LinhaDeCota superficie="escuro">O sistema</LinhaDeCota>
          <h2 id="titulo-sistema" className="sr-only">
            O sistema da Tyron
          </h2>
          <TextoQueAcende
            texto="O sistema que controla prazo, custo e documentos de cada obra é o mesmo que fica aberto para você."
            className="texto-manifesto mt-10 max-w-[19em]"
          />
          <div data-revelar className="mt-14 grid gap-10 md:grid-cols-[1fr_auto] md:items-end">
            <p className="max-w-[34em] text-lg font-light leading-[1.8] text-texto-escuro-3">
              Cronograma, financeiro do contrato, diário de obra e documentos, para você e para quem você autorizar, em
              obras contratadas a partir de <Valor v={e.painelDisponivelDesde} />. Ninguém precisa ligar para perguntar
              como está.
            </p>
            <Button href="/como-funciona#painel" variante="secundario" superficie="escuro">
              Ver demonstração
            </Button>
          </div>
        </Container>
      </section>

      {/* 5. Compromissos */}
      <Section tom="branco" aria-labelledby="titulo-compromissos" className="py-28 md:py-40">
        <div className="grid gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
          <div data-revelar className="lg:sticky lg:top-32 lg:self-start">
            <LinhaDeCota>Método</LinhaDeCota>
            <h2 id="titulo-compromissos" className="titulo-h2 mt-8">
              O que você pode <em className="font-extralight italic">cobrar da gente.</em>
            </h2>
            <p className="mt-8 max-w-[26em] font-light leading-[1.7] text-aco">
              As quatro etapas, do primeiro traço às chaves, estão em{' '}
              <Link href="/como-funciona" className="font-medium text-grafite underline underline-offset-4">
                Como funciona
              </Link>
              .
            </p>
          </div>
          <ol className="border-t border-grafite/20">
            {COMPROMISSOS.map((c, i) => (
              <li
                key={c.t}
                data-revelar
                className="grid grid-cols-[48px_1fr] gap-x-6 border-b border-grafite/20 py-8 md:grid-cols-[64px_1fr]"
              >
                <span className="sobrelinha pt-2 text-aco">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <p className="text-[clamp(22px,2.2vw,30px)] font-light tracking-[-0.02em]">{c.t}</p>
                  <p className="mt-2 font-light leading-[1.7] text-aco">{c.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* 6. Dados da empresa (iguais aos do Google e do Instagram: brief 6.8) */}
      <Section aria-labelledby="titulo-dados" className="py-28 md:py-36">
        <div data-revelar>
          <LinhaDeCota>Dados da empresa</LinhaDeCota>
          <h2 id="titulo-dados" className="titulo-h2 mt-8">
            Tudo à vista, <em className="font-extralight italic">inclusive isto.</em>
          </h2>
        </div>
        <dl className="mt-14 grid border-t border-grafite/20 md:grid-cols-2">
          {dados.map((d, i) => (
            <div
              key={d.t}
              className={`border-b border-grafite/20 py-6 md:pr-10 ${i % 2 === 1 ? 'md:border-l md:pl-10' : ''}`}
            >
              <dt className="sobrelinha text-[10px] text-aco">{d.t}</dt>
              <dd className="mt-2 text-lg font-light">{d.v}</dd>
            </div>
          ))}
        </dl>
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
    </>
  )
}
