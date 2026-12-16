import Image from 'next/image'
import Link from 'next/link'
import { Container } from '@/components/brand/Container'
import { EMPRESA, enderecoEmUmaLinha } from '@/content/empresa'
import { PAINEL_NO_AR } from '@/content/navegacao'
import { Valor } from './Pendente'

const link =
  'inline-block py-1 underline-offset-4 hover:text-papel hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-papel'
const rotulo = 'sobrelinha text-[11px] text-texto-escuro-2'

// Rodapé (brief 6.2). Revisão de 11/12/2026: fundo noite, tipografia fina,
// rótulos em caixa alta espaçada.
export function SiteFooter() {
  const e = EMPRESA
  return (
    <footer className="bg-noite pb-28 pt-20 font-light text-texto-escuro-3 lg:pb-16">
      <Container>
        <div className="grid gap-12 md:grid-cols-[1.2fr_1fr_1fr] md:gap-16">
          <div>
            <Image src="/brand/tyron-logo-branco-240.png" unoptimized alt="Tyron" width={77} height={64} className="h-16 w-auto" />
            <p className="mt-6 max-w-[22em] leading-[1.7]">
              Engenharia para obras particulares de alto padrão, com projetos de escritórios de arquitetura parceiros.
            </p>
          </div>

          <div className="space-y-3 text-[15px] leading-relaxed">
            <p className={rotulo}>Contato</p>
            <p>
              <a href={e.whatsapp} className={link}>
                WhatsApp {e.telefone}
              </a>
            </p>
            <p>
              <a href={`mailto:${e.email}`} className={link}>
                {e.email}
              </a>
            </p>
            <p>
              <a href={e.instagram.url} className={link}>
                {e.instagram.usuario}
              </a>
            </p>
          </div>

          <div className="space-y-3 text-[15px] leading-relaxed">
            <p className={rotulo}>Escritório</p>
            <p>{enderecoEmUmaLinha()}</p>
            <p>Atendimento: {e.atendimento}</p>
            <p>{e.horarioTexto}</p>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-linha-escura pt-8 text-[13px]">
          <p>
            {e.nome} · CNPJ <Valor v={e.cnpj} /> · Responsável técnico: {e.engenheiro.nomeCurto},{' '}
            {e.engenheiro.registro}
          </p>
          <div className="flex gap-8">
            {PAINEL_NO_AR && (
              <Link href="/painel" className={link}>
                Área do cliente
              </Link>
            )}
            <Link href="/privacidade" className={link}>
              Privacidade
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  )
}
