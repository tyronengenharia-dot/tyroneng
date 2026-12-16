import { cn } from '@/lib/utils'

// Largura máxima 1200 px, respiro lateral clamp(20px, 4vw, 48px) — brief 5.4
export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('mx-auto w-full max-w-[1200px] px-[clamp(20px,4vw,48px)]', className)}>
      {children}
    </div>
  )
}
