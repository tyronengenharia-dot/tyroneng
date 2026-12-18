'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabaseClient'
import { Btn, Input, LoadingSpinner, Modal, Select } from '@/components/ui'
import { cn, fmtCurrency, fmtDate } from '@/lib/utils'
import { linkParaCliente } from '@/lib/obraDocumentos'

// Aba "Obra Aberta" da obra (Fase 4.06): o que o cliente vê no painel.
// Tudo aqui usa a sessão da equipe (RLS equipe_tudo). O cliente não lê estas
// tabelas: o painel dele passa pelas funções painel_* (migration 0048).

type Props = { obra_id: string }

type Config = { ativo: boolean; capa_url: string | null; capa_posicao: string | null; apresentacao: string | null }
type Acesso = {
  id: string
  email: string
  nome: string
  papel: 'titular' | 'familia' | 'arquiteto' | 'outro'
  pode_aprovar: boolean
  ativo: boolean
  convite_enviado_em: string | null
  ultimo_acesso_em: string | null
}
export type Decisao = {
  id: string
  titulo: string
  descricao: string | null
  valor: number
  prazo_dias: number
  responder_ate: string | null
  status: 'pendente' | 'aprovada' | 'recusada' | 'cancelada'
  aditivo_planilha_id: string | null
  criada_em: string
  decidida_em: string | null
  decidida_por_nome: string | null
  comentario_cliente: string | null
}
type DiarioLinha = { id: string; data: string; numero: number | null; visivel_cliente: boolean; fotos: unknown[] | null }
type DocLinha = { id: string; nome: string; tipo: string | null; visivel_cliente: boolean; url: string | null }
export type Aditivo = { id: string; aditivo_numero: number; status: string }

const PAPEIS = [
  { value: 'titular', label: 'Titular do contrato' },
  { value: 'familia', label: 'Família' },
  { value: 'arquiteto', label: 'Arquitetura' },
  { value: 'outro', label: 'Convidado' },
]

const STATUS_DECISAO: Record<Decisao['status'], string> = {
  pendente: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  aprovada: 'bg-green-500/10 text-green-400 border-green-500/20',
  recusada: 'bg-red-500/10 text-red-400 border-red-500/20',
  cancelada: 'bg-white/5 text-white/40 border-white/10',
}

function quando(ts: string | null) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
}

type Avisos = { pendentes: { tipo: string; criado_em: string }[]; ultimoEnvio: string | null; desligados: Set<string> }
const ROTULO_AVISO: Record<string, string> = { decisao: 'decisão', diario: 'diário', medicao: 'medição aprovada', pagamento: 'pagamento' }

type UsoFotos = { bytes: number; arquivos: number; total_bucket: number; total_projeto: number; soltas: string[]; soltas_bytes: number }

/** 1536 → "1,5 KB" (base 1024, como o painel do Supabase) */
function tamanho(b: number) {
  const v = Math.max(0, Number(b) || 0)
  if (v < 1024) return `${v} B`
  const [u, d] = v < 1024 ** 2 ? ['KB', 1024] : v < 1024 ** 3 ? ['MB', 1024 ** 2] : ['GB', 1024 ** 3]
  const x = v / (d as number)
  return `${x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 1 : 0 })} ${u}`
}

function Bloco({ titulo, sub, acao, children }: { titulo: string; sub?: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-white">{titulo}</p>
          {sub && <p className="mt-0.5 text-xs text-white/35">{sub}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  )
}

function Chave({ ligada, onClick, rotulo, disabled }: { ligada: boolean; onClick: () => void; rotulo: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligada}
      aria-label={rotulo}
      disabled={disabled}
      onClick={onClick}
      className={cn('relative h-5 w-9 flex-none rounded-full transition-colors disabled:opacity-40', ligada ? 'bg-green-500/70' : 'bg-white/15')}
    >
      <span className={cn('absolute top-0.5 size-4 rounded-full bg-white transition-all', ligada ? 'left-[18px]' : 'left-0.5')} />
    </button>
  )
}

export function ObraAbertaTab({ obra_id }: Props) {
  const [carregando, setCarregando] = useState(true)
  const [semMigracao, setSemMigracao] = useState<string | null>(null)
  const [config, setConfig] = useState<Config>({ ativo: false, capa_url: null, capa_posicao: null, apresentacao: null })
  const [existeConfig, setExisteConfig] = useState(false)
  const [acessos, setAcessos] = useState<Acesso[]>([])
  const [decisoes, setDecisoes] = useState<Decisao[]>([])
  const [diarios, setDiarios] = useState<DiarioLinha[]>([])
  const [docs, setDocs] = useState<DocLinha[]>([])
  const [aditivos, setAditivos] = useState<Aditivo[]>([])
  const [usoFotos, setUsoFotos] = useState<UsoFotos | 'sem-migracao' | null>(null)
  const [avisos, setAvisos] = useState<Avisos | 'sem-migracao' | null>(null)
  const [avisando, setAvisando] = useState(false)
  // 5.04 (0057): quem o titular convidou e quem ele removeu. Sem a 0057, fica vazio.
  // 5.06 (0060): aparelhos com notificação, por e-mail. Sem a 0060, fica vazio.
  const [aparelhos, setAparelhos] = useState<Map<string, string[]>>(new Map())
  const [origem, setOrigem] = useState<Map<string, { convidado_por: string | null; removido_em: string | null }>>(new Map())
  const [limpando, setLimpando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [modalAcesso, setModalAcesso] = useState(false)
  const [modalDecisao, setModalDecisao] = useState(false)
  const [enviando, setEnviando] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const [c, a, d, di, dc, ad, fu, av, ae, og, pp] = await Promise.all([
      supabase.from('obra_painel').select('ativo, capa_url, capa_posicao, apresentacao').eq('obra_id', obra_id).maybeSingle(),
      supabase.from('obra_acessos').select('id, email, nome, papel, pode_aprovar, ativo, convite_enviado_em, ultimo_acesso_em').eq('obra_id', obra_id).order('criado_em'),
      supabase.from('obra_decisoes').select('id, titulo, descricao, valor, prazo_dias, responder_ate, status, aditivo_planilha_id, criada_em, decidida_em, decidida_por_nome, comentario_cliente').eq('obra_id', obra_id).order('criada_em', { ascending: false }),
      supabase.from('diarios_obra').select('id, data, numero, visivel_cliente, fotos').eq('obra_id', obra_id).order('data', { ascending: false }),
      supabase.from('documentos_obras').select('id, nome, tipo, visivel_cliente, url').eq('obra_id', obra_id).order('created_at', { ascending: false }),
      supabase.from('planilhas').select('id, aditivo_numero, status').eq('obra_id', obra_id).eq('tipo', 'aditivo').order('aditivo_numero'),
      supabase.rpc('obra_fotos_uso', { p_obra_id: obra_id }),
      supabase.from('obra_avisos').select('tipo, criado_em, enviado_em').eq('obra_id', obra_id).order('criado_em', { ascending: false }).limit(300),
      supabase.from('obra_acessos').select('id, avisos_email').eq('obra_id', obra_id),
      supabase.from('obra_acessos').select('id, convidado_por, removido_em').eq('obra_id', obra_id),
      supabase.from('painel_push').select('email, aparelho'),
    ])
    {
      const m = new Map<string, string[]>()
      for (const x of (pp.error ? [] : pp.data ?? []) as { email: string; aparelho: string | null }[]) m.set(x.email, [...(m.get(x.email) ?? []), x.aparelho ?? 'aparelho'])
      setAparelhos(m)
    }
    setOrigem(og.error ? new Map() : new Map(((og.data ?? []) as { id: string; convidado_por: string | null; removido_em: string | null }[]).map(x => [x.id, x])))
    // Só conta como "migration faltando" o que as migrations do painel criam:
    // as 3 tabelas (0048) e a coluna visivel_cliente (0048 no diário, 0051 nos
    // documentos). Qualquer outro erro aparece como erro, para não esconder a causa.
    const faltaTabela = [c.error, a.error, d.error].some(e => e && (e.code === '42P01' || e.code === 'PGRST205'))
    const faltaColuna = [di.error, dc.error].some(e => e && (e.code === '42703' || e.code === 'PGRST204') && e.message.includes('visivel_cliente'))
    setSemMigracao(faltaTabela ? '0048_obra_aberta_painel.sql' : faltaColuna ? (di.error ? '0048_obra_aberta_painel.sql' : '0051_obra_aberta_documentos.sql') : null)
    const outro = [c.error, a.error, d.error, di.error, dc.error, ad.error].find(e => e && !['42P01', 'PGRST205', '42703', 'PGRST204'].includes(e.code))
    if (outro) {
      console.error('[obra-aberta] carga', outro.code, outro.message)
      toast.error(`Não foi possível carregar tudo (${outro.code}). Recarregue a página.`)
    }
    if (c.data) {
      setConfig(c.data as Config)
      setExisteConfig(true)
    }
    setAcessos((a.data as Acesso[]) ?? [])
    setDecisoes(((d.data as Decisao[]) ?? []).map(x => ({ ...x, valor: Number(x.valor), prazo_dias: Number(x.prazo_dias) })))
    setDiarios((di.data as DiarioLinha[]) ?? [])
    setDocs((dc.data as DocLinha[]) ?? [])
    setAditivos((ad.data as Aditivo[]) ?? [])
    // Espaço das fotos (0054). Sem a função: aviso só neste bloco.
    setUsoFotos(fu.error ? (fu.error.code === 'PGRST202' || fu.error.code === '42883' ? 'sem-migracao' : null) : (fu.data as UsoFotos))
    // Avisos por e-mail (0055). Sem a tabela: aviso só neste bloco.
    if (av.error || ae.error) setAvisos(av.error?.code === 'PGRST205' || av.error?.code === '42P01' || ae.error?.code === '42703' ? 'sem-migracao' : null)
    else {
      const linhas = (av.data ?? []) as { tipo: string; criado_em: string; enviado_em: string | null }[]
      setAvisos({
        pendentes: linhas.filter(x => !x.enviado_em),
        ultimoEnvio: linhas.map(x => x.enviado_em).filter((x): x is string => !!x).sort().at(-1) ?? null,
        desligados: new Set(((ae.data ?? []) as { id: string; avisos_email: boolean }[]).filter(x => !x.avisos_email).map(x => x.id)),
      })
    }
    setCarregando(false)
  }, [obra_id])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial da aba (busca no banco e preenche o estado)
    carregar()
  }, [carregar])

  async function salvarConfig(novo: Partial<Config>) {
    const proximo = { ...config, ...novo }
    setSalvando(true)
    const { error } = await supabase.from('obra_painel').upsert({
      obra_id,
      ativo: proximo.ativo,
      capa_url: proximo.capa_url?.trim() || null,
      capa_posicao: proximo.capa_posicao?.trim() || null,
      apresentacao: proximo.apresentacao?.trim() || null,
      atualizado_em: new Date().toISOString(),
    })
    setSalvando(false)
    if (error) {
      toast.error(error.message.includes('capa_https') ? 'A capa precisa ser um endereço https://' : 'Não foi possível salvar')
      return false
    }
    setConfig(proximo)
    setExisteConfig(true)
    return true
  }

  async function alternarPainel() {
    if (!config.ativo && !acessos.some(a => a.ativo)) {
      toast.error('Cadastre ao menos uma pessoa antes de ligar o painel')
      return
    }
    if (await salvarConfig({ ativo: !config.ativo })) toast.success(config.ativo ? 'Painel desligado' : 'Painel ligado para o cliente')
  }

  async function atualizarAcesso(id: string, campos: Partial<Acesso>) {
    const { error } = await supabase.from('obra_acessos').update(campos).eq('id', id)
    if (error) return toast.error('Não foi possível atualizar')
    setAcessos(l => l.map(a => (a.id === id ? { ...a, ...campos } : a)))
  }

  async function removerAcesso(a: Acesso) {
    if (!confirm(`Remover o acesso de ${a.nome}? Ele deixa de ver a obra imediatamente.`)) return
    const { error } = await supabase.from('obra_acessos').delete().eq('id', a.id)
    if (error) return toast.error('Não foi possível remover')
    setAcessos(l => l.filter(x => x.id !== a.id))
  }

  async function enviarConvite(a: Acesso) {
    if (!config.ativo) {
      toast.error('Ligue o painel antes de convidar: com ele desligado, o código de acesso não é enviado')
      return
    }
    setEnviando(a.id)
    const r = await fetch('/api/painel/convite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acesso_id: a.id }),
    })
    setEnviando(null)
    const corpo = await r.json().catch(() => ({}))
    if (!r.ok) return toast.error(corpo.erro ?? 'Falha no envio')
    toast.success(`Convite enviado para ${a.email}`)
    setAcessos(l => l.map(x => (x.id === a.id ? { ...x, convite_enviado_em: new Date().toISOString() } : x)))
  }

  async function cancelarDecisao(d: Decisao) {
    if (!confirm(`Cancelar "${d.titulo}"? Ela some do painel do cliente.`)) return
    const { error } = await supabase.from('obra_decisoes').update({ status: 'cancelada' }).eq('id', d.id)
    if (error) return toast.error(error.message)
    setDecisoes(l => l.map(x => (x.id === d.id ? { ...x, status: 'cancelada' } : x)))
  }

  async function enviarAvisos() {
    setAvisando(true)
    const resp = await fetch('/api/painel/avisos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ obra_id }),
    }).catch(() => null)
    setAvisando(false)
    const r = (await resp?.json().catch(() => null)) as {
      erro?: string
      erro_email?: string
      enviados?: number
      falhas?: number
      sem_destinatario?: number
      push?: { enviados?: number; pulado?: string }
    } | null
    if (!resp?.ok || !r) return toast.error(r?.erro ?? 'Não foi possível enviar os avisos')
    if (r.push?.enviados) toast.success(`${r.push.enviados} notificação(ões) no celular enviada(s)`)
    else if (r.push?.pulado) toast('Notificações no celular saem só das 8h às 21h; as pendentes vão no próximo horário')
    if (r.erro_email) toast.error(r.erro_email)
    else if (r.enviados) toast.success(`${r.enviados} e-mail(s) enviado(s)`)
    else if (r.sem_destinatario) toast('Nada enviado: ninguém com avisos ligados que já tenha sido convidado ou entrado')
    else if (r.falhas) toast.error('O serviço de e-mail recusou. Confira o remetente verificado no Resend.')
    else toast('Nada pendente para enviar')
    carregar()
  }

  async function limparSoltas() {
    if (!usoFotos || usoFotos === 'sem-migracao' || !usoFotos.soltas.length) return
    if (!confirm(`Apagar ${usoFotos.soltas.length} arquivo(s) de foto que nenhum diário usa (${tamanho(usoFotos.soltas_bytes)})? Não dá para desfazer.`)) return
    setLimpando(true)
    const { error } = await supabase.storage.from('obra-fotos').remove(usoFotos.soltas)
    setLimpando(false)
    if (error) return toast.error('Não foi possível apagar')
    toast.success('Espaço liberado')
    carregar()
  }

  async function alternarDiario(id: string, v: boolean) {
    const { error } = await supabase.from('diarios_obra').update({ visivel_cliente: v }).eq('id', id)
    if (error) return toast.error('Não foi possível atualizar')
    setDiarios(l => l.map(x => (x.id === id ? { ...x, visivel_cliente: v } : x)))
  }

  async function alternarDoc(id: string, v: boolean) {
    const { error } = await supabase.from('documentos_obras').update({ visivel_cliente: v }).eq('id', id)
    if (error) return toast.error('Não foi possível atualizar')
    setDocs(l => l.map(x => (x.id === id ? { ...x, visivel_cliente: v } : x)))
  }

  if (carregando) return <LoadingSpinner />

  if (semMigracao) {
    return (
      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6 text-sm leading-relaxed text-amber-200/80">
        <p className="font-semibold text-amber-300">Painel do cliente: falta aplicar uma migration no banco</p>
        <p className="mt-2">
          Aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/{semMigracao}</code> no SQL Editor do Supabase e
          recarregue esta página.
        </p>
      </div>
    )
  }

  const pendentes = decisoes.filter(d => d.status === 'pendente').length
  const acessosAtivos = acessos.filter(a => a.ativo).length
  const urlPainel = `/painel/obra/${obra_id}`

  return (
    <div className="space-y-5">
      {/* ── Cabeçalho ─────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-transparent p-5">
        <div className="flex items-center gap-4">
          <Chave ligada={config.ativo} onClick={alternarPainel} rotulo="Painel ligado para o cliente" disabled={salvando} />
          <div>
            <p className="text-base font-semibold text-white">
              Obra Aberta · {config.ativo ? <span className="text-green-400">ligado</span> : <span className="text-white/40">desligado</span>}
            </p>
            <p className="mt-0.5 text-xs text-white/35">
              {acessosAtivos} pessoa{acessosAtivos === 1 ? '' : 's'} com acesso · {pendentes} {pendentes === 1 ? 'decisão aguardando' : 'decisões aguardando'} o cliente
            </p>
          </div>
        </div>
        <a href={urlPainel} target="_blank" rel="noopener" className="rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-white/90">
          Ver como o cliente ↗
        </a>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* ── Apresentação ─────────────────────────────────────────── */}
        <Bloco titulo="Capa e mensagem" sub="O que o cliente vê no topo do painel">
          <FormConfig config={config} salvando={salvando} existe={existeConfig} onSalvar={async c => { if (await salvarConfig(c)) toast.success('Salvo') }} />
        </Bloco>

        {/* ── Acessos ──────────────────────────────────────────────── */}
        <Bloco
          titulo="Quem acompanha"
          sub="Cada pessoa entra com o próprio e-mail, por código, sem senha"
          acao={<Btn variant="primary" onClick={() => setModalAcesso(true)}>+ Pessoa</Btn>}
        >
          {acessos.length ? (
            <ul className="divide-y divide-white/[0.06]">
              {acessos.map(a => (
                <li key={a.id} className={cn('flex flex-wrap items-center justify-between gap-3 py-3', !a.ativo && 'opacity-50')}>
                  <div className="min-w-0">
                    <p className="text-sm text-white">
                      {a.nome} <span className="text-white/35">· {PAPEIS.find(p => p.value === a.papel)?.label}</span>
                    </p>
                    <p className="truncate text-xs text-white/40">{a.email}</p>
                    <p className="mt-0.5 text-[11px] text-white/30">
                      Convite: {quando(a.convite_enviado_em)} · Último acesso: {quando(a.ultimo_acesso_em)}
                      {origem.get(a.id)?.convidado_por && <> · convidado por {acessos.find(x => x.id === origem.get(a.id)?.convidado_por)?.nome ?? 'o titular'}</>}
                      {!a.ativo && origem.get(a.id)?.removido_em && <> · removido pelo titular em {quando(origem.get(a.id)!.removido_em)}</>}
                      {a.ativo && aparelhos.get(a.email.toLowerCase())?.length ? <> · notificação em {aparelhos.get(a.email.toLowerCase())!.join(', ')}</> : null}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-[11px] text-white/45">
                      <Chave ligada={a.pode_aprovar} onClick={() => atualizarAcesso(a.id, { pode_aprovar: !a.pode_aprovar })} rotulo={`${a.nome} pode aprovar decisões`} />
                      aprova
                    </label>
                    <label className="flex items-center gap-2 text-[11px] text-white/45">
                      <Chave ligada={a.ativo} onClick={() => atualizarAcesso(a.id, { ativo: !a.ativo })} rotulo={`Acesso de ${a.nome} ativo`} />
                      ativo
                    </label>
                    <Btn onClick={() => enviarConvite(a)} disabled={enviando === a.id || !a.ativo}>
                      {enviando === a.id ? 'Enviando…' : a.convite_enviado_em ? 'Reenviar' : 'Convidar'}
                    </Btn>
                    <Btn variant="danger" onClick={() => removerAcesso(a)} aria-label={`Remover ${a.nome}`}>✕</Btn>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-white/35">Ninguém ainda. Cadastre o titular do contrato (com permissão de aprovar) e quem mais ele autorizar.</p>
          )}
        </Bloco>
      </div>

      {/* ── Decisões ─────────────────────────────────────────────────── */}
      <Bloco
        titulo="Decisões para o cliente"
        sub="Alterações com impacto em custo ou prazo. Só o cliente aprova ou recusa, pelo painel; depois disso ninguém altera."
        acao={<Btn variant="primary" onClick={() => setModalDecisao(true)}>+ Decisão</Btn>}
      >
        {decisoes.length ? (
          <ul className="divide-y divide-white/[0.06]">
            {decisoes.map(d => (
              <li key={d.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-white">{d.titulo}</p>
                  <p className="mt-0.5 font-mono text-xs text-white/40">
                    {d.valor >= 0 ? '+' : '−'}{fmtCurrency(Math.abs(d.valor))} · {d.prazo_dias >= 0 ? '+' : '−'}{Math.abs(d.prazo_dias)} dias
                    {d.aditivo_planilha_id ? ` · Aditivo nº ${aditivos.find(x => x.id === d.aditivo_planilha_id)?.aditivo_numero ?? '?'}` : ''}
                    {d.responder_ate ? ` · até ${fmtDate(d.responder_ate)}` : ''}
                  </p>
                  {d.status !== 'pendente' && d.status !== 'cancelada' && (
                    <p className="mt-1 text-xs text-white/50">
                      {d.decidida_por_nome} em {quando(d.decidida_em)}
                      {d.comentario_cliente ? ` — “${d.comentario_cliente}”` : ''}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn('rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize', STATUS_DECISAO[d.status])}>{d.status}</span>
                  {d.status === 'pendente' && <Btn onClick={() => cancelarDecisao(d)}>Cancelar</Btn>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-white/35">Nenhuma decisão enviada. Ao montar um aditivo, crie a decisão ligada a ele e feche o aditivo só depois da aprovação.</p>
        )}
      </Bloco>

      <div className="grid gap-5 xl:grid-cols-2">
        <Bloco titulo="Diário no painel" sub="Serviços, clima, efetivo e fotos. Observações e ocorrências nunca aparecem para o cliente.">
          {diarios.length ? (
            <ul className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto pr-1">
              {diarios.map(x => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-white/70">
                    {fmtDate(x.data)} {x.numero ? <span className="text-white/35">· nº {x.numero}</span> : null}
                    <span className="text-white/30"> · {Array.isArray(x.fotos) ? x.fotos.length : 0} foto(s)</span>
                  </span>
                  <Chave ligada={x.visivel_cliente} onClick={() => alternarDiario(x.id, !x.visivel_cliente)} rotulo={`Diário de ${fmtDate(x.data)} visível ao cliente`} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-white/35">Sem registros no diário.</p>
          )}
        </Bloco>

        <Bloco titulo="Documentos no painel" sub="Só os marcados aparecem para o cliente: arquivo enviado pela aba Docs & Contratos, ou link https que abra para ele">
          {docs.length ? (
            <ul className="max-h-80 divide-y divide-white/[0.06] overflow-y-auto pr-1">
              {docs.map(x => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate text-white/70">
                    {x.nome} <span className="text-white/30">· {x.tipo ?? 'outro'}</span>
                    {linkParaCliente(x.url, obra_id) === 'sem-link' && <span className="text-amber-400/80"> · sem link</span>}
                    {linkParaCliente(x.url, obra_id) === 'so-equipe' && <span className="text-amber-400/80"> · arquivo só da equipe: reenvie pela aba Docs & Contratos</span>}
                  </span>
                  <Chave ligada={x.visivel_cliente} onClick={() => alternarDoc(x.id, !x.visivel_cliente)} rotulo={`${x.nome} visível ao cliente`} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-white/35">Sem documentos na aba Docs & Contratos.</p>
          )}
        </Bloco>
      </div>

      <Bloco
        titulo="Avisos por e-mail"
        sub="Decisão nova sai na hora seguinte; diário, medição aprovada e pagamento vão num resumo às 19h. Recebe quem já foi convidado ou entrou e não desligou os avisos."
        acao={
          avisos && avisos !== 'sem-migracao' && avisos.pendentes.length > 0 ? (
            <Btn onClick={enviarAvisos} disabled={avisando}>{avisando ? 'Enviando…' : 'Enviar agora'}</Btn>
          ) : undefined
        }
      >
        {avisos === 'sem-migracao' ? (
          <p className="text-sm text-amber-200/80">
            Para avisar o cliente por e-mail, aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/0055_obra_avisos.sql</code> no SQL Editor.
          </p>
        ) : avisos ? (
          <div className="space-y-2 text-sm text-white/60">
            <p>
              {avisos.pendentes.length
                ? <>Na fila: <strong className="font-semibold text-white">{avisos.pendentes.length}</strong> ({Object.entries(avisos.pendentes.reduce<Record<string, number>>((m, x) => ({ ...m, [x.tipo]: (m[x.tipo] ?? 0) + 1 }), {})).map(([t, n]) => `${n} ${ROTULO_AVISO[t] ?? t}`).join(', ')})</>
                : 'Nada na fila.'}
              <span className="text-white/35"> · Último envio: {avisos.ultimoEnvio ? quando(avisos.ultimoEnvio) : 'nenhum'}</span>
            </p>
            <p className="text-white/45">
              Recebem:{' '}
              {acessos.filter(a => a.ativo && !avisos.desligados.has(a.id) && (a.convite_enviado_em || a.ultimo_acesso_em)).map(a => a.nome).join(', ') || 'ninguém ainda (convide alguém em Quem acompanha)'}
              {acessos.some(a => avisos.desligados.has(a.id)) && (
                <span className="text-white/30"> · Desligaram: {acessos.filter(a => avisos.desligados.has(a.id)).map(a => a.nome).join(', ')}</span>
              )}
            </p>
          </div>
        ) : (
          <p className="text-sm text-white/35">Não foi possível ler os avisos agora.</p>
        )}
      </Bloco>

      <Bloco titulo="Fotos guardadas" sub="Fotos enviadas pelo diário, no armazenamento privado. Só existem as que a equipe enviou.">
        {usoFotos === 'sem-migracao' ? (
          <p className="text-sm text-amber-200/80">
            Para enviar fotos pelo diário, aplique <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/0054_obra_fotos.sql</code> no SQL Editor.
          </p>
        ) : usoFotos ? (
          <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
            <div className="flex flex-wrap gap-x-8 gap-y-2 text-white/60">
              <span>Esta obra: <strong className="font-semibold text-white">{tamanho(usoFotos.bytes)}</strong> <span className="text-white/35">· {Math.ceil(usoFotos.arquivos / 2)} foto(s)</span></span>
              <span>Fotos de todas as obras: {tamanho(usoFotos.total_bucket)}</span>
              <span>Projeto inteiro: {tamanho(usoFotos.total_projeto)} <span className="text-white/35">(plano gratuito do Supabase: 1 GB; Pro: 100 GB)</span></span>
            </div>
            {usoFotos.soltas.length > 0 ? (
              <Btn onClick={limparSoltas} disabled={limpando}>
                {limpando ? 'Apagando…' : `Liberar ${tamanho(usoFotos.soltas_bytes)} · ${usoFotos.soltas.length} arquivo(s) sem diário`}
              </Btn>
            ) : (
              <span className="text-xs text-white/35">Nada para limpar</span>
            )}
          </div>
        ) : (
          <p className="text-sm text-white/35">Não foi possível ler o espaço agora.</p>
        )}
      </Bloco>

      <p className="px-1 text-xs leading-relaxed text-white/30">
        O cliente nunca vê custo planejado, custo real, BDI, margem, preços de fornecedor, lista de compras, contas, empréstimos ou riscos. Ele vê: cronograma
        e avanço, diário liberado, planilha de venda e aditivos fechados, medições aprovadas/pagas, documentos marcados e as decisões.
      </p>

      {modalAcesso && <ModalAcesso obra_id={obra_id} temTitular={acessos.some(a => a.papel === 'titular')} onClose={() => setModalAcesso(false)} onCriado={a => setAcessos(l => [...l, a])} />}
      {modalDecisao && <ModalDecisao obra_id={obra_id} aditivos={aditivos} onClose={() => setModalDecisao(false)} onCriada={d => setDecisoes(l => [d, ...l])} />}
    </div>
  )
}

// ── Formulário da capa ─────────────────────────────────────────────────────────

function FormConfig({ config, salvando, existe, onSalvar }: { config: Config; salvando: boolean; existe: boolean; onSalvar: (c: Partial<Config>) => void }) {
  const [capa, setCapa] = useState(config.capa_url ?? '')
  const [posicao, setPosicao] = useState(config.capa_posicao ?? '')
  const [msg, setMsg] = useState(config.apresentacao ?? '')
  return (
    <div className="space-y-4">
      <Input label="Foto de capa (endereço https)" placeholder="https://… (foto horizontal da obra)" value={capa} onChange={e => setCapa(e.target.value)} />
      {capa.startsWith('https://') && (
        // eslint-disable-next-line @next/next/no-img-element -- prévia da capa externa
        <img src={capa} alt="" className="h-28 w-full rounded-xl object-cover opacity-80" style={{ objectPosition: posicao || 'center' }} />
      )}
      <Input label="Recorte da capa (opcional)" placeholder="center 60%" value={posicao} onChange={e => setPosicao(e.target.value)} />
      <div>
        <label className="mb-1.5 block text-xs font-medium text-white/40">Mensagem da equipe (até 600 caracteres)</label>
        <textarea
          value={msg}
          maxLength={600}
          rows={3}
          onChange={e => setMsg(e.target.value)}
          placeholder="Ex.: Bem-vindos ao painel da obra. Toda sexta atualizamos o diário com fotos."
          className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/30 focus:outline-none"
        />
      </div>
      <div className="flex justify-end">
        <Btn variant="primary" size="md" disabled={salvando} onClick={() => onSalvar({ capa_url: capa, capa_posicao: posicao, apresentacao: msg })}>
          {salvando ? 'Salvando…' : existe ? 'Salvar' : 'Criar painel'}
        </Btn>
      </div>
    </div>
  )
}

// ── Modais ─────────────────────────────────────────────────────────────────────

function ModalAcesso({ obra_id, temTitular, onClose, onCriado }: { obra_id: string; temTitular: boolean; onClose: () => void; onCriado: (a: Acesso) => void }) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState<Acesso['papel']>(temTitular ? 'familia' : 'titular')
  const [aprova, setAprova] = useState(!temTitular)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    const e = email.trim().toLowerCase()
    if (nome.trim().length < 2) return toast.error('Informe o nome')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return toast.error('E-mail inválido')
    setSalvando(true)
    const { data, error } = await supabase
      .from('obra_acessos')
      .insert({ obra_id, nome: nome.trim(), email: e, papel, pode_aprovar: aprova })
      .select('id, email, nome, papel, pode_aprovar, ativo, convite_enviado_em, ultimo_acesso_em')
      .single()
    setSalvando(false)
    if (error) return toast.error(error.code === '23505' ? 'Este e-mail já tem acesso a esta obra' : 'Não foi possível salvar')
    onCriado(data as Acesso)
    toast.success('Pessoa cadastrada. Envie o convite quando o painel estiver ligado.')
    onClose()
  }

  return (
    <Modal
      title="Dar acesso à obra"
      subtitle="A pessoa entra no painel com este e-mail"
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn variant="primary" size="md" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Cadastrar'}</Btn>
        </>
      }
    >
      <Input label="Nome" required value={nome} onChange={e => setNome(e.target.value)} placeholder="Como aparece no painel" />
      <Input label="E-mail" required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="cliente@email.com" />
      <Select label="Papel" value={papel} onChange={e => setPapel(e.target.value as Acesso['papel'])} options={PAPEIS} />
      <label className="flex items-center gap-3 text-sm text-white/60">
        <Chave ligada={aprova} onClick={() => setAprova(v => !v)} rotulo="Pode aprovar decisões" />
        Pode aprovar ou recusar decisões (normalmente só o titular)
      </label>
    </Modal>
  )
}

/** Formulário da decisão. Também abre pelo "+ Novo › Decisão para o cliente" do topo da obra (OB1.07). */
export function ModalDecisao({ obra_id, aditivos, onClose, onCriada }: { obra_id: string; aditivos: Aditivo[]; onClose: () => void; onCriada: (d: Decisao) => void }) {
  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [prazo, setPrazo] = useState('0')
  const [ate, setAte] = useState('')
  const [aditivo, setAditivo] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    if (titulo.trim().length < 3) return toast.error('Dê um título à decisão')
    const v = Number(valor.replace(/\./g, '').replace(',', '.') || 0)
    const p = Number(prazo || 0)
    if (!Number.isFinite(v) || !Number.isInteger(p)) return toast.error('Confira valor e prazo')
    setSalvando(true)
    const { data, error } = await supabase
      .from('obra_decisoes')
      .insert({
        obra_id,
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        valor: v,
        prazo_dias: p,
        responder_ate: ate || null,
        aditivo_planilha_id: aditivo || null,
      })
      .select('id, titulo, descricao, valor, prazo_dias, responder_ate, status, aditivo_planilha_id, criada_em, decidida_em, decidida_por_nome, comentario_cliente')
      .single()
    setSalvando(false)
    if (error) return toast.error('Não foi possível criar')
    onCriada({ ...(data as Decisao), valor: Number(data.valor), prazo_dias: Number(data.prazo_dias) })
    toast.success('Decisão enviada ao painel do cliente')
    onClose()
  }

  return (
    <Modal
      title="Nova decisão para o cliente"
      subtitle="Aparece no painel na hora, como “Aguardando sua decisão”"
      onClose={onClose}
      width="max-w-xl"
      footer={
        <>
          <Btn onClick={onClose}>Cancelar</Btn>
          <Btn variant="primary" size="md" onClick={salvar} disabled={salvando}>{salvando ? 'Enviando…' : 'Enviar ao cliente'}</Btn>
        </>
      }
    >
      <Input label="Título" required value={titulo} maxLength={140} onChange={e => setTitulo(e.target.value)} placeholder="Troca do porcelanato da sala" />
      <div>
        <label className="mb-1.5 block text-xs font-medium text-white/40">Descrição (o que muda, por quê, opções)</label>
        <textarea
          value={descricao}
          maxLength={2000}
          rows={4}
          onChange={e => setDescricao(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-white/30 focus:outline-none"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input label="Impacto no valor (R$, negativo reduz)" inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} placeholder="2.300,00" />
        <Input label="Impacto no prazo (dias)" type="number" step={1} value={prazo} onChange={e => setPrazo(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input label="Responder até (opcional)" type="date" value={ate} onChange={e => setAte(e.target.value)} />
        <Select
          label="Aditivo ligado (opcional)"
          value={aditivo}
          onChange={e => setAditivo(e.target.value)}
          options={[{ value: '', label: '—' }, ...aditivos.map(a => ({ value: a.id, label: `Aditivo nº ${a.aditivo_numero} (${a.status})` }))]}
        />
      </div>
    </Modal>
  )
}
