'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { getObraById } from '@/services/obraService'
import { getEtapasByObra } from '@/services/etapaService'
import { getContratoMedicao } from '@/services/medicaoService'
import { getTotaisCusto, type TotaisCusto } from '@/services/planilhaService'
import { avancoFisicoDetalhado, totalDoContrato, valorDaObra } from '@/lib/indicadoresObra'
import { Etapa, Obra } from '@/types'

import { ObraHeader }       from '@/components/obras/ObraHeader'
import { ObraTabs, ObraTab, abaDaObra } from '@/components/obras/ObraTabs'
import { DashboardTab }     from '@/components/obras/dashboard/DashboardTab'
import { FinanceiroTab }    from '@/components/obras/financeiro/FinanceiroTab'
import { PlanejamentoTab }  from '@/components/obras/planejamento/PlanejamentoTab'
import { MedicoesTab }      from '@/components/obras/medicao/MedicoesTab'
import { VendaTab, CustoPlanejadoTab, CustoRealTab } from '@/components/obras/planilhas/PlanilhaWrappers'
import { ListaComprasTab } from '@/components/obras/compras-obra/ListaComprasTab'
import { AditivosTab }      from '@/components/obras/planilhas/AditivosTab'
import { MemoriaCalculoTab } from '@/components/obras/memoria/MemoriaCalculoTab'
import { EquipeTab }        from '@/components/obras/equipe/EquipeTab'
import { DocumentosTab }    from '@/components/obras/documentos/DocumentosTab'
import { DiarioTab }        from '@/components/obras/diario/DiarioTab'
import { RiscosTab }        from '@/components/obras/riscos/RiscosTab'
import { ObraAbertaTab }    from '@/components/obras/obra-aberta/ObraAbertaTab'
import { EntregaTab }       from '@/components/obras/entrega/EntregaTab'
import { BriefingTab }      from '@/components/obras/briefing/BriefingTab'
import { ChamadosTab }      from '@/components/obras/chamados/ChamadosTab'
import { ExportarCronogramaModal } from '@/components/obras/planejamento/ExportarCronogramaModal'
import { LoadingSpinner }   from '@/components/ui'

// Abas que mudam os números do topo: ao sair de uma delas, o topo é relido.
const ABAS_DO_TOPO: ReadonlySet<ObraTab> = new Set<ObraTab>(['venda', 'custo-planejado', 'custo-real', 'aditivos'])

type Topo = {
  /** null = a leitura falhou (o topo mostra "—"). */
  custos: TotaisCusto | null
  contrato: { vendaFechada: boolean; total: number; aditivos: number }
}

/** Números do topo: custos numa consulta só e o contrato igual ao da aba Medições. */
async function lerTopo(obra_id: string): Promise<Topo> {
  const [custos, contrato] = await Promise.all([getTotaisCusto(obra_id), getContratoMedicao(obra_id)])
  return {
    custos,
    contrato: {
      vendaFechada: contrato.vendaFechada,
      total: totalDoContrato(contrato.blocos),
      aditivos: contrato.blocos.filter(b => b.tipo === 'aditivo').length,
    },
  }
}

export default function ObraPage() {
  const params   = useParams()
  const router   = useRouter()
  const busca    = useSearchParams()
  const id       = params?.id as string

  const [obra, setObra]           = useState<Obra | null>(null)
  // ?aba=<id> abre direto em qualquer aba: ?aba=obra-aberta (link "Configurar no sistema" do
  // painel do cliente), ?aba=briefing (e-mail de briefing), ?aba=chamados (aviso de chamado) e
  // a busca rápida (OB1.04), que pode trocar a aba com a obra já aberta. Trocar de aba
  // atualiza o endereço sem criar histórico: F5 fica na aba.
  const abaDaUrl = abaDaObra(busca.get('aba'))
  const [tab, setTab]             = useState<ObraTab>(abaDaUrl ?? 'dashboard')
  const [abaVista, setAbaVista]   = useState(abaDaUrl)
  const [versaoTopo, setVersaoTopo] = useState(0)
  const [loading, setLoading]     = useState(true)
  const [topo, setTopo]           = useState<Topo | null>(null)
  const [etapas, setEtapas]       = useState<Etapa[] | null>(null)
  const [pdfAberto, setPdfAberto] = useState(false)

  useEffect(() => {
    if (id === 'nova') { router.replace('/admin/obras/nova'); return }
    if (!id) return

    let active = true

    getObraById(id).then(data => {
      if (!active) return
      setObra(data)
      setLoading(false)
    })
    lerTopo(id).then(t => { if (active) setTopo(t) })
    getEtapasByObra(id).then(e => { if (active) setEtapas(e) })

    return () => {
      active = false
    }
  }, [id, router])

  // Ao sair de uma planilha, o topo é relido (antes relia a cada troca de aba).
  function trocarAba(nova: ObraTab) {
    if (nova === tab) return
    if (ABAS_DO_TOPO.has(tab)) setVersaoTopo(v => v + 1)
    setTab(nova)
  }

  // O endereço mudou sem trocar de página: a busca rápida abriu outra aba desta obra (sem aba,
  // é a própria obra: Dashboard), ou "voltar" desfez isso.
  if (abaDaUrl !== abaVista) {
    setAbaVista(abaDaUrl)
    trocarAba(abaDaUrl ?? 'dashboard')
  }

  useEffect(() => {
    if (versaoTopo === 0) return
    let active = true
    lerTopo(id).then(t => { if (active) setTopo(t) })
    return () => {
      active = false
    }
  }, [id, versaoTopo])

  function mudarAba(nova: ObraTab) {
    trocarAba(nova)
    const p = new URLSearchParams(window.location.search)
    p.set('aba', nova)
    window.history.replaceState(null, '', `?${p}`)
  }

  // Etapa salva ou excluída no Planejamento: o avanço do topo acompanha na hora.
  function recarregarEtapas() {
    getEtapasByObra(id).then(setEtapas)
  }

  if (loading || id === 'nova') {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    )
  }

  if (!obra) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <p className="text-white/40 text-sm">Obra não encontrada.</p>
        <Link
          href="/admin/obras"
          className="px-4 py-2 text-sm font-medium bg-white/5 border border-white/10 text-white/50 rounded-xl hover:text-white hover:bg-white/10 transition-colors"
        >
          &larr; Voltar para obras
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-0">
      <ObraHeader
        obra={obra}
        valor={topo ? valorDaObra({
          vendaFechada: topo.contrato.vendaFechada,
          totalContrato: topo.contrato.total,
          aditivos: topo.contrato.aditivos,
          orcamentoCadastro: obra.budget,
        }) : null}
        custoPlano={topo?.custos?.custoPlanejado ?? null}
        custoReal={topo?.custos?.custoReal ?? null}
        avanco={etapas ? avancoFisicoDetalhado(etapas) : null}
        onPdf={etapas && etapas.length > 0 ? () => setPdfAberto(true) : undefined}
      />
      <ObraTabs tab={tab} setTab={mudarAba} />

      <div>
        {tab === 'dashboard'       && <DashboardTab     obra_id={id} budget={obra.budget} />}
        {tab === 'financeiro'      && <FinanceiroTab     obra_id={id} />}
        {tab === 'planejamento'    && <PlanejamentoTab   obra_id={id} onAlterar={recarregarEtapas} />}
        {tab === 'medicoes'        && <MedicoesTab       obra_id={id} />}
        {tab === 'venda'           && <VendaTab          obra_id={id} />}
        {tab === 'custo-planejado' && <CustoPlanejadoTab obra_id={id} />}
        {tab === 'custo-real'      && <CustoRealTab      obra_id={id} />}
        {tab === 'lista-compras'   && <ListaComprasTab    obra_id={id} />}
        {tab === 'aditivos'        && <AditivosTab        obra_id={id} />}
        {tab === 'memoria'         && <MemoriaCalculoTab  obra_id={id} />}
        {tab === 'equipe'          && <EquipeTab />}
        {tab === 'documentos'      && <DocumentosTab      obra_id={id} />}
        {tab === 'diario'          && <DiarioTab          obra_id={id} obra_name={obra.name} />}
        {tab === 'riscos'          && <RiscosTab          obra_id={id} />}
        {tab === 'briefing'        && <BriefingTab        obra_id={id} />}
        {tab === 'obra-aberta'     && <ObraAbertaTab      obra_id={id} />}
        {tab === 'chamados'        && <ChamadosTab        obra_id={id} />}
        {tab === 'entrega'         && <EntregaTab         obra_id={id} />}
      </div>

      {pdfAberto && etapas && (
        <ExportarCronogramaModal obra_id={id} etapas={etapas} onClose={() => setPdfAberto(false)} />
      )}
    </div>
  )
}