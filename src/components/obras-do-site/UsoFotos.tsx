'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Btn, Modal } from '@/components/ui'
import { tamanhoLegivel } from '@/lib/obraDocumentos'
import { apagarArquivosSite, haAlteracaoNaoPublicada, type EstadoSite, type UsoFotosSite } from '@/services/siteObrasService'
import { useAgora } from './comum'

// Espaço das fotos do site (decisão de 14/12/2026: guardar só o pedido, com o
// espaço visível e limpeza "como o celular faz").
// Foto solta = arquivo que nenhuma obra usa mais (foto trocada ou removida, obra
// apagada, envio sem salvar). Só dá para limpar com o site em dia e uns minutos
// depois da publicação: antes disso, o site no ar ainda pode mostrar a foto.

const ESPERA_DEPOIS_DE_PUBLICAR_MIN = 15

export function UsoFotos({
  uso,
  estado,
  onLimpo,
}: {
  uso: UsoFotosSite | null
  estado: EstadoSite | null
  onLimpo: () => void
}) {
  const [confirmar, setConfirmar] = useState(false)
  const [apagando, setApagando] = useState(false)
  const agora = useAgora()
  if (!uso) return null

  const pedida = estado?.publicacao_pedida_em ? new Date(estado.publicacao_pedida_em).getTime() : 0
  // Sem a hora (agora = 0) conta como esperando: o botão só libera com certeza
  const esperando = !agora || agora - pedida < ESPERA_DEPOIS_DE_PUBLICAR_MIN * 60_000
  const pendente = haAlteracaoNaoPublicada(estado)
  const podeLimpar = uso.soltas.length > 0 && !pendente && !esperando

  async function limpar() {
    setApagando(true)
    const erro = await apagarArquivosSite(uso!.soltas)
    setApagando(false)
    setConfirmar(false)
    if (erro) {
      toast.error(`Não foi possível apagar: ${erro}`)
      return
    }
    toast.success(`${uso!.soltas.length} ${uso!.soltas.length === 1 ? 'foto solta apagada' : 'fotos soltas apagadas'}`)
    onLimpo()
  }

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-white">Espaço das fotos</h2>
          <p className="mt-0.5 text-xs text-white/45">
            Fotos enviadas por aqui: {tamanhoLegivel(uso.bytes)} em {uso.arquivos} {uso.arquivos === 1 ? 'arquivo' : 'arquivos'}{' '}
            (as fotos antigas da Magari ficam junto com o código do site).
          </p>
          {uso.soltas.length > 0 ? (
            <p className="mt-2 text-xs text-white/70">
              {uso.soltas.length} {uso.soltas.length === 1 ? 'foto solta' : 'fotos soltas'} ({tamanhoLegivel(uso.soltas_bytes)}): fotos
              trocadas, removidas ou de obras apagadas, que nenhuma obra usa mais.
              {!podeLimpar &&
                (pendente
                  ? ' Publique o site antes de limpar: o site no ar ainda pode mostrar alguma delas.'
                  : ` Espere ${ESPERA_DEPOIS_DE_PUBLICAR_MIN} minutos depois de publicar para limpar.`)}
            </p>
          ) : (
            <p className="mt-2 text-xs text-white/35">Nenhuma foto solta.</p>
          )}
        </div>
        {uso.soltas.length > 0 && (
          <Btn variant="danger" onClick={() => setConfirmar(true)} disabled={!podeLimpar}>
            <Trash2 size={13} /> Apagar fotos soltas
          </Btn>
        )}
      </div>

      {confirmar && (
        <Modal
          title="Apagar as fotos soltas?"
          subtitle="Não dá para desfazer"
          onClose={() => !apagando && setConfirmar(false)}
          footer={
            <>
              <Btn onClick={() => setConfirmar(false)} disabled={apagando}>
                Cancelar
              </Btn>
              <Btn variant="danger" size="md" onClick={limpar} disabled={apagando}>
                {apagando ? 'Apagando...' : `Apagar ${uso.soltas.length}`}
              </Btn>
            </>
          }
        >
          <p className="text-sm text-white/70">
            Vão ser apagadas {uso.soltas.length} {uso.soltas.length === 1 ? 'foto' : 'fotos'} ({tamanhoLegivel(uso.soltas_bytes)}) que
            nenhuma obra usa. As fotos das obras não são tocadas.
          </p>
        </Modal>
      )}
    </section>
  )
}
