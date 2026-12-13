import Link from 'next/link'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { COLUNAS_SITUACAO, QuadroColetas, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { BotaoSincronizar } from '@/components/licitacoes/BotaoSincronizar'
import {
  FONTES, descreverFiltro, filtroParaBanco, filtroParaParams, lerFiltro,
} from '@/lib/licitacaoFiltros'

const tamanho = 25
const link = 'text-blue-300 hover:underline'
const caixa = 'block rounded bg-zinc-800 px-3 py-2'
const numero = (n: number | null) => n?.toLocaleString('pt-BR') ?? '—'
type Contagem = Record<string, number> | null
const soma = (c: Contagem) => Object.values(c ?? {}).reduce((a, b) => a + b, 0)
const motivos = (c: Contagem) => Object.entries(c ?? {}).map(([motivo, n]) => `${motivo}: ${n}`).join(' · ')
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
  const [catalogo, historico, situacao] = await Promise.all([
    consulta.range((pagina-1)*tamanho,pagina*tamanho),
    db.from('licitacao_coletas').select('id,fonte,referencia,lidos,paginas,erro,concluida,inseridos,alterados,repetidos,rejeitados,rejeicoes,ajustes,ignorados')
      .order('id',{ascending:false}).limit(15),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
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
    <section aria-labelledby="situacao-coletas" className="space-y-2">
      <h2 id="situacao-coletas" className="font-semibold">Situação das coletas</h2>
      {situacao.error ? <p role="alert">Falha ao consultar a situação das coletas.</p>
        : <QuadroColetas situacoes={(situacao.data ?? []) as unknown as SituacaoColeta[]} acao={fonte => <BotaoSincronizar fonte={fonte} />} />}
    </section>
    <details className="rounded border border-zinc-700 p-3"><summary>Execuções das coletas</summary>
      {historico.error && <p>Falha ao consultar as execuções.</p>}
      {historico.data?.length === 0 && <p>Aguardando a primeira execução.</p>}
      {!!historico.data?.length && <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm">
        <thead className="text-zinc-400"><tr>
          {['Referência','Fonte','Páginas','Lidos','Novos','Alterados','Repetidos','Rejeitados','Campos descartados','Fora do escopo','Situação'].map(t => <th key={t} className="px-2 py-1 font-normal">{t}</th>)}
        </tr></thead>
        <tbody>{historico.data.map(r => <tr key={r.id} className="border-t border-zinc-800">
          <td className="px-2 py-1">{r.referencia}</td><td className="px-2 py-1">{r.fonte}</td>
          <td className="px-2 py-1">{numero(r.paginas)}</td><td className="px-2 py-1">{numero(r.lidos)}</td>
          {/* 1.026: contagens nulas são de execuções anteriores à medição. */}
          {r.inseridos === null
            ? <td colSpan={6} className="px-2 py-1 text-zinc-500">Não medido</td>
            : <>
              <td className="px-2 py-1">{numero(r.inseridos)}</td><td className="px-2 py-1">{numero(r.alterados)}</td>
              <td className="px-2 py-1">{numero(r.repetidos)}</td>
              <td className="px-2 py-1">{numero(r.rejeitados)}{r.rejeitados > 0 && <span className="block text-xs text-amber-300">
                {motivos(r.rejeicoes)}</span>}</td>
              {/* 1.027: campo inválido descartado, registro mantido. */}
              <td className="px-2 py-1">{r.ajustes === null ? '—' : soma(r.ajustes)}{soma(r.ajustes) > 0 && <span className="block text-xs text-amber-300">
                {motivos(r.ajustes)}</span>}</td>
              {/* 1.038: válidos, mas fora do catálogo (alteração de certame encerrado que não acompanhamos). */}
              <td className="px-2 py-1">{r.ignorados === null ? '—' : soma(r.ignorados)}{soma(r.ignorados) > 0 && <span className="block text-xs text-zinc-400">
                {motivos(r.ignorados)}</span>}</td>
            </>}
          <td className="px-2 py-1">{r.concluida ? 'Concluída' : r.erro || 'Em processamento'}</td>
        </tr>)}</tbody>
      </table></div>}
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
