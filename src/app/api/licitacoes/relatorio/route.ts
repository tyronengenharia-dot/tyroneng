import type { NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { descreverFiltro, filtroParaBanco, lerFiltro } from '@/lib/licitacaoFiltros'
import { hojeBrasilia } from '@/lib/licitacaoPainel'
import {
  AGRUPAMENTOS, gerarCsvRelatorio, gerarExcelRelatorio, linkRelatorio, lerOpcoesRelatorio, montarRelatorio, nomeArquivoRelatorio,
  notasRelatorio, termosDoRelatorio, tituloRelatorio, type DadosRelatorioPdf, type LinhaRelatorioBanco,
} from '@/lib/licitacaoRelatorios'

export const preferredRegion = 'gru1'

// 2.101 · Exportação do relatório de oportunidades (mesmo filtro, agrupamento e escala da tela):
// ?formato=csv (padrão), xlsx, ou pdf (devolve os dados; o navegador desenha o PDF).
export async function GET(request: NextRequest) {
  const db = await createSupabaseServer()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return Response.json({ erro: 'Entre no sistema para exportar.' }, { status: 401 })
  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) {
    return Response.json({ erro: 'Acesso restrito a administradores e gestores.' }, { status: 403 })
  }

  const params = request.nextUrl.searchParams
  const filtro = lerFiltro(params)
  const opcoes = lerOpcoesRelatorio(params)
  const { data, error } = await db.rpc('licitacao_relatorio', {
    p_filtro: filtroParaBanco(filtro), p_agrupar: opcoes.agrupar, p_escala: opcoes.escala,
    p_termos: opcoes.agrupar === 'categoria' ? termosDoRelatorio(filtro) : null,
  })
  if (error) {
    console.error('Falha ao gerar o relatório de oportunidades', error)
    return Response.json({ erro: error.code === 'PGRST202' ? 'Falta aplicar a migração 0074 no banco.' : 'Não foi possível gerar o relatório.' }, { status: 502 })
  }
  const relatorio = montarRelatorio((data ?? []) as LinhaRelatorioBanco[], filtro, opcoes)
  const origem = request.nextUrl.origin, agora = new Date(), hoje = hojeBrasilia(agora)
  const formato = params.get('formato') ?? 'csv'
  const cabecalhos = { 'Cache-Control': 'no-store', 'X-Linhas': String(relatorio.linhas.length) }

  if (formato === 'pdf') {
    const dados: DadosRelatorioPdf = {
      titulo: tituloRelatorio(opcoes), filtros: descreverFiltro(filtro), notas: notasRelatorio(opcoes, filtro),
      coluna: AGRUPAMENTOS[opcoes.agrupar].coluna, relatorio, geradoEm: agora.toISOString(), origem,
      endereco: linkRelatorio(filtro, opcoes), nomeArquivo: nomeArquivoRelatorio(opcoes, hoje, 'pdf'),
    }
    return Response.json(dados, { headers: cabecalhos })
  }
  if (formato === 'xlsx') {
    return new Response(gerarExcelRelatorio(relatorio, { filtro, opcoes, origem, agora }) as BodyInit, {
      headers: {
        ...cabecalhos,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nomeArquivoRelatorio(opcoes, hoje, 'xlsx')}"`,
      },
    })
  }
  return new Response(gerarCsvRelatorio(relatorio, opcoes, origem), {
    headers: {
      ...cabecalhos,
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nomeArquivoRelatorio(opcoes, hoje, 'csv')}"`,
    },
  })
}
