// TEMPORÁRIO (verificação local do H42, antes da 0049): apagar depois de conferir.
import { createSupabaseServer } from '@/lib/supabaseServer'
import { filtroParaBanco, lerFiltro } from '@/lib/licitacaoFiltros'
import { lerMapa, type DadosMapa, type MunicipioMapa } from '@/lib/licitacaoMapa'
import { MapaCliente } from '@/components/licitacoes/MapaCliente'
import NOMES from '@/lib/municipiosRj.json'

const norm = (s: string | null) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')
  .replace('trajano de morais', 'trajano de moraes')

export default async function Previa({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const filtro = lerFiltro(params)
  const { vista, medida, selecionado } = lerMapa(params)
  const db = await createSupabaseServer()
  const porNome = new Map(Object.entries(NOMES).map(([c, n]) => [norm(n), Number(c)]))
  const linhas: { chave: string; unidade_ibge: number | null; uf: string | null; municipio_unidade: string | null; ente_informante: string | null; valor_estimado: number | null; encerramento_em: string | null; orgao: string | null }[] = []
  for (let de = 0; de < 20000; de += 1000) {
    const { data } = await db.rpc('licitacao_oportunidades_filtradas', { p_filtro: filtroParaBanco(filtro) })
      .select('chave,unidade_ibge,uf,municipio_unidade,ente_informante,valor_estimado,encerramento_em,orgao').order('chave').range(de, de + 999)
    linhas.push(...((data ?? []) as typeof linhas)); if ((data ?? []).length < 1000) break
  }
  const agora = new Date().getTime()
  const mapa = new Map<number, MunicipioMapa & { org: Map<string, number> }>()
  let semLocal = 0, noRj = 0
  const fora = new Map<string, number>()
  for (const l of linhas) {
    const u = l.unidade_ibge ?? (l.uf && l.uf !== 'RJ' ? undefined : porNome.get(norm(l.municipio_unidade)))
    const codigo = u ?? porNome.get(norm(l.ente_informante))
    const origem = u ? 'unidade' : 'ente'
    if (!codigo) { semLocal++; continue }
    if (!(String(codigo) in NOMES)) { fora.set(l.uf ?? '?', (fora.get(l.uf ?? '?') ?? 0) + 1); continue }
    noRj++
    const aberta = !!l.encerramento_em && Date.parse(l.encerramento_em) > agora
    const m = mapa.get(codigo) ?? { codigo, quantidade: 0, abertas: 0, valor: 0, valorAbertas: 0, semValor: 0, execucao: 0, unidade: 0, ente: 0, orgaos: [], org: new Map() }
    m.quantidade++; if (aberta) m.abertas++
    if (l.valor_estimado === null) m.semValor++; else { m.valor += Number(l.valor_estimado); if (aberta) m.valorAbertas += Number(l.valor_estimado) }
    m[origem]++
    m.org.set(l.orgao ?? 'Órgão não informado', (m.org.get(l.orgao ?? 'Órgão não informado') ?? 0) + 1)
    mapa.set(codigo, m)
  }
  const dados: DadosMapa = {
    total: linhas.length, valor: linhas.reduce((s, l) => s + Number(l.valor_estimado ?? 0), 0),
    abertas: linhas.filter(l => l.encerramento_em && Date.parse(l.encerramento_em) > agora).length, noRj, semLocal,
    foraRj: [...fora].map(([uf, quantidade]) => ({ uf, quantidade })),
    municipios: [...mapa.values()].map(({ org, ...m }) => ({ ...m, orgaos: [...org].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([orgao, quantidade]) => ({ orgao, quantidade })) }))
      .sort((a, b) => b.quantidade - a.quantidade),
  }
  return <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
    <h1 className="text-2xl font-semibold">Prévia temporária do mapa</h1>
    <MapaCliente dados={dados} filtro={filtro} vistaInicial={vista} medidaInicial={medida} selecionadoInicial={selecionado} />
  </div>
}
