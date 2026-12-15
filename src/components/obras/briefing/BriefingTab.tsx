'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabaseClient'
import { Btn, LoadingSpinner } from '@/components/ui'
import { cn } from '@/lib/utils'
import { SECOES, diagnostico, pergunta, progresso, respostaTexto, visivel, type Respostas } from '@/lib/briefing'

// Aba "Briefing" da obra (item 5.07, migration 0066). A equipe libera o
// questionário padrão; o cliente responde no painel (/painel/obra/<id>/briefing);
// aqui a equipe acompanha o progresso, lê o diagnóstico de projetos e documentos
// e vê todas as respostas. As perguntas ficam em src/lib/briefing.ts.

type Props = { obra_id: string }

type Linha = {
  obra_id: string
  versao: number
  respostas: Respostas
  liberado_em: string
  enviado_em: string | null
  enviado_por_nome: string | null
  atualizado_em: string | null
  atualizado_por_nome: string | null
}

function quando(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
}

function Bloco({ titulo, sub, acao, children }: { titulo: string; sub?: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-white">{titulo}</p>
          {sub && <p className="mt-0.5 max-w-2xl text-xs text-white/35">{sub}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  )
}

const COLUNAS = [
  { chave: 'tem', titulo: 'Já tem', cor: 'text-emerald-300', borda: 'border-emerald-400/20' },
  { chave: 'caminho', titulo: 'Em andamento', cor: 'text-sky-300', borda: 'border-sky-400/20' },
  { chave: 'falta', titulo: 'Cliente vai providenciar', cor: 'text-amber-200', borda: 'border-amber-400/20' },
  { chave: 'oportunidade', titulo: 'Quer apoio / não sabe', cor: 'text-orange-300', borda: 'border-orange-400/30' },
  { chave: 'fora', titulo: 'Não se aplica', cor: 'text-white/40', borda: 'border-white/10' },
  { chave: 'semResposta', titulo: 'Sem resposta', cor: 'text-white/40', borda: 'border-white/10' },
] as const

export function BriefingTab({ obra_id }: Props) {
  const [carregando, setCarregando] = useState(true)
  const [semMigracao, setSemMigracao] = useState(false)
  const [b, setB] = useState<Linha | null>(null)
  const [painelAtivo, setPainelAtivo] = useState(false)
  const [acessos, setAcessos] = useState(0)

  const carregar = useCallback(async () => {
    const [r, p, a] = await Promise.all([
      supabase.from('obra_briefing').select('*').eq('obra_id', obra_id).maybeSingle(),
      supabase.from('obra_painel').select('ativo').eq('obra_id', obra_id).maybeSingle(),
      supabase.from('obra_acessos').select('id', { count: 'exact', head: true }).eq('obra_id', obra_id).eq('ativo', true),
    ])
    if (r.error && (r.error.code === 'PGRST205' || r.error.code === '42P01')) {
      setSemMigracao(true)
      setCarregando(false)
      return
    }
    if (r.error) {
      console.error('[briefing] ler', r.error)
      toast.error(`Não foi possível ler o briefing (${r.error.code})`)
    }
    setB((r.data as Linha | null) ?? null)
    setPainelAtivo(!!p.data?.ativo)
    setAcessos(a.count ?? 0)
    setCarregando(false)
  }, [obra_id])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial da aba (busca no banco e preenche o estado)
    carregar()
  }, [carregar])

  if (carregando) return <LoadingSpinner />

  if (semMigracao) {
    return (
      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-6">
        <p className="text-sm font-semibold text-amber-200">Briefing do cliente: falta aplicar uma migration no banco</p>
        <p className="mt-2 text-sm text-amber-200/70">
          Aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/0066_obra_briefing.sql</code> no SQL Editor do Supabase e
          recarregue esta página.
        </p>
      </div>
    )
  }

  async function liberar() {
    const { error } = await supabase.from('obra_briefing').insert({ obra_id })
    if (error) {
      console.error('[briefing] liberar', error)
      return toast.error(`Não foi possível liberar (${error.code})`)
    }
    toast.success('Briefing liberado no painel do cliente')
    carregar()
  }

  async function remover() {
    const tem = b && Object.keys(b.respostas ?? {}).length > 0
    if (!confirm(tem ? 'Remover o briefing APAGA todas as respostas do cliente. Continuar?' : 'Remover o briefing desta obra?')) return
    const { error } = await supabase.from('obra_briefing').delete().eq('obra_id', obra_id)
    if (error) {
      console.error('[briefing] remover', error)
      return toast.error(`Não foi possível remover (${error.code})`)
    }
    toast.success('Briefing removido')
    carregar()
  }

  const avisoAcesso =
    !painelAtivo || acessos === 0 ? (
      <p className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-200/80">
        Para o cliente responder, {!painelAtivo ? 'ligue o painel' : ''}
        {!painelAtivo && acessos === 0 ? ' e ' : ''}
        {acessos === 0 ? 'cadastre o e-mail dele' : ''} na aba <strong>Obra Aberta</strong>. A equipe já consegue preencher pelo botão &ldquo;Abrir no
        painel&rdquo;.
      </p>
    ) : null

  if (!b) {
    return (
      <Bloco
        titulo="Briefing do cliente"
        sub="Questionário padrão da Tyron para o primeiro atendimento, focado em construir: a obra e o local, prazos, aviso de custo médio, documentos, projetos (em que pé está cada um e se há interesse em fazer), o que fica com o cliente em materiais e mão de obra, e o que mais a Tyron cuida."
      >
        {avisoAcesso}
        <p className="mb-4 max-w-2xl text-sm text-white/50">
          Ao liberar, o briefing aparece no painel do cliente com um cartão em destaque na tela inicial. Ele responde no próprio ritmo (tudo salva
          sozinho) e envia; você recebe um e-mail e as respostas ficam aqui.
        </p>
        <Btn variant="primary" onClick={liberar}>Liberar briefing</Btn>
      </Bloco>
    )
  }

  const r = b.respostas ?? {}
  const prog = progresso(r)
  const diag = diagnostico(r)
  const ajustadoDepois = b.enviado_em && b.atualizado_em && new Date(b.atualizado_em).getTime() - new Date(b.enviado_em).getTime() > 60_000
  const antigas = Object.keys(r).filter(k => !pergunta(k))
  const situacao = b.enviado_em ? 'Enviado' : prog.feitas ? 'Em preenchimento' : 'Aguardando o cliente'

  return (
    <div className="space-y-5">
      <Bloco
        titulo="Briefing do cliente"
        acao={
          <div className="flex flex-wrap gap-2">
            <Btn onClick={carregar}>Atualizar</Btn>
            <a
              href={`/painel/obra/${obra_id}/briefing`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-black transition-colors hover:bg-white/90"
            >
              Abrir no painel
            </a>
          </div>
        }
      >
        {avisoAcesso}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
            <p className="text-[11px] uppercase tracking-wider text-white/35">Situação</p>
            <p className={cn('mt-1 text-lg font-semibold', b.enviado_em ? 'text-emerald-300' : prog.feitas ? 'text-amber-200' : 'text-white/60')}>{situacao}</p>
            <p className="mt-1 text-xs text-white/35">
              {b.enviado_em ? `${quando(b.enviado_em)} · ${b.enviado_por_nome ?? '—'}` : `Liberado em ${quando(b.liberado_em)}`}
            </p>
            {ajustadoDepois && <p className="mt-1 text-xs text-amber-200/80">Ajustado depois do envio: {quando(b.atualizado_em)} · {b.atualizado_por_nome}</p>}
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
            <p className="text-[11px] uppercase tracking-wider text-white/35">Respondidas</p>
            <p className="mt-1 text-lg font-semibold text-white">
              {prog.feitas} <span className="text-sm font-normal text-white/40">de {prog.total}</span>
            </p>
            <div className="mt-2 h-1.5 rounded-full bg-white/10">
              <div className="h-full rounded-full bg-orange-400" style={{ width: `${prog.pct}%` }} />
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-black/20 p-4">
            <p className="text-[11px] uppercase tracking-wider text-white/35">Última gravação</p>
            <p className="mt-1 text-sm text-white">{quando(b.atualizado_em)}</p>
            <p className="mt-1 text-xs text-white/35">{b.atualizado_por_nome ?? 'ainda sem respostas'}</p>
          </div>
        </div>
      </Bloco>

      <Bloco
        titulo="Diagnóstico de projetos e documentos"
        sub="O que o cliente já tem, o que está a caminho, o que ele vai providenciar e onde ele quer apoio da Tyron. É a base do diagnóstico que vai para o cliente e da proposta."
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {COLUNAS.map(c => {
            const itens = diag[c.chave]
            if (!itens.length && (c.chave === 'fora' || c.chave === 'semResposta')) return null
            return (
              <div key={c.chave} className={cn('rounded-xl border bg-black/20 p-4', c.borda)}>
                <p className={cn('text-xs font-semibold uppercase tracking-wider', c.cor)}>
                  {c.titulo} · {itens.length}
                </p>
                {itens.length ? (
                  <ul className="mt-2 space-y-1.5 text-sm text-white/75">
                    {itens.map(i => (
                      <li key={i.id}>
                        {i.rotulo}
                        {(c.chave === 'oportunidade' || i.nota) && (
                          <span className="block text-xs text-white/35">
                            {c.chave === 'oportunidade' ? i.situacao : ''}
                            {c.chave === 'oportunidade' && i.nota ? ' · ' : ''}
                            {i.nota}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-white/30">Nenhum</p>
                )}
              </div>
            )
          })}
        </div>
      </Bloco>

      <Bloco titulo="Respostas" sub="Como o cliente respondeu, seção por seção. Perguntas escondidas pelas respostas (ex.: condomínio) não aparecem.">
        <div className="space-y-6">
          {SECOES.map(s => (
            <div key={s.id}>
              <p className="mb-2 border-b border-white/10 pb-1.5 text-xs font-semibold uppercase tracking-wider text-white/50">{s.titulo}</p>
              <dl className="divide-y divide-white/[0.05]">
                {s.perguntas
                  .filter(p => visivel(p, r))
                  .map(p => {
                    const t = respostaTexto(p, r[p.id])
                    return (
                      <div key={p.id} className="grid gap-1 py-2 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-6">
                        <dt className="text-sm text-white/45">{p.rotulo}</dt>
                        <dd className={cn('m-0 whitespace-pre-line break-words text-sm', t ? 'text-white/90' : 'text-white/20')}>
                          {t && /^https?:\/\//.test(t) ? (
                            <a href={t} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline underline-offset-2">
                              {t}
                            </a>
                          ) : (
                            (t ?? '—')
                          )}
                        </dd>
                      </div>
                    )
                  })}
              </dl>
            </div>
          ))}
          {antigas.length > 0 && (
            <div>
              <p className="mb-2 border-b border-white/10 pb-1.5 text-xs font-semibold uppercase tracking-wider text-white/50">Perguntas antigas</p>
              <dl className="divide-y divide-white/[0.05]">
                {antigas.map(k => (
                  <div key={k} className="grid gap-1 py-2 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-6">
                    <dt className="font-mono text-xs text-white/40">{k}</dt>
                    <dd className="m-0 break-words text-sm text-white/70">{JSON.stringify(r[k])}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </Bloco>

      <div className="flex justify-end">
        <Btn variant="danger" onClick={remover}>Remover briefing</Btn>
      </div>
    </div>
  )
}
