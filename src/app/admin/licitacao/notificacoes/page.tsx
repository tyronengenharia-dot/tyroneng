import Link from 'next/link'
import { Bell } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { faltaEstrutura } from '@/lib/licitacaoLeituras'
import {
  COLUNAS_NOTIFICACAO, ENDERECO_NOTIFICACOES, LIMITE_NOTIFICACOES, VISOES, lerVisao, type Notificacao,
} from '@/lib/licitacaoNotificacoes'
import { NotificacoesLista } from '@/components/licitacoes/NotificacoesLista'

// 2.089 · Central interna de notificações: o que o robô avisou a quem está logado, só dentro do sistema.
// Cada pessoa vê só as próprias (regra do banco, 0068); marcar como lida e arquivar ficam aqui.
export default async function NotificacoesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const visao = lerVisao((await searchParams).ver)
  const db = await createSupabaseServer()
  const contar = () => db.from('licitacao_notificacoes').select('id', { count: 'exact', head: true })
  let lista = db.from('licitacao_notificacoes').select(COLUNAS_NOTIFICACAO)
  lista = visao === 'arquivadas' ? lista.not('arquivada_em', 'is', null)
    : visao === 'nao-lidas' ? lista.is('lida_em', null).is('arquivada_em', null)
    : lista.is('arquivada_em', null)
  const [itens, naoLidas, arquivadas] = await Promise.all([
    lista.order('criada_em', { ascending: false }).order('id').limit(LIMITE_NOTIFICACOES),
    contar().is('lida_em', null).is('arquivada_em', null),
    contar().not('arquivada_em', 'is', null),
  ])
  const contagem: Record<string, number | null> = { 'nao-lidas': naoLidas.count, arquivadas: arquivadas.count }

  return <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-8">
    <header className="space-y-1">
      <h1 className="flex items-center gap-2 text-2xl font-semibold"><Bell aria-hidden className="h-5 w-5 text-zinc-400" /> Notificações</h1>
      <p className="text-sm text-zinc-400">
        Avisos da Central só para você, dentro do sistema: oportunidades novas, prazos próximos e alterações das que você acompanha.
      </p>
    </header>
    {itens.error
      ? <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950/50 p-4 text-sm text-amber-200">
          {faltaEstrutura(itens.error) ? 'Falta aplicar a migração 0068 no banco para ligar a central de notificações.' : 'Não foi possível ler as notificações.'}
        </p>
      : <>
          <nav aria-label="Quais notificações" className="flex gap-1 border-b border-zinc-800">
            {VISOES.map(v => {
              const atual = v.id === visao
              const n = contagem[v.id]
              return <Link key={v.id} href={v.id === 'nao-lidas' ? ENDERECO_NOTIFICACOES : `${ENDERECO_NOTIFICACOES}?ver=${v.id}`}
                aria-current={atual ? 'page' : undefined}
                className={`-mb-px border-b-2 px-3 py-2 text-sm ${atual ? 'border-[#FF5A1F] font-medium text-white' : 'border-transparent text-zinc-400 hover:text-white'}`}>
                {v.nome}{n ? <span className="ml-1.5 rounded-full bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-300">{n}</span> : null}
              </Link>
            })}
          </nav>
          <NotificacoesLista itens={(itens.data ?? []) as Notificacao[]} visao={visao} naoLidas={naoLidas.count ?? 0} arquivadas={arquivadas.count ?? 0}
            limite={(itens.data ?? []).length >= LIMITE_NOTIFICACOES ? LIMITE_NOTIFICACOES : null} />
        </>}
  </div>
}
