'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Btn, EmptyState, Input, KpiCard, LoadingSpinner, Modal, Select } from '@/components/ui'
import { cn } from '@/lib/utils'
import { PREMISSAS_PADRAO, rotuloMes } from '@/lib/viabilidade'
import {
  STATUS_EMPREENDIMENTO,
  TIPOS_EMPREENDIMENTO,
  criarEmpreendimento,
  dadosDasObras,
  listarEmpreendimentos,
  type DadosDaObra,
  type Empreendimento,
  type TipoEmpreendimento,
} from '@/services/empreendimentoService'
import { moedaCurta, pct, resultadoDe } from '@/components/empreendimentos/comum'

const mesAtual = () => new Date().toISOString().slice(0, 7)

function NovoEstudo({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<TipoEmpreendimento>('casas')
  const [local, setLocal] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function criar() {
    if (nome.trim().length < 2) { toast.error('Dê um nome ao empreendimento'); return }
    setSalvando(true)
    const r = await criarEmpreendimento({ nome: nome.trim(), tipo, local: local.trim() || null, premissas: PREMISSAS_PADRAO(mesAtual()) })
    setSalvando(false)
    if ('erro' in r) { toast.error(r.erro); return }
    router.push(`/admin/empreendimentos/${r.id}`)
  }

  return (
    <Modal
      title="Novo estudo"
      subtitle="Depois você preenche terreno, obra e vendas"
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn variant="primary" size="md" onClick={criar} disabled={salvando}>{salvando ? 'Criando...' : 'Criar e abrir'}</Btn>
        </>
      }
    >
      <Input label="Nome" required placeholder="Ex.: 4 casas na Vargem Grande" value={nome} onChange={e => setNome(e.target.value)} />
      <Select label="Tipo" value={tipo} onChange={e => setTipo(e.target.value as TipoEmpreendimento)} options={TIPOS_EMPREENDIMENTO} />
      <Input label="Local" placeholder="Bairro, cidade" value={local} onChange={e => setLocal(e.target.value)} />
    </Modal>
  )
}

export default function EmpreendimentosPage() {
  const [lista, setLista] = useState<Empreendimento[]>([])
  const [obras, setObras] = useState<Map<string, DadosDaObra>>(new Map())
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'sem-migracao' | 'erro'>('carregando')
  const [novo, setNovo] = useState(false)

  useEffect(() => {
    let ativo = true
    ;(async () => {
      const r = await listarEmpreendimentos()
      if (!ativo) return
      if (!r.ok) { setEstado(r.semMigracao ? 'sem-migracao' : 'erro'); return }
      const ids = [...new Set(r.dados.map(e => e.obra_id).filter((x): x is string => !!x))]
      const dados = await dadosDasObras(ids)
      if (!ativo) return
      setLista(r.dados)
      setObras(dados)
      setEstado('ok')
    })()
    return () => { ativo = false }
  }, [])

  const linhas = useMemo(
    () => lista.map(e => ({ e, r: resultadoDe(e, e.obra_id ? obras.get(e.obra_id) : null) })),
    [lista, obras],
  )
  const kpis = useMemo(() => {
    const vivos = linhas.filter(x => ['aprovado', 'em_obra', 'vendendo'].includes(x.e.status))
    return {
      estudos: linhas.filter(x => x.e.status === 'estudo').length,
      vivos: vivos.length,
      pico: vivos.reduce((a, x) => a + x.r.exposicaoMax, 0),
      lucro: vivos.reduce((a, x) => a + x.r.lucro, 0),
    }
  }, [linhas])

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Empreendimentos próprios</h1>
          <p className="text-sm text-gray-400">
            Estudo de viabilidade para construir com o caixa da Tyron: lucro, margem, TIR e quanto do caixa fica preso.
          </p>
        </div>
        {estado === 'ok' && (
          <Btn variant="primary" size="md" onClick={() => setNovo(true)}>
            <Plus size={15} /> Novo estudo
          </Btn>
        )}
      </div>

      {estado === 'carregando' && <LoadingSpinner />}
      {estado === 'sem-migracao' && (
        <p className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-sm text-amber-200/80">
          Para usar, aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/0065_empreendimentos.sql</code> no SQL Editor.
        </p>
      )}
      {estado === 'erro' && <p className="text-sm text-red-300">Não foi possível carregar os estudos.</p>}

      {estado === 'ok' && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Em estudo" value={kpis.estudos} sub="ainda sem decisão" />
            <KpiCard label="Aprovados e em andamento" value={kpis.vivos} sub="aprovado, em obra, vendendo" variant="blue" />
            <KpiCard label="Caixa preso no pico" value={moedaCurta(kpis.pico)} sub="soma das exposições máximas" variant={kpis.pico > 0 ? 'amber' : 'neutral'} />
            <KpiCard label="Lucro previsto" value={moedaCurta(kpis.lucro)} sub="dos aprovados e em andamento" variant={kpis.lucro >= 0 ? 'green' : 'red'} />
          </div>

          {linhas.length === 0 ? (
            <EmptyState message='Nenhum estudo ainda. Clique em "Novo estudo" para simular o primeiro empreendimento.' />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {linhas.map(({ e, r }) => {
                const st = STATUS_EMPREENDIMENTO.find(s => s.value === e.status)
                const tipo = TIPOS_EMPREENDIMENTO.find(t => t.value === e.tipo)?.label
                const dataBase = (e.premissas.data_base as string) ?? ''
                return (
                  <Link
                    key={e.id}
                    href={`/admin/empreendimentos/${e.id}`}
                    className="group rounded-2xl border border-white/[0.08] bg-[#111] p-5 transition-colors hover:border-white/20 focus-visible:outline-2 focus-visible:outline-white/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-white">{e.nome}</p>
                        <p className="mt-0.5 truncate text-xs text-white/40">
                          {[tipo, e.unidades ? `${e.unidades} un.` : null, e.local].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium', st?.cor)}>{st?.label}</span>
                    </div>
                    <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div><dt className="text-[11px] uppercase tracking-wider text-white/35">VGV</dt><dd className="text-white/85">{moedaCurta(r.vgv)}</dd></div>
                      <div><dt className="text-[11px] uppercase tracking-wider text-white/35">Lucro</dt><dd className={r.lucro >= 0 ? 'text-green-400' : 'text-red-400'}>{moedaCurta(r.lucro)}</dd></div>
                      <div><dt className="text-[11px] uppercase tracking-wider text-white/35">Margem · TIR a.a.</dt><dd className="text-white/85">{pct(r.margemVgv)} · {pct(r.tirAnual)}</dd></div>
                      <div><dt className="text-[11px] uppercase tracking-wider text-white/35">Caixa no pico</dt><dd className="text-amber-300/90">{moedaCurta(r.exposicaoMax)}</dd></div>
                    </dl>
                    <p className="mt-4 text-[11px] text-white/30">
                      Entrega {rotuloMes(dataBase, r.mesEntrega)} · fim das vendas {rotuloMes(dataBase, r.mesFim)}
                    </p>
                  </Link>
                )
              })}
            </div>
          )}

          <p className="text-xs leading-relaxed text-white/30">
            Estimativa para decidir, não promessa: os números dependem das premissas. Impostos e regime (RET, SPE, patrimônio de
            afetação) a confirmar com o contador; captação de terceiros só pelo caminho legal (docs/investimento/caminho-captacao.md).
          </p>
        </>
      )}

      {novo && <NovoEstudo onClose={() => setNovo(false)} />}
    </div>
  )
}
