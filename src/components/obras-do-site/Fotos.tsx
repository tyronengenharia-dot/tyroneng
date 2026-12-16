'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, ImagePlus, ImageUp, SlidersHorizontal } from 'lucide-react'
import { Btn } from '@/components/ui'
import { cn } from '@/lib/utils'
import { MAX_FOTOS_GRUPO, fotoPequena, urlFotoSite, type FotoSite, type GRUPOS } from '@/lib/siteObras'

// Capa e galeria (antes, durante, depois) de uma obra do site (6.01).
// As miniaturas mostram o corte como no site (4:5 na galeria).

/** Miniatura com o enquadramento escolhido (imagem reduzida pelo next/image). */
export function Miniatura({
  foto,
  proporcao,
  sizes,
  className,
}: {
  foto: FotoSite
  proporcao: string
  sizes: string
  className?: string
}) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg bg-white/5', className)} style={{ aspectRatio: proporcao }}>
      <Image
        src={urlFotoSite(foto.src)}
        alt=""
        fill
        sizes={sizes}
        className="object-cover"
        style={{ objectPosition: foto.posicao ?? '50% 50%' }}
      />
    </div>
  )
}

/**
 * Área que aceita fotos arrastadas e guarda a entrada de arquivo escondida.
 * Quem usa abre a escolha de arquivos com `entrada.current?.click()` num clique.
 */
function AreaDeEnvio({
  entrada,
  multiplas,
  enviando,
  onEnviar,
  children,
  className,
}: {
  entrada: React.RefObject<HTMLInputElement | null>
  multiplas: boolean
  enviando: boolean
  onEnviar: (arquivos: File[]) => void
  children: React.ReactNode
  className?: string
}) {
  const [arrastando, setArrastando] = useState(false)

  return (
    <div
      className={cn('rounded-xl transition-colors', arrastando && 'bg-white/[0.06] outline-1 outline-dashed outline-white/30', className)}
      onDragOver={e => {
        if (enviando) return
        e.preventDefault()
        setArrastando(true)
      }}
      onDragLeave={() => setArrastando(false)}
      onDrop={e => {
        e.preventDefault()
        setArrastando(false)
        if (enviando) return
        const arquivos = [...e.dataTransfer.files].filter(f => f.type.startsWith('image/'))
        if (arquivos.length) onEnviar(multiplas ? arquivos : arquivos.slice(0, 1))
      }}
    >
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        multiple={multiplas}
        className="hidden"
        onChange={e => {
          const arquivos = [...(e.target.files ?? [])]
          e.target.value = '' // permite escolher a mesma foto de novo
          if (arquivos.length) onEnviar(arquivos)
        }}
      />
      {children}
    </div>
  )
}

export function CapaObra({
  capa,
  enviando,
  onEnviar,
  onAbrir,
}: {
  capa: FotoSite | null
  enviando: boolean
  onEnviar: (arquivos: File[]) => void
  onAbrir: () => void
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const abrir = () => entrada.current?.click()
  return (
    <AreaDeEnvio entrada={entrada} multiplas={false} enviando={enviando} onEnviar={onEnviar}>
      {capa ? (
          <div className="flex flex-wrap items-end gap-4">
            <button type="button" onClick={onAbrir} className="text-left" title="Ajustar enquadramento e descrição">
              <span className="mb-1 block text-[11px] text-white/40">Computador</span>
              <Miniatura foto={capa} proporcao="16 / 9" sizes="320px" className="w-72 sm:w-80" />
            </button>
            <button type="button" onClick={onAbrir} className="text-left" title="Ajustar enquadramento e descrição">
              <span className="mb-1 block text-[11px] text-white/40">Celular</span>
              <Miniatura foto={capa} proporcao="9 / 19" sizes="90px" className="w-[85px]" />
            </button>
            <div className="flex flex-col gap-2">
              {fotoPequena(capa) && (
                <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] text-amber-200">baixa resolução</span>
              )}
              <Btn onClick={onAbrir}>
                <SlidersHorizontal size={13} /> Ajustar
              </Btn>
              <Btn onClick={abrir} disabled={enviando}>
                <ImageUp size={13} /> Trocar
              </Btn>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={abrir}
            disabled={enviando}
            className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-white/15 px-6 py-10 text-sm text-white/50 transition-colors hover:border-white/30 hover:text-white/80 disabled:opacity-50"
          >
            <ImagePlus size={22} />
            <span>{enviando ? 'Enviando...' : 'Enviar a foto de capa (ou arraste para cá)'}</span>
            <span className="text-[11px] text-white/30">Obra pronta, de preferência horizontal, com 2000 px ou mais</span>
          </button>
        )}
    </AreaDeEnvio>
  )
}

export function GrupoFotos({
  grupo,
  fotos,
  enviando,
  onEnviar,
  onAbrir,
  onMover,
}: {
  grupo: (typeof GRUPOS)[number]
  fotos: FotoSite[]
  enviando: boolean
  onEnviar: (arquivos: File[]) => void
  onAbrir: (i: number) => void
  onMover: (i: number, delta: -1 | 1) => void
}) {
  const cheio = fotos.length >= MAX_FOTOS_GRUPO
  const entrada = useRef<HTMLInputElement>(null)
  const abrir = () => entrada.current?.click()
  return (
    <AreaDeEnvio entrada={entrada} multiplas enviando={enviando || cheio} onEnviar={onEnviar} className="p-1">
        <div>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium text-white/85">
              {grupo.rotulo}{' '}
              <span className="text-xs font-normal text-white/35">
                · {fotos.length} {fotos.length === 1 ? 'foto' : 'fotos'} · ideal: {grupo.dica}
              </span>
            </p>
            <Btn onClick={abrir} disabled={enviando || cheio}>
              <ImagePlus size={13} /> Adicionar fotos
            </Btn>
          </div>
          {fotos.length === 0 ? (
            <button
              type="button"
              onClick={abrir}
              disabled={enviando}
              className="w-full rounded-xl border border-dashed border-white/10 px-4 py-6 text-xs text-white/35 transition-colors hover:border-white/25 hover:text-white/60"
            >
              Nenhuma foto. Clique ou arraste fotos para cá.
            </button>
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {fotos.map((f, i) => (
                <li key={`${i}-${f.src}`} className="group">
                  <button
                    type="button"
                    onClick={() => onAbrir(i)}
                    className="relative block w-full focus-visible:outline-2 focus-visible:outline-white/50"
                    title={f.alt || 'Sem descrição'}
                  >
                    <Miniatura foto={f} proporcao="4 / 5" sizes="160px" />
                    <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 text-[10px] tabular-nums text-white/80">
                      {i + 1}
                    </span>
                    {fotoPequena(f) && (
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-500/80 px-1.5 text-[10px] text-black">
                        baixa resolução
                      </span>
                    )}
                    {!f.alt.trim() && (
                      <span className="absolute right-1.5 top-1.5 rounded bg-red-500/80 px-1.5 text-[10px] text-white">sem descrição</span>
                    )}
                  </button>
                  <div className="mt-1 flex justify-between opacity-60 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => onMover(i, -1)}
                      disabled={i === 0}
                      aria-label={`Mover a foto ${i + 1} para a esquerda`}
                      className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white disabled:invisible"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMover(i, 1)}
                      disabled={i === fotos.length - 1}
                      aria-label={`Mover a foto ${i + 1} para a direita`}
                      className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white disabled:invisible"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
    </AreaDeEnvio>
  )
}
