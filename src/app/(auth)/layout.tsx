import type { Metadata } from 'next'

// Login fora dos buscadores (brief 6.8)
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
      {children}
    </div>
  )
}
