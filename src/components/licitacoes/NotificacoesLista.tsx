'use client'

// 2.089 · Lista da central de notificações com as ações de quem recebeu: abrir (marca como lida),
// marcar como lida ou não lida, arquivar e desarquivar, e marcar todas como lidas.
// A regra do banco (0068) só deixa mudar as próprias e só a leitura e o arquivamento.
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, ArchiveRestore, Check, CircleDot } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { comNovaTentativa } from '@/lib/licitacaoSessao'
import {
  EVENTO_NOTIFICACOES, ROTULO_TIPO, linkSeguro, mudancaPara, quandoChegou, salvarMudanca,
  type MudancaNotificacao, type Notificacao, type Visao,
} from '@/lib/licitacaoNotificacoes'


const VAZIO: Record<Visao, string> = {
  'nao-lidas': 'Nada novo por aqui. Quando o robô encontrar uma oportunidade nova, um prazo chegando ou uma alteração no que você acompanha, o aviso aparece aqui.',
  todas: 'Nenhuma notificação ainda.',
  arquivadas: 'Nenhuma notificação arquivada.',
}

export function NotificacoesLista({ itens, visao, naoLidas, arquivadas = 0, limite }: {
  itens: Notificacao[]; visao: Visao; naoLidas: number; arquivadas?: number; limite: number | null
}) {
  const router = useRouter()
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const agora = new Date()

  async function mudar(alvo: string[] | 'todas', mudanca: MudancaNotificacao): Promise<boolean> {
    setErro(null)
    const { error } = await comNovaTentativa(() => salvarMudanca(supabase, alvo, mudanca))
    if (error) { setErro('Não foi possível salvar. Tente de novo.'); return false }
    window.dispatchEvent(new Event(EVENTO_NOTIFICACOES))
    return true
  }
  const agir = (alvo: string[] | 'todas', mudanca: MudancaNotificacao) => iniciar(async () => { if (await mudar(alvo, mudanca)) router.refresh() })

  function abrir(n: Notificacao, link: string) {
    iniciar(async () => {
      if (!n.lida_em) await mudar([n.id], mudancaPara('lida', n))
      router.push(link)
    })
  }

  return <section aria-busy={pendente} className="space-y-3">
    {erro && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-200">{erro}</p>}
    {visao !== 'arquivadas' && naoLidas > 0 && <div className="flex justify-end">
      <button type="button" disabled={pendente} onClick={() => agir('todas', mudancaPara('lida', { lida_em: null }))}
        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50">
        <Check aria-hidden className="h-4 w-4" /> Marcar todas como lidas
      </button>
    </div>}
    {!itens.length
      ? <p className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 text-sm text-zinc-400">
          {visao === 'todas' && arquivadas > 0 ? 'Nenhuma notificação fora das arquivadas.' : VAZIO[visao]}</p>
      : <ul className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
          {itens.map(n => {
            const link = linkSeguro(n.link)
            const naoLida = !n.lida_em && !n.arquivada_em
            return <li key={n.id} className={`flex gap-3 p-4 ${naoLida ? 'bg-zinc-800/40' : ''}`}>
              <span className="mt-1.5 w-2 shrink-0" aria-hidden>{naoLida && <CircleDot className="h-2 w-2 fill-[#FF5A1F] text-[#FF5A1F]" />}</span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs text-zinc-400">
                  {ROTULO_TIPO[n.tipo] ?? 'Aviso'} · <time dateTime={n.criada_em}>{quandoChegou(n.criada_em, agora)}</time>
                  {naoLida && <span className="sr-only"> · não lida</span>}
                </p>
                {link
                  ? <a href={link} onClick={e => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); abrir(n, link) } }}
                      className={`block text-sm hover:underline ${naoLida ? 'font-medium text-white' : 'text-zinc-200'}`}>{n.titulo}</a>
                  : <p className={`text-sm ${naoLida ? 'font-medium text-white' : 'text-zinc-200'}`}>{n.titulo}</p>}
                {n.texto && <p className="whitespace-pre-line text-sm text-zinc-400">{n.texto}</p>}
              </div>
              <div className="flex shrink-0 items-start gap-1">
                {!n.arquivada_em && <button type="button" disabled={pendente} title={n.lida_em ? 'Marcar como não lida' : 'Marcar como lida'}
                  onClick={() => agir([n.id], mudancaPara(n.lida_em ? 'nao-lida' : 'lida', n))}
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-50">
                  {n.lida_em ? <CircleDot aria-hidden className="h-4 w-4" /> : <Check aria-hidden className="h-4 w-4" />}
                  <span className="sr-only">{n.lida_em ? 'Marcar como não lida' : 'Marcar como lida'}: {n.titulo}</span>
                </button>}
                <button type="button" disabled={pendente} title={n.arquivada_em ? 'Desarquivar' : 'Arquivar'}
                  onClick={() => agir([n.id], mudancaPara(n.arquivada_em ? 'desarquivar' : 'arquivar', n))}
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-50">
                  {n.arquivada_em ? <ArchiveRestore aria-hidden className="h-4 w-4" /> : <Archive aria-hidden className="h-4 w-4" />}
                  <span className="sr-only">{n.arquivada_em ? 'Desarquivar' : 'Arquivar'}: {n.titulo}</span>
                </button>
              </div>
            </li>
          })}
        </ul>}
    {limite && <p className="text-xs text-zinc-500">Mostrando as {limite} mais recentes.</p>}
  </section>
}
