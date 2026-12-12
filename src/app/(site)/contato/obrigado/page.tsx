import type { Metadata } from 'next'
import { Button } from '@/components/brand/Button'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { Valor } from '@/components/site/Pendente'
import { EMPRESA } from '@/content/empresa'

export const metadata: Metadata = {
  title: 'Pedido recebido',
  robots: { index: false, follow: false },
}

export default function Obrigado() {
  const e = EMPRESA
  return (
    <Section aria-labelledby="titulo-obrigado" className="min-h-[60vh]">
      <LinhaDeCota>Pedido recebido</LinhaDeCota>
      <h1 id="titulo-obrigado" className="titulo-h1 mt-6 max-w-[14em]">Recebemos o seu pedido.</h1>
      <p className="mt-6 max-w-[34em] text-[19px] leading-[1.55] text-aco">
        Retorno em até <Valor v={e.primeiroRetorno} />, pelo WhatsApp que você informou. Se for urgente, chame agora.
      </p>
      <div className="mt-10 flex flex-wrap items-center gap-6">
        <Button href={e.whatsapp}>Chamar no WhatsApp</Button>
        <Button href="/" variante="terciario">Voltar ao início</Button>
      </div>
    </Section>
  )
}
