import type { Metadata } from 'next'
import { seo } from '@/lib/seo'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/brand/Button'
import { Container } from '@/components/brand/Container'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { Contador } from '@/components/site/Contador'
import { FotoFundo } from '@/components/site/FotoFundo'
import { ObraAberta } from '@/components/site/ObraAberta'
import { Parceiros } from '@/components/site/Parceiros'
import { Valor } from '@/components/site/Pendente'
import { TextoQueAcende } from '@/components/site/TextoQueAcende'
import { EMPRESA } from '@/content/empresa'
import { FOTOS } from '@/content/fotos'
import { CTA_ORCAMENTO } from '@/content/navegacao'
import { ESCRITORIOS_PARCEIROS, porExtenso } from '@/content/parceiros'
import { ehPendente } from '@/content/pendente'
import { depoimentosDaHome, listarCases } from '@/lib/siteObrasDados'

// Copy: brief, Apêndice A, com as adaptações registradas no PLANO.obra-aberta.md.
// 2ª revisão visual (11/12/2026), "minimalista, que dê curiosidade e prenda":
// abertura só com o título; o resto se revela ao rolar. O diferencial (o painel)
// é contado em capítulos. Animações respeitam "reduzir movimento".

export const metadata: Metadata = seo({
  titulo: `${EMPRESA.nome} | Obras de alto padrão no Rio de Janeiro`,
  absoluto: true,
  descricao:
    'Reformas, construção e obras comerciais de alto padrão com engenheiro responsável e projetos de escritórios de arquitetura parceiros. Acompanhe cronograma, avanço e documentos pelo painel do cliente.',
  caminho: '/',
})

const MANIFESTO =
  'Obra de alto padrão não precisa ser um ato de fé. Na Tyron, quem desenha conversa todo dia com quem executa, e você vê tudo: cada etapa, cada medição, cada foto, do primeiro traço à entrega das chaves.'

export default async function Home() {
  const e = EMPRESA
  // Obras do banco, lidas no build. A primeira da lista do admin é o destaque.
  const [destaque] = await listarCases()
  const depoimentos = await depoimentosDaHome()

  return (
    <>
      {/* ── 1. Abertura: só o título ─────────────────────────── */}
      <section
        aria-labelledby="titulo-hero"
        className="grao relative -mt-[85px] h-[100svh] min-h-[600px] overflow-hidden bg-noite text-papel"
      >
        <div className="zoom-lento absolute inset-0">
          <FotoFundo foto={FOTOS.hero} prioridade veu="nenhum" />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(13,14,16,0.6)_0%,rgba(13,14,16,0.15)_24%,rgba(13,14,16,0.5)_40%,rgba(13,14,16,0.58)_58%,rgba(13,14,16,0.88)_100%),linear-gradient(90deg,rgba(13,14,16,0.55)_0%,rgba(13,14,16,0.2)_55%,rgba(13,14,16,0)_100%)]"
        />
        <Container className="relative flex h-full flex-col justify-end pb-28 md:pb-14">
          <p className="aparecer sobrelinha text-texto-escuro-3">Engenharia de obras · alto padrão</p>
          <h1 id="titulo-hero" className="titulo-hero mt-6 md:mt-8">
            <span className="linha-hero">
              <span>Sua obra,</span>
            </span>{' '}
            <span className="linha-hero">
              <span>
                sem <em className="font-extralight italic">caixa-preta.</em>
              </span>
            </span>
          </h1>
          <div className="aparecer mt-12 flex items-end justify-between gap-6 border-t border-papel/20 pt-6 md:mt-16">
            <p className="sobrelinha max-w-[22em] text-[11px] leading-[1.8] text-texto-escuro-2">
              {e.atendimento} · desde <Valor v={e.desdeAno} />
            </p>
            <a
              href="#manifesto"
              className="sobrelinha flex min-h-11 min-w-11 items-center justify-center gap-4 text-[11px] text-texto-escuro-3 hover:text-papel focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-papel"
            >
              <span className="hidden sm:inline">Role para abrir a obra</span>
              <span className="indicador-rolagem" aria-hidden="true" />
              <span className="sr-only sm:hidden">Ir para o conteúdo</span>
            </a>
          </div>
        </Container>
      </section>

      {/* ── 2. Manifesto: o texto acende ao rolar ────────────── */}
      <section id="manifesto" aria-label="Manifesto" className="bg-papel py-32 md:py-52">
        <Container>
          <p className="sobrelinha text-aco">A Tyron</p>
          <TextoQueAcende texto={MANIFESTO} className="texto-manifesto mt-10 max-w-[19em]" />
          <div className="mt-16 flex flex-wrap items-center gap-x-10 gap-y-4 md:mt-24">
            <span aria-hidden="true" className="h-px w-16 bg-grafite/40" />
            <Button href="/como-funciona" variante="terciario">
              Conheça o método
            </Button>
          </div>
        </Container>
      </section>

      {/* ── 3. O diferencial: a obra aberta, em capítulos ────── */}
      <section aria-labelledby="titulo-painel" className="grao relative bg-noite text-papel">
        <Container className="relative pt-28 md:pt-40">
          <div data-revelar className="max-w-[40em]">
            <LinhaDeCota superficie="escuro">Obra Aberta · o painel do cliente</LinhaDeCota>
            <h2 id="titulo-painel" className="titulo-h1 mt-8">
              Você acompanha a obra como acompanha <em className="font-extralight italic">uma entrega.</em>
            </h2>
            <p className="mt-8 text-lg font-light leading-[1.7] text-texto-escuro-3">
              O mesmo sistema que a Tyron usa para controlar prazo, custo e documentos fica aberto para você e para quem
              você autorizar. Ninguém precisa ligar para perguntar como está.
            </p>
          </div>
        </Container>
        <Container className="relative pb-28 pt-16 md:pb-40 lg:pt-0">
          <ObraAberta />
          <div className="mt-16 flex flex-wrap items-center justify-between gap-6 border-t border-papel/15 pt-8 lg:mt-0">
            <p className="sobrelinha text-[11px] text-texto-escuro-2">
              Dados de exemplo · disponível para obras contratadas a partir de <Valor v={e.painelDisponivelDesde} />
            </p>
            <Button href="/como-funciona#painel" variante="terciario" superficie="escuro">
              Ver demonstração
            </Button>
          </div>
        </Container>
      </section>

      {/* ── 4. Os três riscos, riscados ──────────────────────── */}
      <Section aria-labelledby="titulo-riscos" className="py-28 md:py-44">
        <div data-revelar className="max-w-[44em]">
          <LinhaDeCota>Por que a Tyron</LinhaDeCota>
          <h2 id="titulo-riscos" className="titulo-h2 mt-8">
            Toda obra de alto padrão tem três riscos. A Tyron foi desenhada para eliminar os três.
          </h2>
        </div>
        <ol className="mt-20 border-t border-grafite/20 md:mt-28">
          {[
            {
              n: '01',
              t: 'O orçamento que estoura.',
              d: 'Você acompanha o financeiro do seu contrato a cada medição, e não descobre o problema na última semana.',
            },
            {
              n: '02',
              t: 'O prazo que estica.',
              d: 'Cronograma vivo: o que atrasou, por quê e qual é o plano para recuperar. E as decisões que dependem de você, com data.',
            },
            {
              n: '03',
              t: 'O responsável que some.',
              d: 'Engenheiro responsável com nome e CREA, ART registrada em toda obra. Diário com fotos toda semana.',
            },
          ].map(r => (
            <li
              key={r.n}
              data-revelar
              className="grid gap-x-12 gap-y-5 border-b border-grafite/20 py-12 md:grid-cols-[72px_1.15fr_1fr] md:items-baseline md:py-16"
            >
              <span className="sobrelinha text-aco">{r.n}</span>
              <h3 className="text-[clamp(30px,3.6vw,54px)] font-extralight leading-[1.1] tracking-[-0.03em]">
                <span className="risco">{r.t}</span>
              </h3>
              <p className="max-w-[30em] font-light leading-[1.7] text-aco">{r.d}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* ── 5. Arquitetura em parceria ───────────────────────── */}
      <section id="arquitetura" aria-labelledby="titulo-teto" className="grid scroll-mt-24 bg-branco lg:grid-cols-2">
        <div className="relative min-h-[460px] lg:min-h-[820px]">
          <FotoFundo foto={FOTOS.projetoEObra} veu="nenhum" sizes="(min-width: 1024px) 50vw, 100vw" />
        </div>
        <div data-revelar className="flex items-center px-[clamp(20px,6vw,104px)] py-24 lg:py-32">
          <div className="max-w-[32em]">
            <LinhaDeCota>Arquitetura em parceria</LinhaDeCota>
            <h2 id="titulo-teto" className="titulo-h2 mt-8">
              O arquiteto desenha. <em className="font-extralight italic">A Tyron constrói.</em>
            </h2>
            <p className="mt-8 text-lg font-light leading-[1.7] text-aco">
              A Tyron não faz projeto de arquitetura: trabalhamos em parceria com escritórios de arquitetura e
              executamos o projeto deles, ou o do seu arquiteto. Antes da obra, o projeto é compatibilizado com
              estrutura e instalações e orçado por etapa. Na obra, cada decisão respeita o que foi desenhado.
            </p>
            <ul className="mt-12 border-t border-concreto">
              {[
                'Projeto de escritório parceiro ou do seu arquiteto',
                'Compatibilização com estrutura e instalações',
                'Execução com engenheiro responsável (ART)',
                'Um contrato, um cronograma, um painel',
              ].map(i => (
                <li key={i} className="flex items-center gap-4 border-b border-concreto py-4 font-light">
                  <span aria-hidden="true" className="h-px w-4 bg-sinal" />
                  {i}
                </li>
              ))}
            </ul>
            <p className="mt-10 font-light leading-[1.7] text-aco">
              <span className="font-medium text-grafite">Ainda não tem arquiteto?</span> Indicamos escritórios
              parceiros, como {porExtenso(ESCRITORIOS_PARCEIROS)}.
            </p>
          </div>
        </div>
      </section>

      {/* ── 6. Método: uma linha de cota que se desenha ──────── */}
      <Section aria-labelledby="titulo-etapas" className="py-28 md:py-44">
        <div data-revelar className="flex flex-wrap items-end justify-between gap-8">
          <div className="max-w-[36em]">
            <LinhaDeCota>Como funciona</LinhaDeCota>
            <h2 id="titulo-etapas" className="titulo-h2 mt-8">
              Quatro etapas. <em className="font-extralight italic">Nenhuma no escuro.</em>
            </h2>
          </div>
          <Button href="/como-funciona" variante="terciario">
            Ver o método completo
          </Button>
        </div>
        <div data-revelar className="relative mt-20 md:mt-28">
          <div
            aria-hidden="true"
            className="desenhar-x absolute left-0 right-0 top-0 hidden h-px bg-grafite/40 lg:block"
          />
          <ol className="grid gap-14 md:grid-cols-2 lg:grid-cols-4 lg:gap-10">
            {[
              {
                n: '01',
                t: 'Visita e briefing.',
                d: 'No local, com medição, levantamento e conversa sobre escopo, prazo e investimento.',
              },
              {
                n: '02',
                t: 'Projeto e orçamento por etapa.',
                d: 'Projeto compatibilizado com estrutura e instalações e orçamento detalhado: material, mão de obra e prazo de cada etapa.',
              },
              {
                n: '03',
                t: 'Obra com painel aberto.',
                d: 'ART registrada. Cronograma, avanço, financeiro e fotos visíveis para você em tempo real.',
              },
              {
                n: '04',
                t: 'Entrega documentada.',
                d: 'Vistoria final com você, termo de entrega, garantias e manual de uso e manutenção.',
              },
            ].map(p => (
              <li key={p.n} className="relative border-t border-grafite/20 pt-10 lg:border-t-0">
                <span
                  aria-hidden="true"
                  className="absolute -top-[5px] left-0 hidden size-[11px] rounded-full border border-grafite/50 bg-papel lg:block"
                />
                <span className="block text-[56px] font-extralight leading-none tracking-[-0.03em] text-grafite/50">
                  {p.n}
                </span>
                <h3 className="titulo-h3 mt-8">{p.t}</h3>
                <p className="mt-3 font-light leading-[1.7] text-aco">{p.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* ── 7. Obras ─────────────────────────────────────────── */}
      <section aria-labelledby="titulo-obras" className="grao relative bg-noite py-28 text-papel md:py-44">
        <Container className="relative">
          <div data-revelar className="flex flex-wrap items-end justify-between gap-8">
            <div className="max-w-[36em]">
              <LinhaDeCota superficie="escuro">Obras</LinhaDeCota>
              <h2 id="titulo-obras" className="titulo-h2 mt-8">
                Obra boa mostra número, <em className="font-extralight italic">não só foto.</em>
              </h2>
            </div>
            <Button href="/obras" variante="terciario" superficie="escuro">
              Ver todas as obras
            </Button>
          </div>

          {destaque && (
            <Link
              href={`/obras/${destaque.slug}`}
              data-revelar
              className="group mt-20 block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-papel md:mt-28"
            >
              <div className="relative aspect-[4/5] overflow-hidden bg-grafite-2 sm:aspect-[16/9]">
                <FotoFundo foto={destaque.foto} veu="nenhum" sizes="(min-width: 1280px) 1200px, 100vw" />
              </div>
              <div className="mt-8 grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
                <div>
                  <p className="sobrelinha text-texto-escuro-2">
                    {destaque.categoria} · {destaque.cidade} · {destaque.ano}
                  </p>
                  <h3 className="mt-3 flex items-center gap-4 text-[clamp(34px,4vw,60px)] font-extralight tracking-[-0.03em]">
                    {destaque.nome}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-8 flex-none transition-transform duration-500 group-hover:-translate-y-1.5 group-hover:translate-x-1.5"
                      strokeWidth={1}
                    />
                  </h3>
                </div>
                <dl className="grid grid-cols-3 gap-10 border-t border-papel/15 pt-5 md:border-t-0 md:pt-0">
                  {[
                    {
                      t: 'Prazo',
                      v: (
                        <>
                          <Valor v={destaque.prazoPrevisto} /> → <Valor v={destaque.prazoRealizado} />
                        </>
                      ),
                    },
                    { t: 'Aditivos', v: <Valor v={destaque.aditivosPct} /> },
                    {
                      t: 'Área',
                      v: (
                        <>
                          <Valor v={destaque.areaM2} /> m²
                        </>
                      ),
                    },
                  ].map(d => (
                    <div key={d.t}>
                      <dt className="sobrelinha text-[10px] text-texto-escuro-2">{d.t}</dt>
                      <dd className="mt-2 font-light">{d.v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Link>
          )}
        </Container>
      </section>

      {/* ── 8. Serviços ──────────────────────────────────────── */}
      <Section tom="branco" aria-labelledby="titulo-servicos" className="py-28 md:py-44">
        <div data-revelar>
          <LinhaDeCota>Serviços</LinhaDeCota>
          <h2 id="titulo-servicos" className="titulo-h2 mt-8">
            Obras particulares de alto padrão.
          </h2>
        </div>
        <ul className="mt-16 border-t border-grafite/20 md:mt-24">
          {[
            {
              n: '01',
              href: '/reformas',
              t: 'Reformas de alto padrão',
              d: 'Apartamentos e casas, com plano de reforma (NBR 16280), ART/RRT e aprovação no condomínio.',
            },
            {
              n: '02',
              href: '/construcao',
              t: 'Construção de residências',
              d: 'Do terreno à entrega, com orçamento por etapa e painel aberto.',
            },
            {
              n: '03',
              href: '/comercial',
              t: 'Obras comerciais',
              d: 'Restaurantes, lojas, consultórios e escritórios, com prazo amarrado à inauguração.',
            },
            {
              n: '04',
              href: '/construcao-para-investidores',
              t: 'Construção para investidores',
              d: 'Para quem constrói para vender ou alugar: custo e prazo antes de decidir, pagamento por medição e o financeiro aberto.',
            },
          ].map(s => (
            <li key={s.n} data-revelar className="border-b border-grafite/20">
              <Link
                href={s.href}
                className="group relative grid items-baseline gap-x-10 gap-y-2 py-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafite md:grid-cols-[72px_1.2fr_1fr_auto] md:py-12"
              >
                <span className="sobrelinha text-aco">{s.n}</span>
                <span className="text-[clamp(28px,3vw,46px)] font-extralight tracking-[-0.025em] transition-transform duration-500 group-hover:translate-x-3">
                  {s.t}
                </span>
                <span className="font-light leading-[1.7] text-aco">{s.d}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="hidden size-7 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 md:block"
                  strokeWidth={1}
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-[-1px] left-0 h-px w-0 bg-sinal transition-[width] duration-700 group-hover:w-full"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Parceiros />

      {/* ── 9. Quem assina ───────────────────────────────────── */}
      <section aria-labelledby="titulo-responsaveis" className="grid bg-noite text-papel lg:grid-cols-2">
        <div className="relative min-h-[560px] lg:min-h-[860px]">
          <Image
            src={e.engenheiro.foto}
            alt={`${e.engenheiro.nomeCurto} no escritório da Tyron`}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover object-[50%_20%]"
          />
        </div>
        <div data-revelar className="grao relative flex items-center px-[clamp(20px,6vw,104px)] py-24 lg:py-32">
          <div className="relative max-w-[32em]">
            <LinhaDeCota superficie="escuro">Responsável técnico</LinhaDeCota>
            <h2 id="titulo-responsaveis" className="titulo-h2 mt-8">
              Quem assina a sua obra
            </h2>
            <p className="mt-12 text-[30px] font-extralight tracking-[-0.02em]">{e.engenheiro.nomeCurto}</p>
            <p className="sobrelinha mt-2 text-texto-escuro-2">{e.engenheiro.registro}</p>
            <p className="mt-8 text-lg font-light leading-[1.7] text-texto-escuro-3">
              {e.engenheiro.formacao}. Aprendeu gestão de obra e de equipe numa construtora em Niterói e desenvolveu o
              sistema que a Tyron usa para controlar prazo, custo e documentos de cada obra.
            </p>
            <dl className="mt-14 grid grid-cols-3 border-t border-papel/15">
              {[
                {
                  valor: ehPendente(e.obrasEntregues) ? (
                    <Valor v={e.obrasEntregues} />
                  ) : (
                    <Contador valor={e.obrasEntregues} />
                  ),
                  rotulo: 'obras entregues',
                },
                { valor: <Valor v={e.desdeAno} />, rotulo: 'desde' },
                { valor: 'ART', rotulo: 'em toda obra' },
              ].map(d => (
                <div
                  key={d.rotulo}
                  className="flex flex-col-reverse border-r border-papel/15 py-7 pr-4 last:border-r-0 [&:not(:first-child)]:pl-5"
                >
                  <dt className="sobrelinha mt-3 text-[10px] text-texto-escuro-2">{d.rotulo}</dt>
                  <dd className="text-[clamp(40px,4vw,56px)] font-extralight leading-none tracking-[-0.03em]">
                    {d.valor}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* ── Depoimentos (só reais) ───────────────────────────── */}
      {depoimentos.length > 0 && (
        <Section aria-labelledby="titulo-depoimentos" className="py-28 md:py-44">
          <h2 id="titulo-depoimentos" className="sr-only">
            Depoimentos
          </h2>
          <ul className={depoimentos.length > 1 ? 'grid gap-16 md:grid-cols-2' : 'max-w-[46em]'}>
            {depoimentos.map(d => (
              <li key={d.autor} data-revelar>
                <blockquote className="text-[clamp(22px,2.4vw,34px)] font-extralight leading-[1.4] tracking-[-0.015em]">
                  “{d.texto}”
                </blockquote>
                <p className="sobrelinha mt-6 text-aco">
                  {d.autor} · {d.local}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* ── 10. Fechamento ───────────────────────────────────── */}
      <Section aria-labelledby="titulo-cta" className="py-32 md:py-52">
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
              <Button href={e.whatsapp} variante="secundario">
                WhatsApp
              </Button>
            </div>
          </div>
        </div>
      </Section>
    </>
  )
}
