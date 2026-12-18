'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { getObraById } from '@/services/obraService'
import { getEtapasByObra } from '@/services/etapaService'
import { getContratoMedicao } from '@/services/medicaoService'
import { getTotaisCusto, type TotaisCusto } from '@/services/planilhaService'
import { avancoFisicoDetalhado, totalDoContrato, valorDaObra } from '@/lib/indicadoresObra'
import { useNavV2 } from '@/lib/navV2'
import { useRole } from '@/hooks/useRole'
import { getPlanilhasStatus } from '@/services/planilhaEstadoService'
import { gravarPreferencia, lerPreferencia, usePreferencia } from '@/lib/preferenciaTela'
import { Etapa, Obra } from '@/types'

import { ObraHeader }       from '@/components/obras/ObraHeader'
import { ObraTabs }         from '@/components/obras/ObraTabs'
import { ObraNav }          from '@/components/obras/ObraNav'
import { CabecalhoObra }    from '@/components/obras/CabecalhoObra'
import { MenuNovo }         from '@/components/obras/MenuNovo'
import { FormulariosRapidos } from '@/components/obras/FormulariosRapidos'
import {
  PARAM_ABRIR, acaoDaUrl, acoesDoPapel, contextoDasPlanilhas, motivoParaDesligar, recarregaAba, semAbrir,
  type AcaoRapida, type ContextoDasAcoes,
} from '@/components/obras/acoesRapidas'
import {
  CHAVE_ABAS_DA_OBRA, abaAberta, abaDaObra, comAba, gravarLembranca, lerLembranca, precisaReescrever, type ObraTab,
} from '@/components/obras/areasObra'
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

  const { ligada: navV2 }         = useNavV2()
  const [obra, setObra]           = useState<Obra | null>(null)
  // A subaba vem só do endereço (?aba=custo-real): clique, busca rápida (OB1.04) e "voltar"
  // trocam o endereço, e a tela acompanha; o F5 fica na subaba. Links que já existem:
  // ?aba=obra-aberta (painel do cliente), ?aba=briefing (e-mail), ?aba=chamados (aviso de
  // chamado). Sem aba: no menu novo, a última subaba usada nesta obra (A3); senão, o Painel.
  const abaBruta                  = busca.get('aba')
  const lembrancaGuardada         = usePreferencia(CHAVE_ABAS_DA_OBRA)
  const lembranca                 = lerLembranca(lembrancaGuardada, id)
  const tab                       = abaAberta(abaDaObra(abaBruta), navV2, lembranca)
  const [abaAnterior, setAbaAnterior] = useState(tab)
  const [versaoTopo, setVersaoTopo] = useState(0)
  const [loading, setLoading]     = useState(true)
  const [topo, setTopo]           = useState<Topo | null>(null)
  const [etapas, setEtapas]       = useState<Etapa[] | null>(null)
  const [pdfAberto, setPdfAberto] = useState(false)
  // Ações rápidas do topo (OB1.07): o formulário aberto, as condições do menu e a versão do
  // conteúdo, que muda depois de gravar para a subaba aberta reler o que foi gravado.
  const { role }                  = useRole()
  const [acaoAberta, setAcaoAberta] = useState<AcaoRapida | null>(null)
  const [pedidoVisto, setPedidoVisto] = useState<AcaoRapida | null>(null)
  const [contexto, setContexto]   = useState<ContextoDasAcoes>({ vendaFechada: null, custoRealLiberado: null })
  const [versaoConteudo, setVersaoConteudo] = useState(0)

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
    getPlanilhasStatus(id).then(p => { if (active) setContexto(contextoDasPlanilhas(p)) })

    return () => {
      active = false
    }
  }, [id, router])

  // Ao sair de uma planilha, o topo é relido (antes relia a cada troca de aba). Vale para
  // qualquer troca: clique, busca rápida ou "voltar".
  if (tab !== abaAnterior) {
    setAbaAnterior(tab)
    if (ABAS_DO_TOPO.has(abaAnterior)) setVersaoTopo(v => v + 1)
  }

  // Ação pedida pelo endereço (?abrir=diario, da busca rápida): abre o formulário uma vez e
  // sai do endereço, para o F5 e o "voltar" não abrirem de novo. Ação só do admin espera o
  // papel ser lido; com outro papel, é ignorada.
  const acoes       = acoesDoPapel(role)
  const pedido      = acaoDaUrl(busca.get(PARAM_ABRIR))
  const esperaPapel = pedido !== null && role === null && !acoes.some(a => a.id === pedido)
  if (!esperaPapel && pedido !== pedidoVisto) {
    setPedidoVisto(pedido)
    if (pedido && acoes.some(a => a.id === pedido)) setAcaoAberta(pedido)
  }
  const tirarAbrir = busca.has(PARAM_ABRIR) && !esperaPapel
  useEffect(() => {
    if (!tirarAbrir) return
    // Espera o Next, como o `reescrever` abaixo (visto na OB1.05).
    const espera = setTimeout(() => {
      const { pathname, search, hash } = window.location
      window.history.replaceState(null, '', pathname + semAbrir(search) + hash)
    }, 0)
    return () => clearTimeout(espera)
  }, [tirarAbrir])

  useEffect(() => {
    if (versaoTopo === 0) return
    let active = true
    lerTopo(id).then(t => { if (active) setTopo(t) })
    return () => {
      active = false
    }
  }, [id, versaoTopo])

  // Endereço com nome antigo ou estranho (?aba=dashboard) ou, no menu novo, sem aba: passa a
  // mostrar a subaba aberta, sem criar passo no histórico. Assim "voltar", depois de trocar de
  // subaba, volta para esta, e não para a lembrança (que já mudou).
  // O setTimeout espera o Next: na primeira carga, os efeitos desta página rodam antes do efeito
  // em que o Next passa a acompanhar o histórico, e um replaceState feito antes apagaria o estado
  // do roteador neste passo ("voltar" até ele deixaria a tela parada). Visto na OB1.05.
  const reescrever = precisaReescrever(abaBruta, navV2)
  useEffect(() => {
    if (!reescrever) return
    const espera = setTimeout(() => window.history.replaceState(null, '', comAba(window.location.search, tab)), 0)
    return () => clearTimeout(espera)
  }, [reescrever, tab])

  // Menu novo: guarda a subaba desta obra (e a de cada área) para a próxima vez (A3).
  const obraLida = obra?.id ?? null
  useEffect(() => {
    if (!navV2 || !obraLida) return
    const antes = lerPreferencia(CHAVE_ABAS_DA_OBRA)
    const depois = gravarLembranca(antes, obraLida, tab)
    if (depois !== antes) gravarPreferencia(CHAVE_ABAS_DA_OBRA, depois)
  }, [navV2, obraLida, tab])

  // Trocar de subaba é trocar o endereço. No menu novo, cada troca é um passo no histórico
  // ("voltar" volta à subaba anterior, A3); na barra antiga, não, como antes.
  function mudarAba(nova: ObraTab) {
    if (nova === tab) return
    const url = comAba(window.location.search, nova)
    if (navV2) window.history.pushState(null, '', url)
    else window.history.replaceState(null, '', url)
  }

  // Formulário fechado. Se gravou e a subaba aberta mostra o que foi gravado, ela é montada de
  // novo e relê (A4: a tela atualiza depois).
  function fecharAcao(mudou: boolean) {
    if (mudou && acaoAberta && recarregaAba(acaoAberta, tab)) setVersaoConteudo(v => v + 1)
    setAcaoAberta(null)
  }

  // O menu confere as planilhas ao abrir: a Venda pode ter sido fechada agora há pouco.
  function conferirPlanilhas() {
    getPlanilhasStatus(id).then(p => setContexto(contextoDasPlanilhas(p)))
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

  const avanco  = etapas ? avancoFisicoDetalhado(etapas) : null
  const abrirPdf = etapas && etapas.length > 0 ? () => setPdfAberto(true) : undefined
  // Com o menu novo, os custos saíram do topo e aparecem no Painel (OB1.06).
  const custosNoPainel = navV2
    ? { planejado: topo?.custos?.custoPlanejado ?? null, real: topo?.custos?.custoReal ?? null }
    : undefined

  return (
    <div className="space-y-0">
      {navV2 ? (
        // Menu novo: topo compacto e áreas num bloco só, fixo ao rolar (OB1.06, A4). Abaixo de
        // 1024 px não fixa, para não tomar a altura de uma tela pequena. As margens negativas
        // cobrem o respiro do <main>, para o conteúdo não aparecer por trás ao rolar.
        <div className="marca -mx-6 -mt-6 mb-5 border-b border-linha-escura bg-[#0a0a0a] px-6 pb-3 pt-5 lg:sticky lg:top-0 lg:z-30">
          <CabecalhoObra
            obra={obra}
            avanco={avanco}
            onPdf={abrirPdf}
            novo={
              <MenuNovo
                acoes={acoes}
                motivo={a => motivoParaDesligar(a, contexto)}
                onAbrir={conferirPlanilhas}
                onEscolher={setAcaoAberta}
              />
            }
          />
          <ObraNav tab={tab} lembranca={lembranca} onTrocar={mudarAba} className="mt-4" />
        </div>
      ) : (
        <>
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
            avanco={avanco}
            onPdf={abrirPdf}
          />
          <ObraTabs tab={tab} setTab={mudarAba} />
        </>
      )}

      <div key={versaoConteudo}>
        {tab === 'painel'          && <DashboardTab     obra_id={id} budget={obra.budget} custos={custosNoPainel} />}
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

      {/* Fora do topo fixo: os formulários não herdam a fonte da marca nem ficam presos à camada dele. */}
      {acaoAberta && (
        <FormulariosRapidos key={acaoAberta} obra_id={id} acao={acaoAberta} onFechar={fecharAcao} onIrPara={mudarAba} />
      )}

      {pdfAberto && etapas && (
        <ExportarCronogramaModal obra_id={id} etapas={etapas} onClose={() => setPdfAberto(false)} />
      )}
    </div>
  )
}