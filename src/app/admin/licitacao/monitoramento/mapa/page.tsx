import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { TERMOS_ENGENHARIA, descreverFiltro, filtroParaBanco, lerFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { FILTRO_INICIAL, linkOportunidades } from '@/lib/licitacaoOportunidades'
import { linkCalendario } from '@/lib/licitacaoCalendario'
import { lerMapa, linkMapa, type DadosMapa } from '@/lib/licitacaoMapa'
import { MapaCliente } from '@/components/licitacoes/MapaCliente'

// 1.058, 2.074–2.078 · Mapa das oportunidades por município do RJ, com o mesmo filtro de Oportunidades.
// Os números vêm de licitacao_mapa (migração 0049); os contornos, da malha do IBGE em malhaRj.json.

export default async function MapaLicitacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  if (!Object.keys(params).length) redirect(linkMapa(FILTRO_INICIAL))
  const filtro = lerFiltro(params)
  const { vista, medida, selecionado } = lerMapa(params)
  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('licitacao_mapa', { p_filtro: filtroParaBanco(filtro) })
  // Função ausente: a migração 0049 ainda não foi aplicada.
  const semMigracao = !!error && (error.code === 'PGRST202' || error.code === '42883' || /licitacao_mapa/.test(error.message ?? ''))
  if (error && !semMigracao) console.error('Falha no mapa das oportunidades', error)
  const dados = data as DadosMapa | null

  const ativos = descreverFiltro(filtro)
  const mesmo = (f: FiltroLicitacoes) => JSON.stringify(filtroParaBanco(filtro)) === JSON.stringify(filtroParaBanco(f))
  const engenharia: FiltroLicitacoes = { termos: [...TERMOS_ENGENHARIA] }
  const botao = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors'
  const ativo = 'border-zinc-500 bg-zinc-800 text-zinc-100'
  const inativo = 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
  const manter = { vista, medida }

  return <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Mapa das oportunidades</h1>
        <p className="mt-1 text-sm text-zinc-400">As oportunidades com os filtros de Oportunidades, por município do Rio de Janeiro.
          {' '}<Link className="text-blue-300 hover:underline" href={linkOportunidades(filtro)}>Ver em lista e ajustar os filtros →</Link>
          {' '}<Link className="text-blue-300 hover:underline" href={linkCalendario(filtro)}>Calendário →</Link></p>
      </div>
      <nav aria-label="Atalhos" className="flex flex-wrap gap-2">
        <Link className={`${botao} ${mesmo(FILTRO_INICIAL) ? ativo : inativo}`} href={linkMapa(FILTRO_INICIAL, manter)}>Abertas de engenharia</Link>
        <Link className={`${botao} ${mesmo(engenharia) ? ativo : inativo}`} href={linkMapa(engenharia, manter)}>Engenharia</Link>
        <Link className={`${botao} ${mesmo({ favoritos: true }) ? ativo : inativo}`} href={linkMapa({ favoritos: true }, manter)}>Minhas favoritas</Link>
        <Link className={`${botao} ${!ativos.length ? ativo : inativo}`} href={linkMapa({}, manter)}>Tudo</Link>
      </nav>
    </header>

    {ativos.length > 0 && <p className="text-xs text-zinc-500">{ativos.map(a => a.startsWith('Objeto: ') && filtro.termos?.join('|') === TERMOS_ENGENHARIA.join('|')
      ? 'Objeto: termos de engenharia' : a).join(' · ')}</p>}

    {semMigracao && <p role="alert" className="rounded-lg border border-amber-900 bg-amber-950 p-4 text-sm text-amber-200">
      Falta aplicar a migração 0049 no banco para montar o mapa.</p>}
    {error && !semMigracao && <p role="alert" className="rounded-lg border border-red-900 bg-red-950 p-4 text-sm text-red-200">Falha ao consultar os números do mapa.</p>}
    {dados && <MapaCliente key={JSON.stringify(filtroParaBanco(filtro))} dados={dados} filtro={filtro}
      vistaInicial={vista} medidaInicial={medida} selecionadoInicial={selecionado} />}

    <p className="text-xs text-zinc-500">Cada oportunidade aparece no município de execução confirmado na revisão da localização; sem ele, no município da unidade compradora
      informado pelo PNCP ou pelo Compras.gov.br; sem ele, no ente informante do TCE-RJ. A posição é a do município: as fontes não trazem o endereço da obra.
      Uma obra com execução em dois municípios conta nos dois; os totais contam cada oportunidade uma vez. Contornos: malha municipal do IBGE.</p>
  </div>
}
