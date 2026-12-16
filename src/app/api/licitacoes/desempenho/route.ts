import type { NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { hojeBrasilia } from '@/lib/licitacaoPainel'
import {
  dadosPdfDesempenho, gerarExcelDesempenho, lerPeriodo, montarDesempenho, nomeArquivoDesempenho,
  type CustoDesempenho, type LicitacaoDesempenho, type MovimentacaoDesempenho,
} from '@/lib/licitacaoDesempenho'

export const preferredRegion = 'gru1'

// 2.102 · Exportação do relatório de participação, vitórias, perdas e desempenho (Minhas licitações):
// ?formato=xlsx (padrão) ou pdf (devolve os dados; o navegador desenha). Período em ?periodo=12m|tudo|AAAA.
export async function GET(request: NextRequest) {
  const db = await createSupabaseServer()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return Response.json({ erro: 'Entre no sistema para exportar.' }, { status: 401 })
  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) {
    return Response.json({ erro: 'Acesso restrito a administradores e gestores.' }, { status: 403 })
  }
  const agora = new Date(), hoje = hojeBrasilia(agora)
  const periodo = lerPeriodo(request.nextUrl.searchParams.get('periodo'), hoje)
  const [lic, mov, cus] = await Promise.all([
    db.from('licitacoes').select('*').limit(20000),
    db.from('licitacao_movimentacoes').select('licitacao_id,de,para,motivo,em').order('em').limit(50000),
    db.from('licitacao_custos').select('licitacao_id,categoria,valor,devolvida_em').limit(50000),
  ])
  const falha = lic.error ?? mov.error ?? cus.error
  if (falha) {
    console.error('Falha ao ler Minhas licitações para o relatório de desempenho', falha)
    return Response.json({ erro: 'Não foi possível ler Minhas licitações.' }, { status: 502 })
  }
  const d = montarDesempenho((lic.data ?? []) as LicitacaoDesempenho[], (mov.data ?? []) as MovimentacaoDesempenho[], (cus.data ?? []) as CustoDesempenho[], periodo)
  const origem = request.nextUrl.origin
  if (request.nextUrl.searchParams.get('formato') === 'pdf') {
    return Response.json(dadosPdfDesempenho(d, origem, agora, nomeArquivoDesempenho(periodo.periodo, hoje, 'pdf')), { headers: { 'Cache-Control': 'no-store' } })
  }
  return new Response(gerarExcelDesempenho(d, origem, agora) as BodyInit, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${nomeArquivoDesempenho(periodo.periodo, hoje, 'xlsx')}"`,
    },
  })
}
