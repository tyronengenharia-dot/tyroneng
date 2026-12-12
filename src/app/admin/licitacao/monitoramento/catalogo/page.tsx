import Link from 'next/link'
import { createSupabaseServer } from '@/lib/supabaseServer'
import {
  FONTES, descreverFiltro, filtroParaBanco, filtroParaParams, lerFiltro,
} from '@/lib/licitacaoFiltros'

const tamanho = 25
const link = 'text-blue-300 hover:underline'
const caixa = 'block rounded bg-zinc-800 px-3 py-2'
// Campos do filtro comum sem controle próprio nesta tela; preservados ao pesquisar.
const preservados = ['situacao', 'uf', 'esfera', 'publicadaDe', 'publicadaAte', 'prazoDe', 'prazoAte']
// Colunas de licitacao_consulta devolvidas por licitacao_filtrar.
interface RegistroCatalogo {
  chave: string
  fontes: string[]
  dados: { objeto: string; orgao: string; modalidade: string; link: string }
  atualizada: string
  municipio_unidade: string | null
  ente_informante: string | null
  municipios_execucao: string[] | null
}

export default async function Catalogo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const pagina = Math.max(1, Math.min(100000, Number.parseInt(String(params.pagina ?? '1')) || 1))
  const filtro = lerFiltro(params)
  const url = filtroParaParams(filtro)
  const db = await createSupabaseServer()
  // Mesmo filtro do dashboard e do monitor, aplicado no banco por licitacao_filtrar (2.006).
  const consulta = db.rpc('licitacao_filtrar', { p_filtro: filtroParaBanco(filtro) }, { count: 'exact' })
    .order('atualizada', { ascending: false }).order('chave')
  const [catalogo, historico] = await Promise.all([
    consulta.range((pagina-1)*tamanho,pagina*tamanho),
    db.from('licitacao_coletas').select('id,fonte,referencia,lidos,paginas,erro,concluida').order('id',{ascending:false}).limit(10),
  ])
  const registros = ((catalogo.data ?? []) as RegistroCatalogo[]).slice(0,tamanho)
  const chavesComLocal = registros.filter(item => item.municipios_execucao?.length).map(item => item.chave)
  const evidencias = chavesComLocal.length
    ? await db.from('licitacao_evidencias_execucao')
      .select('chave,fonte,identificador,codigo_ibge,municipio,documento,url_documento,trecho,pagina,item_documento,verificado_em')
      .in('chave', chavesComLocal).order('municipio').order('fonte')
    : { data: [], error: null }
  const destino = (numero: number) => '?' + filtroParaParams(filtro, { pagina: String(numero) })
  const ativos = descreverFiltro(filtro)
  return <main className="min-h-screen space-y-5 bg-black p-6 text-zinc-100">
    <Link className={link} href="/admin/licitacao/monitoramento">← Monitoramento</Link>
    <h1 className="text-2xl font-semibold">Catálogo de licitações</h1>
    <Link className={link} href={'/admin/licitacao/monitoramento/dashboard' + (url.size ? '?' + url : '')}>
      Dashboard {ativos.length ? 'com estes filtros' : 'de licitações'} →
    </Link>
    <details className="rounded border border-zinc-700 p-3"><summary>Execuções das coletas</summary>
      {historico.error && <p>Falha ao consultar as execuções.</p>}
      {historico.data?.length === 0 && <p>Aguardando a primeira execução.</p>}
      {historico.data?.map(r => <p key={r.id} className="mt-2 text-sm">{r.referencia} · {r.fonte} · {r.lidos} registros lidos em {r.paginas} páginas · {r.concluida ? 'Concluída' : r.erro || 'Em processamento'}</p>)}
    </details>
    <form className="flex flex-wrap items-end gap-3">
      {preservados.map(nome => url.get(nome) && <input key={nome} type="hidden" name={nome} value={url.get(nome)!} />)}
      <label>Objeto (separe por vírgulas)<input name="busca" defaultValue={filtro.termos?.join(', ')} maxLength={2000} className={caixa} /></label>
      <label>Fonte<select name="fonte" defaultValue={filtro.fontes?.join(',') ?? ''} className={caixa}>
        <option value="">Todas</option>{FONTES.map(item => <option key={item}>{item}</option>)}
        {(filtro.fontes?.length ?? 0) > 1 && <option value={filtro.fontes!.join(',')}>Em todas: {filtro.fontes!.join(' + ')}</option>}
      </select></label>
      <label>Localidade da fonte<input name="localidade" defaultValue={filtro.localidade} className={caixa + ' uppercase'} /></label>
      <label>Município da unidade<input name="municipio" defaultValue={filtro.municipios?.join(', ')} className={caixa} /></label>
      <label>Órgão ou CNPJ<input name="orgao" defaultValue={filtro.orgaos?.join(', ')} className={caixa} /></label>
      <label>Modalidade<input name="modalidade" defaultValue={filtro.modalidade} className={caixa + ' uppercase'} /></label>
      <label>Mês da publicação<input type="month" name="mes" defaultValue={filtro.mes} className={caixa} /></label>
      <label>Valor mínimo (R$)<input type="number" min="0" step="0.01" name="valorMin" defaultValue={filtro.valorMin} className={caixa} /></label>
      <label>Valor máximo (R$)<input type="number" min="0" step="0.01" name="valorMax" defaultValue={filtro.valorMax} className={caixa} /></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="abertas" value="1" defaultChecked={filtro.abertas} />Prazo aberto</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="favoritos" value="1" defaultChecked={filtro.favoritos} />Meus favoritos</label>
      <Link href="/admin/licitacao/monitoramento/catalogo" className={link}>Limpar filtros</Link>
      <button className="rounded bg-blue-700 px-4 py-2">Pesquisar</button>
    </form>
    {catalogo.error ? <p role="alert">Falha ao consultar o catálogo.</p> : <>
      <p>{catalogo.count?.toLocaleString('pt-BR')} registros encontrados</p>
      {ativos.length > 0 && <p className="text-sm text-zinc-400">Filtros: {ativos.join(' · ')}</p>}
      {catalogo.data?.length === 0 && <p>Nenhum registro nesta página.</p>}
      <ul className="space-y-3">{registros.map(item => <li key={item.chave} className="space-y-2 rounded border border-zinc-800 p-4">
        <p className="text-sm text-zinc-400">{item.fontes.join(' · ')} · {item.dados.modalidade}</p>
        {item.municipio_unidade && <p className="text-sm">Município da unidade compradora: {item.municipio_unidade}</p>}
        {item.ente_informante && <p className="text-sm">Ente informante (TCE-RJ): {item.ente_informante}</p>}
        <p className="text-sm">Município de execução: {item.municipios_execucao?.join(', ') || 'A confirmar'}</p>
        <p>{item.dados.objeto}</p><p className="text-sm">{item.dados.orgao}</p>
        {!!item.municipios_execucao?.length && <details className="rounded border border-zinc-700 p-3 text-sm">
          <summary className="cursor-pointer">Comprovação do local de execução</summary>
          {evidencias.error && <p role="alert">Falha ao carregar as evidências.</p>}
          {evidencias.data?.filter(e => e.chave === item.chave).map(e => <div
            key={[e.fonte,e.identificador,e.codigo_ibge].join('|')} className="mt-3 space-y-1">
            <strong>{e.municipio}</strong>
            <blockquote className="border-l-2 border-zinc-600 pl-3">{e.trecho}</blockquote>
            <a className={link} href={e.url_documento + (e.pagina ? '#page=' + e.pagina : '')}
              target="_blank" rel="noreferrer">{e.documento}{e.pagina && ' · pág. ' + e.pagina}{e.item_documento && ' · ' + e.item_documento} ↗</a>
            <p className="text-zinc-400">Verificado em {new Date(e.verificado_em).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'})} · {e.fonte}</p>
          </div>)}
        </details>}
        <Link className="mr-4 text-blue-300 hover:underline" href={'/admin/licitacao/monitoramento/revisao?' + new URLSearchParams({chave:item.chave})}>Revisar localização</Link>
        <a className={link} href={item.dados.link} target="_blank" rel="noreferrer">Consultar fonte oficial ↗</a>
      </li>)}</ul>
      <nav className="flex gap-4">{pagina>1 && <Link className={link} href={destino(pagina-1)}>Anterior</Link>}
        Página {pagina}{(catalogo.data?.length ?? 0)>tamanho && <Link className={link} href={destino(pagina+1)}>Próxima</Link>}</nav>
    </>}
  </main>
}
