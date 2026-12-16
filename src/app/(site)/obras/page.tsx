import type { Metadata } from 'next'
import { seo } from '@/lib/seo'
import { Button } from '@/components/brand/Button'
import { Container } from '@/components/brand/Container'
import { Section } from '@/components/brand/Section'
import { CartaoCase } from '@/components/site/CartaoCase'
import { Portfolio } from '@/components/site/Portfolio'
import { Valor } from '@/components/site/Pendente'
import { EMPRESA } from '@/content/empresa'
import { CTA_ORCAMENTO } from '@/content/navegacao'
import { listarCases } from '@/lib/siteObrasDados'

// Portfólio (brief 6.1): obras reais e autorizadas, com filtro por tipo.
// As obras vêm do banco no build (editadas em /admin/site/obras).
export const metadata: Metadata = seo({
  titulo: 'Obras',
  descricao:
    'Obras da Tyron Engenharia no Rio de Janeiro e em Niterói, cada uma com prazo previsto contra o realizado.',
  caminho: '/obras',
})

export default async function Obras() {
  const e = EMPRESA
  const cases = await listarCases()
  const cartoes = Object.fromEntries(
    cases.map(c => [c.slug, { normal: <CartaoCase c={c} />, grande: <CartaoCase c={c} grande /> }]),
  )

  return (
    <>
      <section aria-labelledby="titulo-pagina" className="bg-papel pb-16 pt-24 md:pb-20 md:pt-36">
        <Container>
          <p className="aparecer sobrelinha text-aco">Obras</p>
          <h1 id="titulo-pagina" className="titulo-hero mt-8 max-w-[11em]">
            <span className="linha-hero">
              <span>Obra boa mostra</span>
            </span>{' '}
            <span className="linha-hero">
              <span>
                <em className="font-extralight italic">número.</em>
              </span>
            </span>
          </h1>
          <p className="aparecer mt-12 max-w-[34em] text-lg font-light leading-[1.7] text-aco md:mt-16">
            Não só foto. Cada obra com o prazo previsto contra o realizado, os aditivos em relação ao contratado e o que
            foi feito. São <Valor v={e.obrasEntregues} /> obras entregues desde <Valor v={e.desdeAno} />; aqui estão as
            que os clientes autorizaram mostrar.
          </p>
        </Container>
      </section>

      <Section aria-labelledby="titulo-lista" className="pb-28 pt-4 md:pb-40">
        <h2 id="titulo-lista" className="sr-only">
          Obras entregues
        </h2>
        <Portfolio cases={cases.map(c => ({ slug: c.slug, tipo: c.tipo }))} cartoes={cartoes} />
      </Section>

      <section aria-labelledby="titulo-cta" className="grao relative bg-noite py-32 text-papel md:py-44">
        <Container className="relative">
          <div data-revelar>
            <p className="sobrelinha text-texto-escuro-2">A próxima pode ser a sua</p>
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
