import { AlertTriangle, HardDrive } from 'lucide-react'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { usuarioDoServidor } from '@/lib/licitacaoSessao'
import {
  formatarBytes, nomeBucket, resumirUso, sugestoesLimpeza, type LinhaGuardada, type UsoArmazenamento,
} from '@/lib/licitacaoArmazenamento'
import { LimiteArmazenamento, LimparOrfaos, LimpezaArmazenamento } from '@/components/licitacoes/ArmazenamentoCliente'

// 1.041 · Armazenamento (pedido da Tyron em 14/12/2026): quanto os arquivos do projeto ocupam no
// Supabase Storage perto do limite do plano, quanto é da Central, e o que dá para apagar, como no celular.
const cartao = 'rounded-xl border border-zinc-800 bg-zinc-900 p-5'
const CENTRAL = '#e76624', OUTROS = '#338ced'
const porcento = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

export default async function ArmazenamentoPage() {
  const db = await createSupabaseServer()
  // 2.088 · O papel vem junto com o espaço usado: a conferência do login não segura as outras leituras.
  const [perfil, usoLido, resumo] = await Promise.all([
    (async () => { const id = await usuarioDoServidor(db); return id ? (await db.from('profiles').select('role').eq('id', id).maybeSingle()).data as { role?: string } | null : null })(),
    db.rpc('licitacao_uso_armazenamento'),
    db.from('licitacao_guardados_resumo').select('*').limit(2000),
  ])
  const cabecalho = <header className="space-y-1">
    <h1 className="flex items-center gap-2 text-xl font-semibold"><HardDrive className="h-5 w-5 text-zinc-400" /> Armazenamento</h1>
    <p className="text-sm text-zinc-400">Arquivos guardados no sistema perto do limite do plano. A Central só guarda documentos das licitações em que alguém pediu &quot;Guardar documentos&quot;.</p>
  </header>
  if (usoLido.error || resumo.error) {
    const falta = ['PGRST202', '42883', 'PGRST205', '42P01'].includes(usoLido.error?.code ?? resumo.error?.code ?? '')
    return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">{cabecalho}
      <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950/50 p-4 text-sm text-amber-200">
        {falta ? 'Falta aplicar a migração 0047 no banco para medir o espaço e guardar documentos.' : 'Não foi possível ler o espaço usado.'}</p></div>
  }
  const uso = usoLido.data as UsoArmazenamento
  const r = resumirUso(uso)
  const linhas = (resumo.data ?? []) as LinhaGuardada[]
  const sugestoes = sugestoesLimpeza(linhas, new Date().getTime())
  const admin = perfil?.role === 'admin'
  const largura = (b: number) => `${Math.min(100, (b / Math.max(r.limite, r.total)) * 100)}%`
  const outrosBuckets = uso.buckets.filter(b => b.bucket !== 'licitacoes')

  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    {cabecalho}
    <section className={cartao} aria-labelledby="titulo-uso">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titulo-uso" className="text-sm text-zinc-400">Espaço usado</h2>
          <p className="text-3xl font-semibold text-zinc-50">{formatarBytes(r.total)} <span className="text-base font-normal text-zinc-400">de {formatarBytes(r.limite)} · {porcento.format(r.fracao)}</span></p>
          <p className="text-sm text-zinc-400">{r.nivel === 'cheio' ? 'Sem espaço livre' : `${formatarBytes(r.livre)} livres`}</p>
        </div>
        {r.nivel !== 'normal' && <p role="status" className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${r.nivel === 'cheio' ? 'border-red-900 bg-red-950/60 text-red-200' : 'border-amber-900 bg-amber-950/50 text-amber-200'}`}>
          <AlertTriangle className="h-4 w-4" /> {r.nivel === 'cheio' ? 'Limite atingido: a Central não guarda documentos novos até liberar espaço.' : 'Quase cheio: mais de 80% do limite.'}</p>}
      </div>
      <div className="mt-4 flex h-4 w-full gap-0.5 overflow-hidden rounded-md bg-zinc-800" role="img"
        aria-label={`Documentos de licitações ${formatarBytes(r.central)}, outros módulos ${formatarBytes(r.outros)}, livre ${formatarBytes(r.livre)}`}>
        {r.central > 0 && <div style={{ width: largura(r.central), background: CENTRAL, minWidth: 3 }} title={`Documentos de licitações: ${formatarBytes(r.central)}`} />}
        {r.outros > 0 && <div style={{ width: largura(r.outros), background: OUTROS, minWidth: 3 }} title={`Outros módulos: ${formatarBytes(r.outros)}`} />}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-300">
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: CENTRAL }} aria-hidden /> Documentos de licitações · {formatarBytes(r.central)}</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: OUTROS }} aria-hidden /> Outros módulos · {formatarBytes(r.outros)}</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-zinc-800 ring-1 ring-zinc-700" aria-hidden /> Livre · {formatarBytes(r.livre)}</li>
      </ul>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-zinc-400 hover:text-zinc-200">Espaço por módulo</summary>
        <table className="mt-2 w-full max-w-lg"><thead><tr className="border-b border-zinc-800 text-left text-xs text-zinc-500">
          <th className="py-1.5 font-normal">Módulo</th><th className="py-1.5 text-right font-normal">Arquivos</th><th className="py-1.5 text-right font-normal">Espaço</th></tr></thead>
          <tbody>{uso.buckets.map(b => <tr key={b.bucket} className="border-b border-zinc-800/60">
            <td className="py-1.5">{nomeBucket(b.bucket)}{b.bucket !== 'licitacoes' && <span className="text-xs text-zinc-500"> · gerenciado no próprio módulo</span>}</td>
            <td className="py-1.5 text-right text-zinc-300">{b.arquivos}</td><td className="py-1.5 text-right text-zinc-100">{formatarBytes(b.bytes)}</td></tr>)}
            {!uso.buckets.length && <tr><td colSpan={3} className="py-1.5 text-zinc-500">Nenhum arquivo guardado.</td></tr>}</tbody></table>
      </details>
      <div className="mt-4 border-t border-zinc-800 pt-4">
        {admin ? <LimiteArmazenamento atual={r.limite} />
          : <p className="text-sm text-zinc-400">Limite definido pelo admin: {formatarBytes(r.limite)}.</p>}
        <p className="mt-2 text-xs text-zinc-500">O limite é a referência para não passar do plano contratado no Supabase (o gratuito tem 1 GB de arquivos; o banco de dados tem limite próprio). Conta os arquivos de todo o sistema{outrosBuckets.length ? `, inclusive ${outrosBuckets.map(b => nomeBucket(b.bucket).toLowerCase()).join(', ')}` : ''}; aqui só se apagam os documentos de licitações.</p>
      </div>
    </section>

    {uso.orfaos.arquivos > 0 && <section className={cartao}>
      <h2 className="mb-1 font-semibold">Arquivos sem registro ({uso.orfaos.arquivos})</h2>
      <p className="mb-3 text-sm text-zinc-400">Sobras de uma guarda interrompida: não aparecem em nenhuma licitação e podem ser apagadas sem perda.</p>
      <LimparOrfaos caminhos={uso.orfaos.caminhos} bytes={uso.orfaos.bytes} />
    </section>}

    <LimpezaArmazenamento linhas={linhas} sugestoes={sugestoes} />
  </div>
}
