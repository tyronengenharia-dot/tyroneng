import { Archivo, IBM_Plex_Mono } from 'next/font/google'

// Fontes da marca (brief Obra Aberta, 5.3). Expostas como variáveis CSS no <html>;
// só são aplicadas dentro de `.marca` (ver globals.css).
export const archivo = Archivo({
  subsets: ['latin'],
  // sem o eixo de largura (wdth): o arquivo fica bem menor e o site não usa
  // itálico para palavras de destaque nos títulos do site (revisão de 11/12/2026)
  style: ['normal', 'italic'],
  variable: '--font-archivo',
  display: 'swap',
})

export const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-mono',
  display: 'swap',
  // aparece só em detalhes (painel de exemplo, marcadores); não precisa de pré-carga
  preload: false,
})
