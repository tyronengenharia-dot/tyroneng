import './globals.css'
import { Inter } from 'next/font/google'
import { archivo, plexMono } from './fonts'

// Fonte do sistema (admin). Sem pré-carga: no site ela não é usada e só roubava banda.
const inter = Inter({ subsets: ['latin'], preload: false })

export const metadata = {
  title: 'Tyron Engenharia',
  description: 'ERP de engenharia',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <body className={inter.className}>
        {children}
      </body>
    </html>
  )
}
