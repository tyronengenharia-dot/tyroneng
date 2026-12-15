'use client'

import { useEffect, useState } from 'react'
import { BellRing, Loader2, Share, Smartphone } from 'lucide-react'
import { desligar, ligar, situacao, testar, type SituacaoPush } from '@/lib/painel/pushCliente'
import { cn } from '@/lib/utils'

type Estado = SituacaoPush | 'carregando'

/** Notificações neste aparelho (item 5.06). `chave`: chave pública VAPID; nula = ainda não configurado. */
export function AvisosCelular({ chave, equipe }: { chave: string | null; equipe: boolean }) {
  const [estado, setEstado] = useState<Estado>('carregando')
  const [ocupado, setOcupado] = useState<null | 'ligar' | 'desligar' | 'testar'>(null)
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

  useEffect(() => {
    if (!chave || equipe) return
    situacao()
      .then(setEstado)
      .catch(() => setEstado('sem-suporte'))
  }, [chave, equipe])

  if (!chave) return null

  async function acao(tipo: 'ligar' | 'desligar' | 'testar') {
    setOcupado(tipo)
    setMsg(null)
    try {
      if (tipo === 'ligar') {
        const r = await ligar(chave!)
        setEstado(r.situacao)
        if (r.erro) setMsg({ tipo: 'erro', texto: r.erro })
        else if (r.situacao === 'ligado') {
          const t = await testar()
          setMsg(t.erro ? { tipo: 'erro', texto: t.erro } : { tipo: 'ok', texto: 'Pronto. Enviamos uma notificação de teste para este aparelho.' })
        }
      } else if (tipo === 'desligar') {
        const r = await desligar()
        if (r.erro) setMsg({ tipo: 'erro', texto: r.erro })
        else setEstado('desligado')
      } else {
        const r = await testar()
        setMsg(r.erro ? { tipo: 'erro', texto: r.erro } : { tipo: 'ok', texto: 'Notificação de teste enviada. Ela chega em alguns segundos.' })
        if (r.erro?.includes('Ligue de novo')) setEstado('desligado')
      }
    } catch {
      setMsg({ tipo: 'erro', texto: 'Não foi possível agora. Tente de novo.' })
    } finally {
      setOcupado(null)
    }
  }

  const botao = 'inline-flex min-h-11 items-center justify-center gap-2 px-5 text-[12px] uppercase tracking-[0.16em] disabled:opacity-60'

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-4">
        <span className="mt-0.5 grid size-10 flex-none place-items-center bg-papel ring-1 ring-concreto">
          {estado === 'ligado' ? <BellRing aria-hidden="true" className="size-5" strokeWidth={1.5} /> : <Smartphone aria-hidden="true" className="size-5 text-cinza" strokeWidth={1.5} />}
        </span>
        <div className="min-w-0">
          <p className="text-[17px]">
            {equipe ? 'Notificações no celular' : estado === 'ligado' ? 'Notificações ligadas neste aparelho' : 'Notificações neste aparelho'}
          </p>
          <div className="mt-1 text-sm leading-relaxed text-aco">
            {equipe ? (
              <p>Visualização da equipe: cada pessoa que acompanha a obra liga no próprio celular, por aqui.</p>
            ) : estado === 'carregando' ? (
              <p className="flex items-center gap-2 text-cinza">
                <Loader2 aria-hidden="true" className="size-3.5 animate-spin" /> Verificando este aparelho…
              </p>
            ) : estado === 'ligado' ? (
              <p>Decisão nova chega na hora; diário e medições, assim que saírem. Só das 8h às 21h.</p>
            ) : estado === 'desligado' ? (
              <p>Receba um aviso no celular quando surgir uma decisão, um registro no diário ou uma medição. A notificação mostra só o assunto, sem valores.</p>
            ) : estado === 'negado' ? (
              <p>
                As notificações estão bloqueadas para o Obra Aberta neste aparelho. Para liberar, abra os ajustes do celular (ou do navegador), procure
                Obra Aberta e permita notificações. Depois volte aqui.
              </p>
            ) : estado === 'instalar-ios' ? (
              <p>
                No iPhone, as notificações funcionam com o Obra Aberta na tela de início. Toque em{' '}
                <Share aria-label="Compartilhar" className="inline size-4 -translate-y-0.5" strokeWidth={1.6} />, depois em{' '}
                <strong className="font-medium text-grafite">Adicionar à Tela de Início</strong>, abra o app por lá e volte aqui.
              </p>
            ) : (
              <p>Este navegador não recebe notificações. No Android, use o Chrome; no iPhone, o app instalado na tela de início (iOS 16.4 ou mais novo).</p>
            )}
          </div>
          {msg && (
            <p role={msg.tipo === 'erro' ? 'alert' : 'status'} className={cn('mt-2 text-sm', msg.tipo === 'erro' ? 'text-atraso-texto' : 'text-ok-texto')}>
              {msg.texto}
            </p>
          )}
        </div>
      </div>

      {!equipe && (estado === 'desligado' || estado === 'ligado') && (
        <div className="flex flex-none flex-col gap-2 sm:items-end">
          {estado === 'desligado' ? (
            <button onClick={() => acao('ligar')} disabled={!!ocupado} className={cn(botao, 'bg-grafite text-papel hover:bg-aco')}>
              {ocupado === 'ligar' && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              Ligar notificações
            </button>
          ) : (
            <>
              <button onClick={() => acao('testar')} disabled={!!ocupado} className={cn(botao, 'border border-grafite hover:bg-grafite hover:text-papel')}>
                {ocupado === 'testar' && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
                Enviar teste
              </button>
              <button onClick={() => acao('desligar')} disabled={!!ocupado} className={cn(botao, 'text-aco hover:text-grafite')}>
                {ocupado === 'desligar' && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
                Desligar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
