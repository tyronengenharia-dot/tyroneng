import type { Metadata } from 'next'
import { seo } from '@/lib/seo'
import { Button } from '@/components/brand/Button'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { FormularioOrcamento } from '@/components/site/FormularioOrcamento'
import { Valor } from '@/components/site/Pendente'
import { EMPRESA, enderecoEmUmaLinha } from '@/content/empresa'
import { TIPOS_OBRA_FORMULARIO } from '@/content/orcamento'

export const metadata: Metadata = seo({
  titulo: 'Pedir orçamento',
  descricao: 'Conte sua obra em um minuto: reforma, construção ou obra comercial no Rio de Janeiro e em Niterói.',
  caminho: '/contato',
})

export default async function Contato({ searchParams }: { searchParams: Promise<{ tipo?: string | string[] }> }) {
  const e = EMPRESA
  // Vindo de uma página de serviço, o tipo de obra já chega marcado (só valores conhecidos).
  const { tipo } = await searchParams
  const tipoInicial = TIPOS_OBRA_FORMULARIO.find(t => t.valor === tipo)?.valor
  return (
    <Section aria-labelledby="titulo-contato" className="pt-12 md:pt-16">
      <div className="grid gap-14 lg:grid-cols-[1fr_340px] lg:gap-20">
        <div>
          <LinhaDeCota>Orçamento</LinhaDeCota>
          <h1 id="titulo-contato" className="titulo-h1 mt-8">
            Conte sua obra.
          </h1>
          <p className="mt-5 max-w-[34em] text-[19px] leading-[1.55] text-aco">
            Leva um minuto. Em até <Valor v={e.primeiroRetorno} /> você recebe o primeiro retorno.
          </p>
          <div className="mt-12">
            <FormularioOrcamento tipoInicial={tipoInicial} />
          </div>
        </div>

        <div className="space-y-8 lg:pt-28">
          <div className="border-t-2 border-grafite pt-5">
            <p className="sobrelinha text-aco">Prefere conversar?</p>
            <div className="mt-4">
              <Button href={e.whatsapp} variante="secundario">
                WhatsApp {e.telefone}
              </Button>
            </div>
            <p className="mt-4">
              <a href={`mailto:${e.email}`} className="underline underline-offset-4">
                {e.email}
              </a>
            </p>
          </div>
          <div className="border-t border-concreto pt-5">
            <p className="sobrelinha text-aco">Atendimento</p>
            <p className="mt-3 leading-relaxed">{e.atendimento}. Outras cidades, sob consulta.</p>
            <p className="mt-3 leading-relaxed">{e.horarioTexto}.</p>
            <p className="mt-3 leading-relaxed text-aco">Reuniões em {enderecoEmUmaLinha()}.</p>
          </div>
        </div>
      </div>
    </Section>
  )
}
