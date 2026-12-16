import type { Metadata } from 'next'
import { seo } from '@/lib/seo'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import { Valor } from '@/components/site/Pendente'
import { EMPRESA, enderecoEmUmaLinha } from '@/content/empresa'

export const metadata: Metadata = seo({
  titulo: 'Política de privacidade',
  descricao:
    'Como a Tyron Engenharia trata os dados enviados pelo site, conforme a LGPD.',
  caminho: '/privacidade',
})

// Descreve apenas o que o sistema faz de fato (formulário /contato → tabela
// leads; aviso por e-mail via Resend; hospedagem Cloudflare; banco Supabase).
// Revisar se o tratamento mudar.
export default function Privacidade() {
  const e = EMPRESA
  const h2 = 'titulo-h3 mt-12'
  const p = 'mt-4 leading-relaxed text-aco'
  return (
    <Section aria-labelledby="titulo-privacidade" className="pt-12 md:pt-16">
      <div className="max-w-[44em]">
        <LinhaDeCota>LGPD</LinhaDeCota>
        <h1 id="titulo-privacidade" className="titulo-h1 mt-6">Política de privacidade</h1>
        <p className="sobrelinha mt-4 text-aco">Atualizada em dezembro de 2026</p>

        <h2 className={h2}>Quem trata os dados</h2>
        <p className={p}>
          {e.nome}, CNPJ <Valor v={e.cnpj} />, {enderecoEmUmaLinha()}. Contato para assuntos de privacidade:{' '}
          <a href={`mailto:${e.email}`} className="text-grafite underline underline-offset-4">{e.email}</a>.
        </p>

        <h2 className={h2}>Quais dados coletamos</h2>
        <p className={p}>
          Pelo formulário de orçamento: nome, WhatsApp, e-mail (opcional), tipo de obra, bairro ou cidade, metragem,
          quando quer começar, faixa de investimento, se já tem projeto e a mensagem que você escrever. Junto do pedido,
          registramos a página por onde você chegou ao site, o site de origem e os parâmetros de campanha (UTM), além de
          uma versão cifrada e irreversível do seu endereço IP, usada só para barrar envios automáticos em massa.
        </p>
        <p className={p}>
          O site não usa cookies de publicidade nem de rastreamento. A origem da visita fica guardada no seu próprio
          navegador, só durante a visita, e só é enviada se você mandar o formulário.
        </p>

        <h2 className={h2}>Para que usamos</h2>
        <p className={p}>
          Para responder ao seu pedido, preparar a proposta e conversar sobre a obra. A base legal é o seu consentimento
          e os procedimentos preliminares a um contrato pedidos por você (LGPD, art. 7º, I e V). Não vendemos nem
          cedemos seus dados para marketing de terceiros.
        </p>

        <h2 className={h2}>Com quem compartilhamos</h2>
        <p className={p}>
          Apenas com os fornecedores que operam o site para nós: hospedagem (Cloudflare), banco de dados (Supabase) e envio
          do aviso interno de novo pedido por e-mail (Resend). Eles tratam os dados só para prestar esse serviço. Também
          recebemos um aviso interno por WhatsApp (CallMeBot), que leva só o tipo de obra e o bairro, sem nome nem
          contato.
        </p>

        <h2 className={h2}>Por quanto tempo guardamos</h2>
        <p className={p}>
          Pedidos que não viram obra são apagados automaticamente 12 meses após o envio, ou antes, se você pedir. Se o
          pedido virar contrato, os dados passam a seguir o prazo das obrigações legais e técnicas da obra.
        </p>

        <h2 className={h2}>Seus direitos</h2>
        <p className={p}>
          Você pode pedir a confirmação do tratamento, o acesso, a correção, a anonimização ou a eliminação dos seus dados,
          a informação sobre com quem foram compartilhados e a revogação do consentimento (LGPD, art. 18). Basta escrever
          para <a href={`mailto:${e.email}`} className="text-grafite underline underline-offset-4">{e.email}</a>. Você
          também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </p>
      </div>
    </Section>
  )
}
