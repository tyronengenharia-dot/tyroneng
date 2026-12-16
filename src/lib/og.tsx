import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { EMPRESA } from '@/content/empresa'

// Imagem de compartilhamento (Open Graph) das páginas do site: 1200×630,
// fundo noite, logo branco, sobrelinha, título e rodapé com domínio e área.
// Fonte: Geist, que vem com o Next. A Archivo da marca só existe em woff2
// (não aceito pelo gerador); para usá-la é preciso pôr o .ttf no projeto.

export const TAMANHO_OG = { width: 1200, height: 630 }
export const TIPO_OG = 'image/png'

const COR = { noite: '#0D0E10', papel: '#F3F1EC', sinal: '#FF5A1F', cinza: '#A9AEB4' }

let logo: Promise<string> | undefined
function logoBranco() {
  logo ??= readFile(join(process.cwd(), 'public/brand/tyron-logo-branco.png')).then(
    b => `data:image/png;base64,${b.toString('base64')}`,
  )
  return logo
}

export async function imagemOg({ sobrelinha, titulo }: { sobrelinha: string; titulo: string }) {
  const src = await logoBranco()
  const dominio = new URL(EMPRESA.url).host
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: COR.noite,
        color: COR.papel,
        padding: '64px 80px',
      }}
    >
      {/* logo 1104×923; o gerador de imagem só aceita <img> */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={110} height={92} alt="" />

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ width: 48, height: 2, background: COR.sinal }} />
          <div style={{ fontSize: 22, letterSpacing: 6, textTransform: 'uppercase', color: COR.cinza }}>
            {sobrelinha}
          </div>
        </div>
        <div
          style={{
            marginTop: 28,
            fontSize: titulo.length > 38 ? 64 : 80,
            lineHeight: 1.05,
            letterSpacing: -2.5,
            maxWidth: 1000,
          }}
        >
          {titulo}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          borderTop: '1px solid rgba(243,241,236,0.18)',
          paddingTop: 24,
          fontSize: 22,
          color: COR.cinza,
        }}
      >
        <div>{EMPRESA.nome}</div>
        <div>{`${dominio} · ${EMPRESA.atendimento}`}</div>
      </div>
    </div>,
    TAMANHO_OG,
  )
}
