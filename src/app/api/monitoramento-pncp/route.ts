import { createClient } from '@supabase/supabase-js'
import { sincronizarFonte } from '@/lib/coletasComplementares'
import { gerarAlertasDaColeta } from '@/lib/licitacaoGerarAlertas'
import { filtroParaBanco, lerFiltro } from '@/lib/licitacaoFiltros'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { COLUNAS_SITUACAO } from '@/components/licitacoes/SituacaoColetas'

export const maxDuration = 300
export const preferredRegion = 'gru1'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get('authorization') === `Bearer ${secret}`) {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!key) return Response.json({ erro: 'Credencial da coleta indisponível.' }, { status: 503 })

    // Mesmo executor com cursor das demais fontes: páginas e versões confirmadas
    // na mesma transação; uma execução interrompida é retomada na próxima chamada.
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const referencia = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
    let coleta: Awaited<ReturnType<typeof sincronizarFonte>> | null = null
    try {
      coleta = await sincronizarFonte(db, 'PNCP', referencia)
    } catch (error) {
      console.error('Falha na coleta do PNCP', error)
    }
    // 2.090 · Avisos de oportunidade nova e prazo próximo, mesmo se a coleta falhou (os prazos não dependem dela).
    const alertas = await gerarAlertasDaColeta(db)
    return coleta ? Response.json({ ...coleta, alertas })
      : Response.json({ erro: 'A coleta do PNCP falhou.', alertas }, { status: 502 })
  }

  const supabase = await createSupabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ erro: 'Entre no sistema para consultar o PNCP.' }, { status: 401 })

  const { data: perfil } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) {
    return Response.json({ erro: 'Acesso restrito a administradores e gestores.' }, { status: 403 })
  }

  // Propostas PNCP com prazo aberto, lidas da tabela única do catálogo (1.054/1.056),
  // com o filtro comum da URL aplicado no banco (2.006).
  const filtro = filtroParaBanco(lerFiltro(new URL(request.url).searchParams))
  const [{ data, error }, situacao, eventos] = await Promise.all([
    supabase.rpc('licitacao_monitor_pncp', { p_filtro: filtro }),
    // 1.034: situação da coleta PNCP, para o aviso de dados desatualizados.
    supabase.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO).eq('fonte', 'PNCP'),
    // 1.039: alteração mais recente de cada certame (30 dias), para o selo da linha.
    supabase.rpc('licitacao_eventos_recentes', { p_filtro: filtro, p_dias: 30, p_limite: 500 }),
  ])
  if (error || !data) {
    console.error('Falha ao ler o monitor do PNCP', error)
    return Response.json({ erro: 'A coleta salva está indisponível.' }, { status: 503 })
  }
  const ultimos: Record<string, unknown> = {}
  for (const e of (eventos.data ?? []) as { chave: string; tipo: string; ocorrido_em: string; mudancas: unknown; ato: unknown }[]) {
    const atual = ultimos[e.chave] as { ocorrido_em: string } | undefined
    if (!atual || atual.ocorrido_em < e.ocorrido_em) ultimos[e.chave] = { tipo: e.tipo, ocorrido_em: e.ocorrido_em, mudancas: e.mudancas, ato: e.ato }
  }
  return Response.json({ ...data, coletas: situacao.data ?? [], eventos: ultimos })
}
