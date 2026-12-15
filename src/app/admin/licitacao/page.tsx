import Link from 'next/link'
import { AlertTriangle, CalendarClock, Clock, ExternalLink, FileText, ListTodo, Percent, Sparkles, Star, Trophy } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { usuarioDoServidor } from '@/lib/licitacaoSessao'
import { AvisoLeitura } from '@/components/licitacoes/AvisoLeitura'
import { falhasDaTela } from '@/lib/licitacaoLeituras'
import { AvisoColetas, COLUNAS_SITUACAO, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { PainelAlteracoes, type EventoLicitacao } from '@/components/licitacoes/EventosLicitacao'
import { TERMOS_ENGENHARIA, filtroParaBanco, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { FILTRO_INICIAL, linkOportunidades, paginaOportunidade } from '@/lib/licitacaoOportunidades'
import {
  STATUS, diasEntre, hojeBrasilia, reais, reaisCurto, resumirLicitacoes, rotuloDia,
  type LinhaChecklist, type LinhaLicitacao, type StatusLicitacao,
} from '@/lib/licitacaoPainel'
import { nomeResponsavel, painelTarefas, prazoTarefa, type TarefaAberta } from '@/lib/licitacaoTarefas'
import { serieResultados } from '@/lib/licitacaoResultados'
import { custosDoPeriodo, type CustoLinha } from '@/lib/licitacaoCustos'
import { ResultadosCartao } from '@/components/licitacoes/ResultadosCartao'
import { FASES_PARADA, montarFunil, porcento, type LicitacaoFunil, type MovimentacaoFunil } from '@/lib/licitacaoFunil'

// Painel da Central: o que a Tyron está disputando (Minhas licitações), o que vence nos próximos
// dias, urgências e as novas oportunidades. As abas seguintes têm a procura e a parte técnica.
const MINHAS = '/admin/licitacao/minhas'
const OPORTUNIDADES = linkOportunidades(FILTRO_INICIAL)
const cartao = 'rounded-xl border border-zinc-800 bg-zinc-900/70 p-5'
const link = 'text-sm text-blue-300 hover:underline'
interface Oportunidade { chave: string; objeto: string | null; orgao: string | null; localidade: string | null;
  valor_estimado: number | null; encerramento_em: string | null; link: string | null; primeira_observacao: string }
const COLUNAS_OPORTUNIDADE = 'chave,objeto,orgao,localidade,valor_estimado,encerramento_em,link,primeira_observacao'
const prazo = (iso: string | null) => iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'sem prazo'

function Numero({ titulo, valor, detalhe, icone, href }: { titulo: string; valor: string; detalhe?: string; icone: React.ReactNode; href?: string }) {
  const corpo = <>
    <span className="flex items-center justify-between text-sm text-zinc-400">{titulo}<span className="text-zinc-500">{icone}</span></span>
    <strong className="mt-2 block text-3xl font-semibold tracking-tight text-white">{valor}</strong>
    {detalhe && <span className="mt-1 block text-xs text-zinc-400">{detalhe}</span>}
  </>
  return href ? <Link href={href} className={`${cartao} block transition-colors hover:border-zinc-600`}>{corpo}</Link> : <div className={cartao}>{corpo}</div>
}

export default async function PainelCentral() {
  const db = await createSupabaseServer()
  const momento = new Date()
  const hoje = hojeBrasilia(momento)
  const inicioHoje = `${hoje}T00:00:00-03:00`
  const inicioSemana = new Date(Date.parse(inicioHoje) - 6 * 86_400_000).toISOString()
  const daqui7 = new Date(momento.getTime() + 7 * 86_400_000).toISOString()
  // Mesma regra de filtro das outras telas (2.006): prazo aberto e objeto com os termos de engenharia.
  const abertas = (filtro: FiltroLicitacoes) => db.rpc('licitacao_oportunidades_filtradas',
    { p_filtro: filtroParaBanco({ abertas: true, ...filtro }) }, { count: 'exact' })
    .select(COLUNAS_OPORTUNIDADE)
  const engenharia = { termos: TERMOS_ENGENHARIA }

  const [licitacoes, checklist, novasHoje, novasSemana, vencendo, favoritos, favoritasLidas, eventos, situacao, tarefas, equipe, meuId, movimentacoes, custos] = await Promise.all([
    // Todas as colunas: o Painel funciona antes e depois da migração 0043 (valores do resultado).
    db.from('licitacoes').select('*'),
    db.from('licitacao_checklist').select('licitacao_id,status'),
    abertas(engenharia).gte('primeira_observacao', inicioHoje).limit(1),
    abertas(engenharia).gte('primeira_observacao', inicioSemana).order('primeira_observacao', { ascending: false }).limit(6),
    abertas(engenharia).lte('encerramento_em', daqui7).limit(1),
    db.from('licitacao_favoritos').select('chave'),
    // 2.088 · Favoritas com prazo aberto pelo filtro comum, junto com o resto (antes, uma leitura a mais depois das favoritas).
    abertas({ favoritos: true }).order('encerramento_em').order('chave').limit(6),
    // Alterações (suspensão, revogação, prorrogação…) só das favoritas.
    db.rpc('licitacao_eventos_recentes', { p_filtro: filtroParaBanco({ favoritos: true }), p_dias: 30, p_limite: 10 }),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
    // 2.067 · Tarefas abertas (0054); sem a tabela, o cartão de tarefas não aparece.
    db.from('licitacao_tarefas').select('id,titulo,responsavel,vence_em,licitacao_id,licitacoes(titulo)').is('concluida_em', null).limit(5000),
    db.rpc('licitacao_equipe'),
    // 2.088 · Sem segurar a trava: as outras leituras não esperam a volta do servidor de login.
    usuarioDoServidor(db),
    // 2.028 · Histórico de etapas (0051) para o funil; sem ele, o funil usa só a etapa atual.
    db.from('licitacao_movimentacoes').select('licitacao_id,de,para').order('em').limit(20000),
    // 2.072 · Custos de participação (0059); sem a tabela, o Painel não mostra custos.
    db.from('licitacao_custos').select('categoria,valor,data,devolvida_em').limit(20000),
  ])
  const chavesFavoritas = (favoritos.data ?? []).map(f => f.chave as string)
  const favoritasAbertas = (favoritasLidas.data ?? []) as Oportunidade[]
  // 2.087 · Partes que não carregaram (Minhas licitações tem aviso próprio abaixo).
  const falhas = falhasDaTela('o Painel', [
    ['as novas de hoje', novasHoje], ['as novas da semana', novasSemana], ['os prazos da semana', vencendo],
    ['as favoritas', [favoritos, favoritasLidas]], ['as alterações das favoritas', eventos], ['as pendências do checklist', checklist],
    ['as tarefas', tarefas, true], ['os nomes da equipe', equipe, true], ['o histórico de etapas', movimentacoes, true],
    ['os custos', custos, true],
  ])

  const resumo = resumirLicitacoes((licitacoes.data ?? []) as LinhaLicitacao[], (checklist.data ?? []) as LinhaChecklist[], hoje)
  const maiorStatus = Math.max(1, ...Object.values(resumo.porStatus))
  const dataExtenso = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long' }).format(momento)
  const listaEventos = (eventos.data ?? []) as EventoLicitacao[]
  const nomes = new Map(((equipe.error ? [] : equipe.data ?? []) as { usuario: string; nome: string }[]).map(m => [m.usuario, m.nome]))
  type LinhaTarefa = Omit<TarefaAberta, 'licitacao'> & { licitacoes: { titulo: string } | { titulo: string }[] | null }
  const abertasTarefas: TarefaAberta[] = ((tarefas.error ? [] : tarefas.data ?? []) as unknown as LinhaTarefa[]).map(({ licitacoes: l, ...t }) =>
    ({ ...t, licitacao_id: String(t.licitacao_id), licitacao: (Array.isArray(l) ? l[0]?.titulo : l?.titulo) ?? '' }))
  const quadroTarefas = tarefas.error ? null : painelTarefas(abertasTarefas, hoje, meuId)
  const funil = montarFunil((licitacoes.data ?? []) as LicitacaoFunil[], (movimentacoes.error ? [] : movimentacoes.data ?? []) as MovimentacaoFunil[])
  const totalFunil = funil.passos[0].quantidade
  // 2.029 · Série de vitórias e perdas por mês do resultado.
  const serie = serieResultados((licitacoes.data ?? []) as LinhaLicitacao[], hoje)

  return <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-sm text-zinc-400 first-letter:uppercase">{dataExtenso}</p>
        <h1 className="text-2xl font-semibold">Painel de licitações</h1>
      </div>
      <Link href={MINHAS} className="rounded-lg bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-[#141619] hover:brightness-110">Controle das licitações →</Link>
    </header>
    <AvisoColetas situacoes={(situacao.data ?? []) as unknown as SituacaoColeta[]} />
    <AvisoLeitura partes={falhas} />

    {licitacoes.error ? <p role="alert" className={cartao}>Não foi possível ler Minhas licitações. {licitacoes.error.message}</p> : <>
      <section aria-label="Resumo" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Numero titulo="Em andamento" valor={String(resumo.emAndamento)} href={MINHAS} icone={<Clock className="h-4 w-4" />}
          detalhe={`${resumo.porStatus.analise} em análise · ${resumo.porStatus.preparacao} preparando · ${resumo.porStatus.enviada} enviadas`} />
        <Numero titulo="Valor em disputa" valor={reaisCurto(resumo.valorEmDisputa)} icone={<CalendarClock className="h-4 w-4" />}
          detalhe="Soma do valor estimado das licitações em andamento" />
        <Numero titulo="Propostas apresentadas" valor={String(resumo.propostas)} icone={<FileText className="h-4 w-4" />}
          detalhe={resumo.propostas === 0 ? 'Nenhuma proposta enviada ainda'
            : `${reaisCurto(resumo.valorPropostas)} em propostas` + (resumo.propostasSemValor ? ` · ${resumo.propostasSemValor} sem valor informado` : '')} />
        <Numero titulo="Valor ganho" valor={reaisCurto(resumo.valorContratado)} icone={<Trophy className="h-4 w-4" />}
          detalhe={`${resumo.ganhas} ${resumo.ganhas === 1 ? 'licitação ganha' : 'licitações ganhas'}, pelo valor contratado`
            + (resumo.ganhasSemContrato ? ` · ${resumo.ganhasSemContrato} sem valor contratado (estimado ${reaisCurto(resumo.estimadoSemContrato)})` : '')} />
        <Numero titulo="Taxa de êxito" valor={resumo.taxaExito === null ? '—' : `${Math.round(resumo.taxaExito * 100)}%`} icone={<Percent className="h-4 w-4" />}
          detalhe={resumo.taxaExito === null ? 'Ainda sem resultado registrado' : `${resumo.ganhas} ganhas de ${resumo.ganhas + resumo.perdidas} com resultado`} />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <section aria-labelledby="urgencias" className={cartao}>
            <h2 id="urgencias" className="mb-3 flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-amber-400" />Urgências</h2>
            {!resumo.urgencias.length && <p className="text-sm text-zinc-400">Nada urgente: nenhum prazo nos próximos 2 dias, nenhuma entrega atrasada e nenhum resultado pendente.</p>}
            <ul className="space-y-2">{resumo.urgencias.map((u, i) => <li key={u.licitacao.id + i}>
              <Link href={`${MINHAS}?id=${u.licitacao.id}`} className={`block rounded-lg border-l-4 bg-zinc-950/60 p-3 hover:bg-zinc-800/60 ${u.gravidade === 'atraso' ? 'border-red-500' : 'border-amber-400'}`}>
                <span className="block text-sm font-medium text-white">{u.licitacao.titulo}</span>
                <span className="block text-sm text-zinc-300">{u.motivo}</span>
                {u.licitacao.orgao && <span className="block text-xs text-zinc-500">{u.licitacao.orgao}</span>}
              </Link>
            </li>)}</ul>
          </section>

          {quadroTarefas && <section aria-labelledby="tarefas" className={cartao}>
            <h2 id="tarefas" className="mb-3 flex items-center gap-2 font-semibold"><ListTodo className="h-4 w-4 text-[#FF8A5B]" />Tarefas</h2>
            <dl className="grid grid-cols-3 gap-2 text-center">
              {([['Atrasadas', quadroTarefas.atrasadas, quadroTarefas.atrasadas ? 'text-red-300' : ''], ['Vencem em 7 dias', quadroTarefas.semana, ''],
                ['Suas abertas', quadroTarefas.minhas, '']] as const).map(([rotulo, n, cor]) =>
                <div key={rotulo} className="rounded-lg bg-zinc-950/60 p-2"><dt className="text-xs text-zinc-400">{rotulo}</dt><dd className={`text-xl font-semibold ${cor}`}>{n}</dd></div>)}
            </dl>
            {!quadroTarefas.lista.length && <p className="mt-3 text-sm text-zinc-400">{quadroTarefas.abertas
              ? `Nenhuma tarefa atrasada nem vencendo na semana (${quadroTarefas.abertas} ${quadroTarefas.abertas === 1 ? 'aberta' : 'abertas'}).`
              : 'Nenhuma tarefa aberta. Crie tarefas na página de cada licitação.'}</p>}
            <ul className="mt-3 space-y-2">{quadroTarefas.lista.map(t => {
              const prazoT = prazoTarefa({ vence_em: t.vence_em, concluida_em: null }, hoje)
              return <li key={t.id}>
                <Link href={`${MINHAS}?id=${t.licitacao_id}`} className={`block rounded-lg border-l-4 bg-zinc-950/60 p-3 hover:bg-zinc-800/60 ${prazoT.situacao === 'atrasada' ? 'border-red-500' : prazoT.situacao === 'hoje' ? 'border-amber-400' : 'border-zinc-700'}`}>
                  <span className="block text-sm font-medium text-white">{t.titulo}</span>
                  <span className="block text-xs text-zinc-400">{prazoT.texto} · {nomeResponsavel(t.responsavel, nomes, meuId)}</span>
                  {t.licitacao && <span className="block truncate text-xs text-zinc-500">{t.licitacao}</span>}
                </Link>
              </li>
            })}</ul>
            {quadroTarefas.restantes > 0 && <p className="mt-2 text-xs text-zinc-500">e mais {quadroTarefas.restantes} até daqui a 7 dias.</p>}
          </section>}

          <section aria-labelledby="semana" className={cartao}>
            <h2 id="semana" className="mb-3 flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4 text-sky-400" />Próximos 7 dias</h2>
            {!resumo.semana.length && <p className="text-sm text-zinc-400">Nenhuma entrega de proposta nem disputa marcada para a semana.</p>}
            <ol className="space-y-2">{resumo.semana.map((c, i) => <li key={c.licitacao.id + c.tipo + i}>
              <Link href={`${MINHAS}?id=${c.licitacao.id}`} className="flex gap-4 rounded-lg p-2 hover:bg-zinc-800/60">
                <span className={`w-24 shrink-0 text-sm ${c.dias <= 1 ? 'font-semibold text-[#FF5A1F]' : 'text-zinc-300'}`}>
                  {rotuloDia(hoje, c.data)}{c.hora && <span className="block text-xs text-zinc-500">{c.hora}</span>}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs uppercase tracking-wide text-zinc-500">{c.tipo}</span>
                  <span className="block truncate text-sm text-white">{c.licitacao.titulo}</span>
                  <span className="block text-xs text-zinc-400">{STATUS[c.licitacao.status as StatusLicitacao]?.rotulo ?? c.licitacao.status}
                    {c.pendencias > 0 && ` · ${c.pendencias} ${c.pendencias === 1 ? 'pendência' : 'pendências'} no checklist`}
                    {c.licitacao.responsavel && ` · ${c.licitacao.responsavel}`}</span>
                </span>
              </Link>
            </li>)}</ol>
          </section>

          {resumo.total > 0 && <ResultadosCartao serie={serie} className={cartao}
            custos={custos.error ? null : custosDoPeriodo((custos.data ?? []) as CustoLinha[], hoje)} />}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <section aria-labelledby="etapas" className={cartao}>
            <h2 id="etapas" className="mb-3 font-semibold">Licitações por etapa</h2>
            {resumo.total === 0 ? <p className="text-sm text-zinc-400">Nenhuma licitação cadastrada. <Link href={MINHAS} className={link}>Cadastrar a primeira →</Link></p>
              : <ul className="space-y-2">{(Object.keys(STATUS) as StatusLicitacao[]).map(s => <li key={s} className="text-sm">
                <span className="flex justify-between"><span className="text-zinc-300">{STATUS[s].rotulo}</span><strong>{resumo.porStatus[s]}</strong></span>
                <span className="mt-1 block h-1.5 rounded bg-zinc-800"><span className={`block h-full rounded ${STATUS[s].cor}`} style={{ width: `${100 * resumo.porStatus[s] / maiorStatus}%` }} /></span>
              </li>)}</ul>}
          </section>

          {totalFunil > 0 && <section aria-labelledby="funil" className={cartao}>
            <h2 id="funil" className="mb-1 font-semibold">Funil de participação</h2>
            <p className="mb-3 text-xs text-zinc-500">Até onde cada licitação chegou, pelo histórico do Kanban. A taxa compara com a etapa anterior.</p>
            <ol className="space-y-3">{funil.passos.map((p, i) => <li key={p.id} title={p.explica} className="text-sm">
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-zinc-300">{p.rotulo}</span>
                <span><strong className="tabular-nums text-white">{p.quantidade}</strong>
                  {i > 0 && p.taxa !== null && <span className="ml-2 text-xs tabular-nums text-zinc-400">{porcento(p.taxa)} da anterior</span>}</span>
              </span>
              <span className="mt-1 block h-2 rounded bg-zinc-800" aria-hidden>
                <span className="block h-full rounded bg-[#338ced]" style={{ width: p.quantidade ? `max(4px, ${100 * p.quantidade / totalFunil}%)` : 0 }}
                  title={`${p.rotulo}: ${p.quantidade} de ${totalFunil} cadastradas (${porcento(p.quantidade / totalFunil)})`} />
              </span>
            </li>)}</ol>
            <p className="mt-4 text-xs text-zinc-400">
              {funil.emAndamento} em andamento · {funil.perdidas} {funil.perdidas === 1 ? 'perdida' : 'perdidas'} · {funil.descartadas} {funil.descartadas === 1 ? 'descartada' : 'descartadas'}
              {funil.descartadas > 0 && ` (${FASES_PARADA.filter(f => funil.paradas[f.id]).map(f => `${funil.paradas[f.id]} ${f.rotulo}`).join(', ')})`}</p>
            {funil.semHistorico > 0 && <p className="mt-1 text-xs text-zinc-500">{funil.semHistorico} {funil.semHistorico === 1 ? 'licitação sem movimentação registrada conta' : 'licitações sem movimentação registrada contam'} só pela etapa atual.</p>}
          </section>}

          <section aria-labelledby="novas" className={cartao}>
            <h2 id="novas" className="mb-3 flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-emerald-400" />Novas oportunidades</h2>
            <p className="-mt-2 mb-3 text-xs text-zinc-500">Com prazo aberto e termos de engenharia no objeto, como o atalho de Oportunidades.</p>
            {novasSemana.error ? <p className="text-sm text-zinc-400">Não foi possível ler as oportunidades.</p> : <>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[['Hoje', novasHoje.count], ['Na semana', novasSemana.count], ['Prazo em 7 dias', vencendo.count]].map(([rotulo, n]) =>
                  <div key={String(rotulo)} className="rounded-lg bg-zinc-950/60 p-2"><dt className="text-xs text-zinc-400">{rotulo}</dt><dd className="text-xl font-semibold">{(n ?? 0).toLocaleString('pt-BR')}</dd></div>)}
              </dl>
              <ul className="mt-3 space-y-2">{((novasSemana.data ?? []) as Oportunidade[]).map(o => <li key={o.chave} className="text-sm">
                <Link href={paginaOportunidade(o.chave)} className="line-clamp-2 text-white hover:underline">{o.objeto}</Link>
                <span className="block text-xs text-zinc-400">{[o.orgao, o.localidade, o.valor_estimado ? reais(Number(o.valor_estimado)) : null, `prazo ${prazo(o.encerramento_em)}`].filter(Boolean).join(' · ')}</span>
              </li>)}</ul>
              <p className="mt-3"><Link href={OPORTUNIDADES} className={link}>Ver as oportunidades →</Link></p>
            </>}
          </section>

          <section aria-labelledby="favoritas" className={cartao}>
            <h2 id="favoritas" className="mb-3 flex items-center gap-2 font-semibold"><Star className="h-4 w-4 text-yellow-400" />Favoritas abertas</h2>
            {!chavesFavoritas.length && <p className="text-sm text-zinc-400">Nenhuma favorita. Marque com a estrela em Oportunidades para acompanhar aqui.</p>}
            <ul className="space-y-2">{favoritasAbertas.map(o => {
              const dias = o.encerramento_em ? diasEntre(hoje, hojeBrasilia(new Date(o.encerramento_em))) : null
              return <li key={o.chave} className="text-sm">
                <Link href={paginaOportunidade(o.chave)} className="line-clamp-2 text-white hover:underline">{o.objeto}</Link>
                <span className={`block text-xs ${dias !== null && dias <= 3 ? 'text-[#FF5A1F]' : 'text-zinc-400'}`}>
                  Prazo {prazo(o.encerramento_em)}{dias !== null && dias <= 7 ? ` (${dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`})` : ''}
                  {o.link && <a href={o.link} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-blue-300 hover:underline">edital<ExternalLink className="h-3 w-3" /></a>}
                </span>
              </li>
            })}</ul>
            {chavesFavoritas.length > 0 && !favoritasAbertas.length && <p className="text-sm text-zinc-400">Nenhuma favorita com prazo aberto.</p>}
          </section>
        </div>
      </div>

      {listaEventos.length > 0 && <PainelAlteracoes eventos={listaEventos} dias={30} />}
    </>}
  </div>
}
