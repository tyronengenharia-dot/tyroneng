import Link from 'next/link'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { ArrowLeft, Briefcase, CalendarClock, ExternalLink, FileSearch, FileText, History, Info } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoLeitura } from '@/components/licitacoes/AvisoLeitura'
import { falhasDaTela } from '@/lib/licitacaoLeituras'
import { Ato, SeloEvento, quandoLegivel, resumoMudancas, type EventoLicitacao } from '@/components/licitacoes/EventosLicitacao'
import { DocumentosCarregando, DocumentosOficiais } from '@/components/licitacoes/DocumentosOficiais'
import { COLUNAS_COPIA, type CopiaGuardada } from '@/lib/licitacaoGuarda'
import { BotaoFavorito, LevarParaMinhas, MarcarVista } from '@/components/licitacoes/OportunidadesCliente'
import { STATUS } from '@/lib/licitacaoPainel'
import { ROTA_OPORTUNIDADES, compararVersoes, diasAte, paginaOportunidade, rotuloPrazo } from '@/lib/licitacaoOportunidades'

// 2.062 · Página de cada oportunidade, com endereço estável (?chave=, porque a chave do PNCP tem "/").
// 2.056–2.058 campos com a fonte de origem; 2.063 abas de visão geral, prazos e histórico;
// 2.068 levar para Minhas licitações uma única vez; 2.059 documentos oficiais lidos do PNCP.

const ABAS = [
  { id: 'visao', nome: 'Visão geral', icone: Info },
  { id: 'documentos', nome: 'Documentos', icone: FileText },
  { id: 'prazos', nome: 'Prazos', icone: CalendarClock },
  { id: 'historico', nome: 'Histórico', icone: History },
] as const
type Aba = typeof ABAS[number]['id']

const COLUNAS = 'chave,fontes,dados,atualizada,primeira_observacao,municipio_unidade,ente_informante,objeto,orgao,orgao_cnpj,' +
  'localidade,modalidade,valor_estimado,publicada_em,abertura_em,encerramento_em,link,situacao_id,situacao,esfera,poder,uf,' +
  'unidade_ibge,unidade,processo,numero_compra,srp,amparo_legal,modo_disputa,instrumento,plataforma,atualizada_fonte'
interface Oportunidade {
  chave: string; fontes: string[]; dados: Record<string, unknown>; atualizada: string; primeira_observacao: string
  municipio_unidade: string | null; ente_informante: string | null; objeto: string | null; orgao: string | null
  orgao_cnpj: string | null; localidade: string | null; modalidade: string | null; valor_estimado: number | null
  publicada_em: string | null; abertura_em: string | null; encerramento_em: string | null; link: string | null
  situacao_id: number | null; situacao: string | null; esfera: string | null; poder: string | null; uf: string | null
  unidade_ibge: number | null; unidade: string | null; processo: string | null; numero_compra: string | null
  srp: boolean | null; amparo_legal: string | null; modo_disputa: string | null; instrumento: string | null
  plataforma: string | null; atualizada_fonte: string | null
}
interface Registro { fonte: string; identificador: string; observada_em: string }
interface Versao extends Registro { dados: Record<string, unknown> }

const ESFERA: Record<string, string> = { F: 'Federal', E: 'Estadual', M: 'Municipal', D: 'Distrital', N: 'Não se aplica' }
const PODER: Record<string, string> = { E: 'Executivo', L: 'Legislativo', J: 'Judiciário', N: 'Não se aplica' }

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const diaHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
const curto = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
const quando = (t: string | null, f = curto) => t && Number.isFinite(Date.parse(t)) ? f.format(Date.parse(t)) : null
const link = 'text-blue-300 hover:underline'
const cartao = 'rounded-xl border border-zinc-800 bg-zinc-900 p-5'

function cnpj(c: string | null) {
  return c && /^\d{14}$/.test(c) ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : c
}
function dominio(endereco: string) {
  try { return new URL(endereco).hostname } catch { return 'link externo' }
}

/** Linha de dado: rótulo, valor (ou "não informado") e, quando o registro tem uma só fonte, a origem. */
function Campo({ rotulo, valor, origem }: { rotulo: string; valor: React.ReactNode; origem?: string }) {
  const vazio = valor === null || valor === undefined || valor === ''
  return <div className="grid grid-cols-[11rem_1fr] gap-3 py-2 text-sm">
    <dt className="text-zinc-500">{rotulo}</dt>
    <dd className={vazio ? 'text-zinc-600' : 'text-zinc-200'}>{vazio ? 'Não informado' : valor}
      {!vazio && origem && <span className="ml-2 text-[11px] text-zinc-600">{origem}</span>}</dd>
  </div>
}


export default async function OportunidadePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const chave = String(Array.isArray(params.chave) ? params.chave[0] : params.chave ?? '').slice(0, 300)
  const aba: Aba = ABAS.some(a => a.id === params.aba) ? params.aba as Aba : 'visao'
  if (!chave) notFound()
  const db = await createSupabaseServer()
  const { data: o, error } = await db.from('licitacao_oportunidades').select(COLUNAS).eq('chave', chave).maybeSingle<Oportunidade>()
  if (error) return <p role="alert" className="m-6 rounded-lg border border-red-900 bg-red-950 p-4 text-sm text-red-200">Falha ao ler a oportunidade.</p>
  if (!o) notFound()

  const [registros, favorito, vinculo, consulta] = await Promise.all([
    db.from('licitacao_fonte_atual').select('fonte,identificador,observada_em').eq('chave', chave).order('fonte'),
    db.from('licitacao_favoritos').select('chave').eq('chave', chave).maybeSingle(),
    // Antes da 0044 a coluna não existe: sem vínculo conhecido.
    db.from('licitacoes').select('id,status,titulo').eq('oportunidade_chave', chave).maybeSingle(),
    db.from('licitacao_consulta').select('municipios_execucao').eq('chave', chave).maybeSingle(),
  ])
  const fontes = (registros.data ?? []) as Registro[]
  const porFonte = (tabela: 'licitacao_eventos' | 'licitacao_versoes_fonte', colunas: string, r: Registro) =>
    db.from(tabela).select(colunas).eq('fonte', r.fonte).eq('identificador', r.identificador)
  const [eventosPorFonte, versoesPorFonte, evidencias, guardaLida, copiasLidas] = await Promise.all([
    Promise.all(fontes.map(r => porFonte('licitacao_eventos', 'id,fonte,tipo,mudancas,ocorrido_em,ato,ato_consultado_em', r)
      .order('ocorrido_em', { ascending: false }).limit(50))),
    aba === 'historico'
      ? Promise.all(fontes.map(r => porFonte('licitacao_versoes_fonte', 'fonte,identificador,observada_em,dados', r)
        .order('observada_em', { ascending: false }).limit(40)))
      : Promise.resolve([]),
    (consulta.data?.municipios_execucao?.length ?? 0) > 0
      ? db.from('licitacao_evidencias_execucao').select('fonte,identificador,codigo_ibge,municipio,documento,url_documento,trecho,pagina,item_documento,verificado_em')
        .eq('chave', chave).order('municipio')
      : Promise.resolve({ data: [] }),
    // 1.041 · guarda e cópias (antes da 0047 as tabelas não existem: a aba mostra só o PNCP).
    aba === 'documentos' ? db.from('licitacao_guardas').select('verificada_em,erro').eq('chave', chave).maybeSingle() : Promise.resolve(null),
    aba === 'documentos' ? db.from('licitacao_documentos_guardados').select(COLUNAS_COPIA).eq('chave', chave) : Promise.resolve(null),
  ])
  const eventos = eventosPorFonte.flatMap(r => (r.data ?? []) as unknown as EventoLicitacao[])
    .map(e => ({ ...e, chave, favorito: false, objeto: o.objeto, orgao: o.orgao, localidade: o.localidade, modalidade: o.modalidade,
      situacao: o.situacao, encerramento_em: o.encerramento_em, link: o.link }))
    .sort((a, b) => b.ocorrido_em.localeCompare(a.ocorrido_em))
  const versoes = versoesPorFonte.map(r => (r.data ?? []) as unknown as Versao[])
  const ligada = vinculo.error ? null : vinculo.data as { id: string; status: string; titulo: string } | null
  const execucao = (consulta.data?.municipios_execucao ?? []) as string[]
  const agora = new Date().getTime()
  const prazo = rotuloPrazo(diasAte(o.encerramento_em, agora))
  const origem = o.fontes.length === 1 ? o.fontes[0] : undefined
  const complementar = typeof o.dados.informacaoComplementar === 'string' ? o.dados.informacaoComplementar : null
  const endereco = (a: Aba) => paginaOportunidade(chave, a === 'visao' ? undefined : a)
  const nova = agora - Date.parse(o.primeira_observacao) < 2 * 86_400_000
  // 2.087 · Sem as fontes não há alterações nem versões: a página diz o que faltou.
  const falhas = falhasDaTela('a página da oportunidade', [
    ['as fontes da oportunidade', registros], ['as alterações oficiais', eventosPorFonte], ['as versões lidas', versoesPorFonte],
    ['a marca de favorita', favorito], ['o município de execução', [consulta, evidencias]],
    ['a ligação com Minhas licitações', vinculo, true], ['os documentos guardados', [guardaLida, copiasLidas], true],
  ])

  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <Link href={ROTA_OPORTUNIDADES} className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-200">
      <ArrowLeft className="h-4 w-4" /> Voltar às oportunidades</Link>
    <AvisoLeitura partes={falhas} />

    <header className="space-y-4 rounded-xl border border-zinc-800 bg-gradient-to-br from-zinc-900 to-zinc-950 p-5">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {nova && <span className="rounded border border-emerald-800 bg-emerald-950 px-2 py-0.5 font-medium text-emerald-200">Nova</span>}
        {eventos[0] && <SeloEvento evento={eventos[0]} />}
        {o.situacao && <span className={`rounded px-2 py-0.5 font-medium ${o.situacao_id === 1 ? 'bg-zinc-800 text-zinc-300' : 'bg-amber-950 text-amber-200'}`}>{o.situacao}</span>}
        {o.fontes.map(f => <span key={f} className="rounded border border-zinc-700 px-2 py-0.5 text-zinc-300">{f}</span>)}
        {o.modalidade && <span className="text-zinc-400">{o.dados.modalidade as string ?? o.modalidade}</span>}
      </div>
      <h1 className="text-xl font-semibold leading-snug text-zinc-50">{o.objeto ?? 'Objeto não informado'}</h1>
      <p className="text-sm text-zinc-400">{o.orgao ?? 'Órgão não informado'}{o.municipio_unidade ? ` · ${o.municipio_unidade}` : ''}{o.uf ? `/${o.uf}` : ''}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-zinc-800 bg-black/30 p-3">
          <p className="text-xs text-zinc-500">Valor estimado</p>
          <p className="text-lg font-semibold text-emerald-300">{o.valor_estimado === null ? 'Não informado' : moeda.format(Number(o.valor_estimado))}</p>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-black/30 p-3">
          <p className="text-xs text-zinc-500">Prazo da proposta</p>
          <p className="text-lg font-semibold text-zinc-100">{quando(o.encerramento_em) ?? 'Não informado'}</p>
          {prazo && <p className={`text-xs ${prazo.cor}`}>{prazo.texto}</p>}
        </div>
        <div className="rounded-lg border border-zinc-800 bg-black/30 p-3">
          <p className="text-xs text-zinc-500">Em Minhas licitações</p>
          {ligada ? <Link href={`/admin/licitacao/minhas?id=${encodeURIComponent(ligada.id)}`} className="text-lg font-semibold text-[#FF8A5B] hover:underline">
            {STATUS[ligada.status as keyof typeof STATUS]?.rotulo ?? ligada.status} →</Link>
            : <p className="text-lg font-semibold text-zinc-500">Ainda não</p>}
          <p className="text-xs text-zinc-500">{ligada ? 'Já cadastrada; abre o controle' : 'Leve para controlar prazos e documentos'}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {!ligada && <LevarParaMinhas chave={o.chave} />}
        {ligada && <Link href={`/admin/licitacao/minhas?id=${encodeURIComponent(ligada.id)}`}
          className="inline-flex items-center gap-2 rounded-lg border border-[#FF5A1F] px-4 py-2 text-sm font-medium text-[#FF8A5B] hover:bg-[#FF5A1F]/10">
          <Briefcase className="h-4 w-4" /> Abrir em Minhas licitações</Link>}
        <BotaoFavorito chave={o.chave} inicial={!!favorito.data} />
        <MarcarVista chave={o.chave} />
        {o.link && <a href={o.link} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 text-sm ${link}`}>
          Edital na fonte oficial <ExternalLink className="h-3.5 w-3.5" /></a>}
        {o.plataforma && <a href={o.plataforma} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 text-sm ${link}`}>
          Sistema da disputa ({dominio(o.plataforma)}) <ExternalLink className="h-3.5 w-3.5" /></a>}
      </div>
    </header>

    <nav aria-label="Abas da oportunidade" className="flex gap-1 border-b border-zinc-800">
      {ABAS.map(a => <Link key={a.id} href={endereco(a.id)} aria-current={a.id === aba ? 'page' : undefined}
        className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm ${a.id === aba
          ? 'border-[#FF5A1F] text-zinc-100' : 'border-transparent text-zinc-400 hover:text-zinc-200'}`}>
        <a.icone className="h-4 w-4" /> {a.nome}{a.id === 'historico' && eventos.length ? ` (${eventos.length})` : ''}</Link>)}
    </nav>

    {aba === 'visao' && <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-5">
        <section className={cartao}>
          <h2 className="mb-1 font-semibold">Identificação</h2>
          <dl className="divide-y divide-zinc-800/70">
            <Campo rotulo="Número da compra" valor={o.numero_compra} origem={origem} />
            <Campo rotulo="Processo" valor={o.processo} origem={origem} />
            <Campo rotulo="Órgão" valor={o.orgao} origem={origem} />
            <Campo rotulo="CNPJ do órgão" valor={cnpj(o.orgao_cnpj)} origem={origem} />
            <Campo rotulo="Unidade compradora" valor={[o.unidade, o.municipio_unidade && `${o.municipio_unidade}${o.uf ? '/' + o.uf : ''}`].filter(Boolean).join(' · ')} origem={origem} />
            {o.ente_informante && <Campo rotulo="Ente informante" valor={o.ente_informante} origem="TCE-RJ" />}
            <Campo rotulo="Esfera e poder" valor={[o.esfera && (ESFERA[o.esfera] ?? o.esfera), o.poder && (PODER[o.poder] ?? o.poder)].filter(Boolean).join(' · ')} origem={origem} />
          </dl>
        </section>
        <section className={cartao}>
          <h2 className="mb-1 font-semibold">Como será a disputa</h2>
          <dl className="divide-y divide-zinc-800/70">
            <Campo rotulo="Modalidade" valor={(o.dados.modalidade as string) ?? o.modalidade} origem={origem} />
            <Campo rotulo="Modo de disputa" valor={o.modo_disputa} origem={origem} />
            <Campo rotulo="Instrumento" valor={o.instrumento} origem={origem} />
            <Campo rotulo="Amparo legal" valor={o.amparo_legal} origem={origem} />
            <Campo rotulo="Registro de preços" valor={o.srp === null ? null : o.srp ? 'Sim' : 'Não'} origem={origem} />
            <Campo rotulo="Sistema da disputa" valor={o.plataforma && <a href={o.plataforma} target="_blank" rel="noopener noreferrer" className={link}>{dominio(o.plataforma)} ↗</a>} origem={origem} />
            <Campo rotulo="Situação oficial" valor={o.situacao} origem={origem} />
          </dl>
        </section>
        <section className={cartao}>
          <h2 className="mb-2 font-semibold">Local de execução</h2>
          <p className="text-sm text-zinc-300">{execucao.length ? execucao.join(', ') : 'A confirmar no edital. O município da unidade compradora nem sempre é o da obra.'}</p>
          {((evidencias.data ?? []) as { fonte: string; identificador: string; codigo_ibge: number; municipio: string; documento: string; url_documento: string; trecho: string; pagina: number | null; item_documento: string | null; verificado_em: string }[])
            .map(e => <div key={[e.fonte, e.identificador, e.codigo_ibge].join('|')} className="mt-3 space-y-1 text-xs">
              <strong>{e.municipio}</strong>
              <blockquote className="border-l-2 border-zinc-600 pl-3 text-zinc-300">{e.trecho}</blockquote>
              <a className={link} href={e.url_documento + (e.pagina ? '#page=' + e.pagina : '')} target="_blank" rel="noreferrer">
                {e.documento}{e.pagina && ' · pág. ' + e.pagina}{e.item_documento && ' · ' + e.item_documento} ↗</a>
            </div>)}
          <Link className={`mt-3 inline-block text-xs ${link}`} href={`${ROTA_OPORTUNIDADES}/revisao?${new URLSearchParams({ chave })}`}>Revisar localização</Link>
        </section>
        {complementar && <section className={cartao}>
          <h2 className="mb-2 font-semibold">Informação complementar da fonte</h2>
          <p className="whitespace-pre-line text-sm text-zinc-300">{complementar}</p>
        </section>}
      </div>
      <aside className="space-y-5">
        <section className={cartao}>
          <h2 className="mb-3 flex items-center gap-1.5 font-semibold"><FileSearch className="h-4 w-4 text-zinc-400" /> Fontes deste registro</h2>
          <ul className="space-y-3 text-xs">{fontes.map(r => <li key={r.fonte + r.identificador} className="space-y-0.5">
            <p className="font-medium text-zinc-200">{r.fonte}</p>
            <p className="break-all text-zinc-500">{r.identificador}</p>
            <p className="text-zinc-500">Última versão lida em {quando(r.observada_em)}</p>
          </li>)}</ul>
          {o.fontes.length > 1 && <p className="mt-3 text-xs text-zinc-500">O mesmo certame veio de {o.fontes.length} fontes; os campos mostram o registro consolidado.</p>}
          <p className="mt-3 text-xs text-zinc-500">Encontrada em {quando(o.primeira_observacao)} · atualizada em {quando(o.atualizada)}</p>
        </section>
      </aside>
    </div>}

    {aba === 'documentos' && <Suspense fallback={<DocumentosCarregando />}>
      <DocumentosOficiais chave={chave} pncp={fontes.find(r => r.fonte === 'PNCP')?.identificador ?? null} fontes={o.fontes}
        linkFonte={o.link} linkHistorico={endereco('historico')}
        copias={(copiasLidas?.data ?? []) as unknown as CopiaGuardada[]}
        guarda={!guardaLida || guardaLida.error || copiasLidas?.error ? null
          : { ativa: !!guardaLida.data, verificadaEm: guardaLida.data?.verificada_em ?? null, erro: guardaLida.data?.erro ?? null }} />
    </Suspense>}

    {aba === 'prazos' && <section className={cartao}>
      <h2 className="mb-4 font-semibold">Linha do tempo</h2>
      <ol className="relative space-y-6 border-l border-zinc-700 pl-6">
        {[
          { nome: 'Publicação', em: o.publicada_em, texto: 'Edital publicado na fonte.' },
          { nome: 'Abertura das propostas', em: o.abertura_em, texto: 'A partir daqui a fonte aceita o envio de propostas.' },
          { nome: 'Prazo da proposta', em: o.encerramento_em, texto: 'Último momento para enviar a proposta; em geral, início da sessão pública.' },
        ].map(p => {
          const passou = p.em ? Date.parse(p.em) < agora : false
          return <li key={p.nome} className="relative">
            <span className={`absolute -left-[1.95rem] top-1 h-3 w-3 rounded-full border-2 ${!p.em ? 'border-zinc-700 bg-zinc-900' : passou ? 'border-zinc-500 bg-zinc-500' : 'border-[#FF5A1F] bg-black'}`} />
            <p className="text-sm font-medium text-zinc-100">{p.nome}</p>
            <p className="text-sm text-zinc-300">{quando(p.em, diaHora) ?? 'Não informado pela fonte'}</p>
            <p className="text-xs text-zinc-500">{p.texto}{p.em && origem ? ` Origem: ${origem}.` : ''}</p>
          </li>
        })}
      </ol>
      {prazo && <p className={`mt-5 text-sm ${prazo.cor}`}>Prazo da proposta: {prazo.texto}.</p>}
      <p className="mt-2 text-xs text-zinc-500">Horários de Brasília. Visita técnica, impugnação e esclarecimentos dependem do edital (leitura dos documentos, Fase 3).</p>
    </section>}

    {aba === 'historico' && <div className="space-y-5">
      <section className={cartao}>
        <h2 className="mb-1 font-semibold">Alterações oficiais</h2>
        <p className="mb-3 text-xs text-zinc-400">Suspensões, revogações, anulações, reaberturas e retificações detectadas nas fontes, com o ato quando o PNCP o publica.</p>
        {!eventos.length ? <p className="text-sm text-zinc-500">Nenhuma alteração registrada.</p>
          : <ul className="space-y-3">{eventos.map(e => <li key={e.id} className="space-y-2 rounded-lg border border-zinc-800 p-3">
            <p className="text-xs text-zinc-400"><SeloEvento evento={e} /> {quandoLegivel(e.ocorrido_em)} · {e.fonte}</p>
            <ul className="text-xs text-zinc-300">{resumoMudancas(e.mudancas).map(l => <li key={l}>{l}</li>)}</ul>
            <Ato evento={e} />
          </li>)}</ul>}
      </section>
      <section className={cartao}>
        <h2 className="mb-1 font-semibold">Versões lidas</h2>
        <p className="mb-3 text-xs text-zinc-400">Cada vez que a fonte mudou algum dado, uma versão nova foi guardada. Mostra o que mudou em cada uma (até 40 por fonte).</p>
        {fontes.map((r, i) => {
          const lista = versoes[i] ?? []
          return <div key={r.fonte + r.identificador} className="mb-4 last:mb-0">
            <p className="mb-2 text-sm font-medium">{r.fonte} · {lista.length} {lista.length === 1 ? 'versão' : 'versões'}</p>
            <ol className="space-y-1.5 text-xs">{lista.map((v, j) => {
              const anterior = lista[j + 1]
              const c = anterior ? compararVersoes(anterior.dados, v.dados) : null
              return <li key={v.observada_em} className="flex gap-3">
                <span className="w-32 shrink-0 text-zinc-500">{quando(v.observada_em)}</span>
                <span className="space-y-0.5 text-zinc-300">{!c ? 'Primeira leitura' : <>
                  {c.mudou.length > 0 && <span className="block"><span className="text-amber-300">Mudou:</span> {c.mudou.join(', ')}</span>}
                  {c.novos.length > 0 && <span className="block text-zinc-500">Passou a trazer: {c.novos.join(', ')}</span>}
                  {!c.mudou.length && !c.novos.length && 'Sem mudança nos campos principais'}</>}</span>
              </li>
            })}</ol>
          </div>
        })}
      </section>
    </div>}
  </div>
}
