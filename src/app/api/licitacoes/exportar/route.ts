import type { NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { descreverFiltro, filtroParaBanco, lerFiltro } from '@/lib/licitacaoFiltros'
import { ORDENS, lerVista, linkOportunidades } from '@/lib/licitacaoOportunidades'
import { COLUNAS_CSV, MAX_LINHAS_CSV, gerarCsv, nomeArquivoCsv, type LinhaCsv } from '@/lib/licitacaoCsv'
import { hojeBrasilia } from '@/lib/licitacaoPainel'
import { gerarExcelOportunidades, nomeArquivoExcel } from '@/lib/licitacaoExcel'
import { MAX_LINHAS_PDF, type DadosRelatorio, type FonteRelatorio } from '@/lib/licitacaoPdf'

export const preferredRegion = 'gru1'

// 2.098 · CSV da lista de Oportunidades com o mesmo filtro e a mesma ordem da tela (parâmetros da URL).
// Lê em páginas de 1.000 (limite do PostgREST) até 10.000 linhas; o cabeçalho X-Linhas-Total informa o total.
// 2.099 · ?formato=xlsx: a mesma lista em Excel, tipada, com as colunas escolhidas na tabela e a aba Filtros.
// 2.100 · ?formato=pdf: os dados do relatório PDF (até 1.000 linhas, com filtros, ordem e situação das fontes);
// o PDF é desenhado no navegador (src/lib/licitacaoPdf.ts).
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
  const vista = lerVista(params, filtro)
  const ordem = ORDENS[vista.ordem]
  const formato = params.get('formato')
  const limite = formato === 'pdf' ? MAX_LINHAS_PDF : MAX_LINHAS_CSV
  const linhas: LinhaCsv[] = []
  let total = 0
  for (let de = 0; de < limite; de += 1000) {
    const { data, error, count } = await db.rpc('licitacao_oportunidades_filtradas', { p_filtro: filtroParaBanco(filtro) }, { count: de ? undefined : 'exact' })
      .select(COLUNAS_CSV).order(ordem.coluna, { ascending: ordem.crescente, nullsFirst: false }).order('chave')
      .range(de, Math.min(de + 999, limite - 1))
    if (error) {
      console.error('Falha ao exportar as oportunidades', error)
      return Response.json({ erro: 'Não foi possível consultar as oportunidades.' }, { status: 502 })
    }
    if (!de) total = count ?? 0
    const pagina = (data ?? []) as unknown as LinhaCsv[]
    linhas.push(...pagina)
    if (pagina.length < 1000) break
  }

  const cabecalhos = { 'Cache-Control': 'no-store', 'X-Linhas-Total': String(total), 'X-Linhas-Exportadas': String(linhas.length) }
  if (formato === 'pdf') {
    // A situação das fontes entra no relatório; se a leitura falhar, o relatório sai sem ela.
    const { data: situacoes, error } = await db.from('licitacao_coletas_situacao').select('fonte,estado,ultima_conclusao,pendente_erro')
    if (error) console.error('Falha ao ler a situação das coletas para o PDF', error)
    const dados: DadosRelatorio = {
      linhas, total, filtros: descreverFiltro(filtro), ordem: ordem.rotulo, fontes: (situacoes ?? []) as FonteRelatorio[],
      geradoEm: new Date().toISOString(), origem: request.nextUrl.origin,
      enderecoPesquisa: linkOportunidades(filtro, { ...vista, pagina: 1 }),
    }
    return Response.json(dados, { headers: cabecalhos })
  }
  if (formato === 'xlsx') {
    const arquivo = gerarExcelOportunidades(linhas, {
      filtro, ordem: vista.ordem, colunas: vista.colunas, origem: request.nextUrl.origin,
      enderecoPesquisa: linkOportunidades(filtro, { ...vista, pagina: 1 }), total, agora: new Date(),
    })
    return new Response(arquivo as BodyInit, {
      headers: {
        ...cabecalhos,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${nomeArquivoExcel(hojeBrasilia(new Date()))}"`,
      },
    })
  }
  return new Response(gerarCsv(linhas, request.nextUrl.origin), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nomeArquivoCsv(hojeBrasilia(new Date()))}"`,
      'Cache-Control': 'no-store',
      'X-Linhas-Total': String(total),
      'X-Linhas-Exportadas': String(linhas.length),
    },
  })
}
