'use client'

import { Crosshair, Trash2 } from 'lucide-react'
import { Btn, Modal } from '@/components/ui'
import { cn } from '@/lib/utils'
import { GRUPOS, LADO_MINIMO_FOTO, LIMITES, fotoPequena, urlFotoSite, type FotoSite, type Grupo } from '@/lib/siteObras'
import { Campo, campo } from './comum'

// Ajuste de uma foto (6.01): descrição (texto alternativo) e enquadramento.
// O enquadramento é o ponto da foto que fica visível quando o site corta a foto
// (CSS object-position): clique na foto inteira e veja os cortes ao lado.

const CORTES_CAPA = [
  { rotulo: 'Computador', proporcao: '16 / 9', largura: 'w-56' },
  { rotulo: 'Cartão e home', proporcao: '4 / 5', largura: 'w-28' },
  { rotulo: 'Celular', proporcao: '9 / 19', largura: 'w-20' },
]
const CORTES_GALERIA = [{ rotulo: 'Como aparece na galeria', proporcao: '4 / 5', largura: 'w-36' }]

/** Corte de prévia com o enquadramento atual. */
export function Corte({ foto, proporcao, className }: { foto: FotoSite; proporcao: string; className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg bg-white/5', className)} style={{ aspectRatio: proporcao }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- prévia do admin, tamanho original de propósito */}
      <img
        src={urlFotoSite(foto.src)}
        alt=""
        className="absolute inset-0 size-full object-cover"
        style={{ objectPosition: foto.posicao ?? '50% 50%' }}
      />
    </div>
  )
}

/** "40% 60%" → [40, 60]; "center 75%" → [50, 75]. */
function pontoDe(posicao?: string): [number, number] {
  const partes = (posicao ?? 'center center').split(/\s+/)
  const v = (s: string | undefined) => (s === undefined || s === 'center' ? 50 : Number.parseFloat(s) || 50)
  return [v(partes[0]), v(partes[1] ?? partes[0])]
}

export function EditorFoto({
  foto,
  tipo,
  grupo,
  onChange,
  onClose,
  onRemover,
  onUsarComoCapa,
  onMover,
}: {
  foto: FotoSite
  tipo: 'capa' | 'galeria'
  grupo?: Grupo
  onChange: (f: FotoSite) => void
  onClose: () => void
  onRemover: () => void
  onUsarComoCapa?: () => void
  onMover?: (g: Grupo) => void
}) {
  const [x, y] = pontoDe(foto.posicao)
  const cortes = tipo === 'capa' ? CORTES_CAPA : CORTES_GALERIA

  const limitar = (v: number) => Math.round(Math.min(100, Math.max(0, v)))
  const pontoPara = (px: number, py: number) => onChange({ ...foto, posicao: `${limitar(px)}% ${limitar(py)}%` })

  function marcar(e: React.MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    pontoPara(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
  }

  // Setas movem o ponto de 5 em 5% (quem não usa mouse também enquadra)
  function teclas(e: React.KeyboardEvent<HTMLDivElement>) {
    const passo: Record<string, [number, number]> = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }
    const d = passo[e.key]
    if (!d) return
    e.preventDefault()
    pontoPara(x + d[0], y + d[1])
  }

  function centralizar() {
    const resto = { ...foto }
    delete resto.posicao
    onChange(resto)
  }

  return (
    <Modal
      title={tipo === 'capa' ? 'Foto de capa' : 'Foto da galeria'}
      subtitle="Clique na foto no ponto que não pode ficar de fora do corte"
      onClose={onClose}
      width="max-w-4xl"
      footer={
        <>
          <Btn variant="danger" onClick={onRemover}>
            <Trash2 size={13} /> {tipo === 'capa' ? 'Tirar a capa' : 'Remover da obra'}
          </Btn>
          {onUsarComoCapa && <Btn onClick={onUsarComoCapa}>Usar como capa</Btn>}
          <Btn variant="primary" size="md" onClick={onClose}>
            Pronto
          </Btn>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[1fr_auto]">
        {/* items-start: a caixa clicável tem a altura da foto, não a da coluna dos cortes */}
        <div className="flex items-start justify-center rounded-xl bg-black/40 p-2">
          {/* A caixa abraça a foto: o clique vira porcentagem da própria foto */}
          <div
            role="button"
            tabIndex={0}
            aria-label={`Ponto do enquadramento: ${x}% na horizontal, ${y}% na vertical. Clique na foto ou use as setas para mudar.`}
            className="relative inline-block cursor-crosshair focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
            onClick={marcar}
            onKeyDown={teclas}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- foto inteira para marcar o ponto */}
            <img src={urlFotoSite(foto.src)} alt={foto.alt} className="block max-h-[50vh] max-w-full select-none" draggable={false} />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.6)]"
              style={{ left: `${x}%`, top: `${y}%` }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3 md:flex-col md:items-start">
          {cortes.map(c => (
            <div key={c.rotulo}>
              <p className="mb-1 text-[11px] text-white/40">{c.rotulo}</p>
              <Corte foto={foto} proporcao={c.proporcao} className={c.largura} />
            </div>
          ))}
          <Btn onClick={centralizar} disabled={!foto.posicao}>
            <Crosshair size={13} /> Centralizar
          </Btn>
        </div>
      </div>

      {fotoPequena(foto) && (
        <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-xs leading-relaxed text-amber-200/80">
          Foto com {Math.max(foto.largura, foto.altura)} px no lado maior: no site pode ficar sem nitidez. O ideal é{' '}
          {LADO_MINIMO_FOTO} px ou mais, enviada direto do celular ou da câmera (o WhatsApp reduz a foto).
        </p>
      )}

      <Campo
        rotulo="Descrição da foto"
        dica="Para quem usa leitor de tela e para o Google. Diga o que aparece, ex.: Depois: cozinha com bancada de quartzo branco."
        contador={{ atual: foto.alt.length, max: LIMITES.alt }}
      >
        <textarea
          className={cn(campo, 'min-h-16')}
          value={foto.alt}
          maxLength={LIMITES.alt}
          onChange={e => onChange({ ...foto, alt: e.target.value })}
        />
      </Campo>

      {onMover && grupo && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-white/50">
          Mover para:
          {GRUPOS.filter(g => g.id !== grupo).map(g => (
            <Btn key={g.id} onClick={() => onMover(g.id)}>
              {g.rotulo}
            </Btn>
          ))}
        </div>
      )}
    </Modal>
  )
}
