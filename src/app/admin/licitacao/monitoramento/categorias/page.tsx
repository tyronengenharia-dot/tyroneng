import { createSupabaseServer } from '@/lib/supabaseServer'
import { AvisoLeitura } from '@/components/licitacoes/AvisoLeitura'
import { falhasDaTela } from '@/lib/licitacaoLeituras'
import { CategoriasLicitacao } from '@/components/licitacoes/CategoriasLicitacao'
import { descreverAlteracao, type AlteracaoCriterio, type CategoriaLicitacao } from '@/lib/licitacaoCategorias'

const data = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })

// 1.044 · Categorias e subcategorias que a triagem usa para classificar as oportunidades.
export default async function Categorias() {
  const db = await createSupabaseServer()
  const [categorias, alteracoes] = await Promise.all([
    db.from('licitacao_categorias').select('id,pai_id,nome,descricao,ordem,ativa,atualizada_em'),
    db.from('licitacao_criterios_alteracoes').select('versao,alterada_em,operacao,antes,depois')
      .order('versao', { ascending: false }).limit(15),
  ])
  const lista = (categorias.data ?? []) as CategoriaLicitacao[]
  const historico = (alteracoes.data ?? []) as AlteracaoCriterio[]
  const ativas = lista.filter(c => c.ativa)
  return <div className="p-4 sm:p-8">
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Categorias da triagem</h1>
        <p className="text-sm text-zinc-400">
          As áreas de atuação da Tyron, em dois níveis. Os termos de inclusão e exclusão de cada categoria e a classificação
          das oportunidades vêm a seguir; cada mudança aqui fica registrada e muda a versão dos critérios.
        </p>
        {!categorias.error && <p className="text-sm text-zinc-300">
          {ativas.filter(c => c.pai_id === null).length} categorias e {ativas.filter(c => c.pai_id !== null).length} subcategorias ativas
          {historico[0] ? ` · versão dos critérios ${historico[0].versao}, de ${data(historico[0].alterada_em)}` : ''}
        </p>}
      </header>
      {!categorias.error && <AvisoLeitura partes={falhasDaTela('Categorias', [['o histórico dos critérios', alteracoes]])} />}
      {categorias.error
        ? <p role="alert">Não foi possível carregar as categorias. {categorias.error.message}</p>
        : <CategoriasLicitacao categorias={lista} />}
      {historico.length > 0 && <details className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <summary className="cursor-pointer font-semibold">Histórico dos critérios</summary>
        <ol className="mt-3 space-y-1 text-sm">
          {historico.map(a => <li key={a.versao}><span className="text-zinc-400">Versão {a.versao} · {data(a.alterada_em)} ·</span> {descreverAlteracao(a)}</li>)}
        </ol>
      </details>}
    </div>
  </div>
}
