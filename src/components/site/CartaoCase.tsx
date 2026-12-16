import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { Case } from '@/content/cases'
import { cn } from '@/lib/utils'
import { FotoFundo } from './FotoFundo'
import { Valor } from './Pendente'

// Cartão de obra no portfólio: foto, categoria e a ficha numérica (prazo
// previsto → realizado, aditivos, área). Brief: "obra boa mostra número".
export function CartaoCase({ c, grande }: { c: Case; grande?: boolean }) {
  return (
    <article className="group relative">
      <div
        className={cn(
          'relative overflow-hidden bg-grafite-2',
          grande ? 'aspect-[4/5] sm:aspect-[16/9]' : 'aspect-[4/5]',
        )}
      >
        <div className="absolute inset-0 transition-transform duration-[1.4s] ease-out group-hover:scale-[1.03]">
          <FotoFundo
            foto={c.foto}
            veu="nenhum"
            sizes={grande ? '(min-width: 1280px) 1200px, 100vw' : '(min-width: 1024px) 600px, 100vw'}
          />
        </div>
      </div>
      <div className="mt-7 flex items-start justify-between gap-6">
        <div>
          <p className="sobrelinha text-[11px] text-aco">
            {c.categoria} · {c.cidade} · {c.ano}
          </p>
          <h3
            className={cn(
              'mt-3 font-extralight tracking-[-0.03em]',
              grande ? 'text-[clamp(34px,4vw,60px)]' : 'text-[clamp(28px,2.8vw,40px)]',
            )}
          >
            {/* o link cobre o cartão inteiro */}
            <Link
              href={`/obras/${c.slug}`}
              className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-grafite"
            >
              {c.nome}
            </Link>
          </h3>
        </div>
        <ArrowUpRight
          aria-hidden="true"
          className="mt-8 size-8 flex-none transition-transform duration-500 group-hover:-translate-y-1.5 group-hover:translate-x-1.5"
          strokeWidth={1}
        />
      </div>
      <dl className="mt-6 grid grid-cols-3 gap-6 border-t border-grafite/20 pt-5">
        <div>
          <dt className="sobrelinha text-[10px] text-aco">Prazo</dt>
          <dd className="mt-2 font-light">
            <Valor v={c.prazoPrevisto} /> → <Valor v={c.prazoRealizado} />
          </dd>
        </div>
        <div>
          <dt className="sobrelinha text-[10px] text-aco">Aditivos</dt>
          <dd className="mt-2 font-light">
            <Valor v={c.aditivosPct} />
          </dd>
        </div>
        <div>
          <dt className="sobrelinha text-[10px] text-aco">Área</dt>
          <dd className="mt-2 font-light">
            <Valor v={c.areaM2} /> m²
          </dd>
        </div>
      </dl>
    </article>
  )
}
