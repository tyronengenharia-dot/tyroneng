import type { Metadata } from 'next'
import { BarChart3, CalendarRange, Camera, CheckCircle2, FileText } from 'lucide-react'
import { Button } from '@/components/brand/Button'
import { Container } from '@/components/brand/Container'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { PainelPreview } from '@/components/brand/PainelPreview'
import { PAINEL_EXEMPLO } from '@/components/brand/painelExemplo'
import { StatusChip } from '@/components/brand/StatusChip'

export const metadata: Metadata = {
  title: 'Styleguide | Tyron',
  robots: { index: false, follow: false },
}

// ── Contraste WCAG calculado aqui mesmo, para a página não mentir ─────────────
function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contraste(a: string, b: string) {
  const [x, y] = [luminancia(a), luminancia(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

const CORES: { token: string; hex: string; uso: string }[] = [
  { token: 'papel', hex: '#F3F1EC', uso: 'Fundo principal do site' },
  { token: 'branco', hex: '#FFFFFF', uso: 'Cards, seções alternadas, formulários' },
  { token: 'grafite', hex: '#141619', uso: 'Texto principal; fundo do painel e do admin' },
  { token: 'aco', hex: '#3A3F45', uso: 'Texto secundário' },
  { token: 'cinza', hex: '#5B6168', uso: 'Legendas e texto terciário' },
  { token: 'concreto', hex: '#DDD8CE', uso: 'Linhas, bordas, divisórias' },
  { token: 'sinal', hex: '#FF5A1F', uso: 'Destaque: um por dobra de tela' },
  { token: 'grafite-2', hex: '#1E2226', uso: 'Trilhos de barra no escuro' },
  { token: 'linha-escura', hex: '#2A2E33', uso: 'Linhas no escuro' },
  { token: 'chumbo', hex: '#6B7178', uso: 'Etapa concluída / futura no cronograma' },
  { token: 'areia', hex: '#D5D1C8', uso: 'Texto de apoio sobre grafite' },
  { token: 'texto-escuro-2', hex: '#A9AEB4', uso: 'Texto secundário sobre grafite' },
  { token: 'texto-escuro-3', hex: '#C9CDD2', uso: 'Parágrafos sobre grafite' },
]

const PARES: { texto: string; fundo: string; nome: string; proibido?: boolean }[] = [
  { texto: '#141619', fundo: '#F3F1EC', nome: 'grafite sobre papel' },
  { texto: '#3A3F45', fundo: '#F3F1EC', nome: 'aço sobre papel' },
  { texto: '#5B6168', fundo: '#F3F1EC', nome: 'cinza sobre papel' },
  { texto: '#141619', fundo: '#FF5A1F', nome: 'grafite sobre sinal (botão)' },
  { texto: '#A9AEB4', fundo: '#141619', nome: 'texto-escuro-2 sobre grafite' },
  { texto: '#C9CDD2', fundo: '#141619', nome: 'texto-escuro-3 sobre grafite' },
  { texto: '#0E4D2C', fundo: '#D3F0DF', nome: 'ok' },
  { texto: '#5A4300', fundo: '#FFE9A8', nome: 'atenção' },
  { texto: '#7A1206', fundo: '#FFD9D3', nome: 'atraso' },
  { texto: '#FF5A1F', fundo: '#F3F1EC', nome: 'sinal como texto sobre papel', proibido: true },
  { texto: '#FFFFFF', fundo: '#FF5A1F', nome: 'branco sobre sinal', proibido: true },
  { texto: '#5B6168', fundo: '#DDD8CE', nome: 'cinza sobre concreto', proibido: true },
]

function Titulo({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-16 mb-6 text-[clamp(32px,3.2vw,44px)] font-extrabold leading-[1.05] tracking-[-0.015em] [font-stretch:110%]">{children}</h2>
}

export default function StyleguidePage() {
  return (
    <div className="marca -m-6 min-h-screen bg-papel pb-24 text-grafite">
      <Container className="pt-16">
        <LinhaDeCota>Styleguide · Obra Aberta · uso interno</LinhaDeCota>
        <h1 className="mt-6 text-[clamp(42px,4.2vw,64px)] font-extrabold leading-[1.02] tracking-[-0.02em] [font-stretch:110%]">
          Sua obra, sem caixa-preta.
        </h1>
        <p className="mt-4 max-w-[640px] text-[19px] leading-[1.55] text-aco">
          Tokens e componentes da marca Tyron para o site público, o painel do cliente e, na Fase 6, o admin.
          Esta página só é visível para administradores e não é indexada.
        </p>

        {/* ── Logo ───────────────────────────────────────────────── */}
        <Titulo>Logo</Titulo>
        <p className="max-w-[640px] leading-[1.6] text-aco">
          Aguardando os arquivos oficiais (SVG ou PNG em alta, versões branca e preta) para <code className="font-mono text-sm">public/brand/</code>.
          Largura mínima de partida no header: 140 px, a validar no celular.
        </p>

        {/* ── Cores ──────────────────────────────────────────────── */}
        <Titulo>Cores</Titulo>
        <ul className="grid grid-cols-2 gap-px border border-concreto bg-concreto sm:grid-cols-3 lg:grid-cols-4">
          {CORES.map(c => (
            <li key={c.token} className="bg-branco">
              <div className="h-20 border-b border-concreto" style={{ background: c.hex }} />
              <div className="p-3">
                <div className="font-mono text-[13px] font-medium">{c.token}</div>
                <div className="font-mono text-xs text-cinza">{c.hex}</div>
                <div className="mt-1 text-sm leading-snug text-aco">{c.uso}</div>
              </div>
            </li>
          ))}
        </ul>

        <h3 className="mt-10 text-[21px] font-bold">Contraste (WCAG AA: 4,5 para texto, 3 para texto grande)</h3>
        <table className="mt-4 w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-grafite font-mono text-xs uppercase tracking-[0.08em] text-aco">
              <th className="py-2 pr-4 font-medium">Amostra</th>
              <th className="py-2 pr-4 font-medium">Par</th>
              <th className="py-2 pr-4 font-medium">Razão</th>
              <th className="py-2 font-medium">Uso</th>
            </tr>
          </thead>
          <tbody>
            {PARES.map(p => {
              const r = contraste(p.texto, p.fundo)
              return (
                <tr key={p.nome} className="border-b border-concreto">
                  <td className="py-2 pr-4">
                    <span className="inline-block px-3 py-1.5 font-semibold" style={{ color: p.texto, background: p.fundo }}>
                      Aa 123
                    </span>
                  </td>
                  <td className="py-2 pr-4">{p.nome}</td>
                  <td className="py-2 pr-4 font-mono">{r.toFixed(2).replace('.', ',')}:1</td>
                  <td className="py-2">
                    {p.proibido ? (
                      <StatusChip status="atrasada">Proibido</StatusChip>
                    ) : r >= 4.5 ? (
                      <StatusChip status="no_prazo">AA</StatusChip>
                    ) : (
                      <StatusChip status="atencao">Só texto grande</StatusChip>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* ── Tipografia ─────────────────────────────────────────── */}
        <Titulo>Tipografia</Titulo>
        <div className="space-y-6 border-t border-concreto pt-6">
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-cinza">H1 · Archivo 800 · clamp(42px, 4.2vw, 64px)</div>
            <div className="text-[clamp(42px,4.2vw,64px)] font-extrabold leading-[1.02] tracking-[-0.02em] [font-stretch:110%]">Quatro etapas. Nenhuma no escuro.</div>
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-cinza">H2 · Archivo 800 · clamp(32px, 3.2vw, 44px)</div>
            <div className="text-[clamp(32px,3.2vw,44px)] font-extrabold leading-[1.05] tracking-[-0.015em] [font-stretch:110%]">Quem desenha conversa todo dia com quem executa.</div>
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-cinza">H3 · Archivo 700 · 21 px</div>
            <div className="text-[21px] font-bold leading-tight">O prazo que estica</div>
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-cinza">Lead · Archivo 400 · 19 px</div>
            <p className="max-w-[640px] text-[19px] leading-[1.55]">Projeto de arquitetura e execução de engenharia com o mesmo responsável.</p>
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-cinza">Corpo · Archivo 400 · 17 px</div>
            <p className="max-w-[640px] text-[17px] leading-[1.6] text-aco">Cronograma vivo: o que atrasou, por quê e qual é o plano para recuperar. E as decisões que dependem de você, com data.</p>
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-cinza">Legenda · 14 px · cinza</div>
            <p className="text-sm text-cinza">Semana 7 de 12 · atualizado hoje</p>
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-cinza">Rótulo mono · IBM Plex Mono 500 · 12 px · caixa alta</div>
            <p className="font-mono text-xs font-medium uppercase tracking-[0.08em]">ART e RRT em toda obra · Diário com fotos</p>
          </div>
        </div>

        {/* ── Linha de cota ──────────────────────────────────────── */}
        <Titulo>Linha de cota</Titulo>
        <div className="space-y-6">
          <LinhaDeCota>Engenharia e arquitetura · alto padrão</LinhaDeCota>
          <div className="bg-grafite p-6">
            <LinhaDeCota superficie="escuro">Por que a Tyron</LinhaDeCota>
          </div>
        </div>

        {/* ── Botões ─────────────────────────────────────────────── */}
        <Titulo>Botões</Titulo>
        <div className="flex flex-wrap items-center gap-4">
          <Button>Pedir orçamento</Button>
          <Button variante="secundario">Ver como é o painel</Button>
          <Button variante="terciario" href="/admin/styleguide">Ver todas as obras</Button>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4 bg-grafite p-6">
          <Button>Pedir orçamento</Button>
          <Button variante="secundario" superficie="escuro">Ver como é o painel</Button>
          <Button variante="terciario" superficie="escuro" href="/admin/styleguide">Ver demonstração</Button>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4 bg-sinal p-6 text-sobre-sinal">
          <span className="font-bold">Sobre o fundo sinal (CTA final):</span>
          <Button variante="secundario">Receber proposta</Button>
        </div>

        {/* ── Status ─────────────────────────────────────────────── */}
        <Titulo>Status</Titulo>
        <div className="flex flex-wrap gap-3">
          <StatusChip status="no_prazo" />
          <StatusChip status="atencao" />
          <StatusChip status="atrasada" />
          <StatusChip status="atencao">Aguardando sua decisão</StatusChip>
        </div>
        <div className="mt-6 flex flex-wrap gap-6 bg-grafite p-6">
          <StatusChip status="no_prazo" superficie="escuro" />
          <StatusChip status="atencao" superficie="escuro" />
          <StatusChip status="atrasada" superficie="escuro" />
        </div>

        {/* ── Ícones ─────────────────────────────────────────────── */}
        <Titulo>Ícones</Titulo>
        <p className="mb-4 text-aco">Lucide, traço 1,6 px. Nada de emoji.</p>
        <div className="flex gap-6 text-grafite">
          {[BarChart3, CalendarRange, Camera, FileText, CheckCircle2].map((Icone, i) => (
            <Icone key={i} size={28} strokeWidth={1.6} aria-hidden="true" />
          ))}
        </div>

        {/* ── PainelPreview ──────────────────────────────────────── */}
        <Titulo>PainelPreview</Titulo>
        <p className="mb-8 max-w-[640px] text-aco">
          Dados fictícios do brief, rotulados como exemplo. A versão com sombra laranja é só para o hero.
        </p>
        <div className="grid items-start gap-12 lg:grid-cols-2">
          <div>
            <div className="mb-3 font-mono text-xs uppercase tracking-[0.08em] text-cinza">destaque (hero)</div>
            <PainelPreview {...PAINEL_EXEMPLO} destaque />
          </div>
          <div className="max-w-[375px]">
            <div className="mb-3 font-mono text-xs uppercase tracking-[0.08em] text-cinza">largura de celular (375 px)</div>
            <PainelPreview {...PAINEL_EXEMPLO} />
          </div>
        </div>

        {/* ── Laranja × cobre ────────────────────────────────────── */}
        <Titulo>Destaque: laranja × cobre</Titulo>
        <p className="mb-8 max-w-[640px] text-aco">
          Decisão pendente. O destaque é um token só: trocar é uma linha em <code className="font-mono text-sm">globals.css</code>.
          Laranja leva texto grafite (5,8:1); cobre leva texto branco (4,8:1).
        </p>
        <div className="grid items-start gap-12 lg:grid-cols-2">
          {[
            { nome: 'Laranja #FF5A1F', classe: '' },
            { nome: 'Cobre #B5562F', classe: 'destaque-cobre' },
          ].map(opcao => (
            <div key={opcao.nome} className={opcao.classe}>
              <div className="mb-3 font-mono text-xs uppercase tracking-[0.08em] text-cinza">{opcao.nome}</div>
              <div className="border border-concreto bg-papel p-6">
                <LinhaDeCota>Engenharia e arquitetura · alto padrão</LinhaDeCota>
                <div className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-[-0.015em] [font-stretch:110%]">
                  Sua obra, sem caixa-preta.
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button>Pedir orçamento</Button>
                  <Button variante="secundario">Ver o painel</Button>
                </div>
                <PainelPreview {...PAINEL_EXEMPLO} destaque className="mt-8 mr-3" />
              </div>
              <div className="mt-4 bg-sinal p-6 text-sobre-sinal">
                <div className="text-[26px] font-extrabold [font-stretch:110%]">Conte sua obra.</div>
                <p className="mt-1">Leva um minuto.</p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </div>
  )
}
