import { createSupabaseServer } from '@/lib/supabaseServer'
import { COLUNAS_SITUACAO, QuadroColetas, type SituacaoColeta } from '@/components/licitacoes/SituacaoColetas'
import { BotaoSincronizar } from '@/components/licitacoes/BotaoSincronizar'

const numero = (n: number | null) => n?.toLocaleString('pt-BR') ?? '—'
type Contagem = Record<string, number> | null
const soma = (c: Contagem) => Object.values(c ?? {}).reduce((a, b) => a + b, 0)
const motivos = (c: Contagem) => Object.entries(c ?? {}).map(([motivo, n]) => `${motivo}: ${n}`).join(' · ')

// Situação de cada fonte, sincronização manual e execuções das coletas (antes no fim do catálogo).
export default async function Fontes() {
  const db = await createSupabaseServer()
  const [historico, situacao] = await Promise.all([
    db.from('licitacao_coletas').select('id,fonte,referencia,lidos,paginas,erro,concluida,inseridos,alterados,repetidos,rejeitados,rejeicoes,ajustes,ignorados')
      .order('id',{ascending:false}).limit(30),
    db.from('licitacao_coletas_situacao').select(COLUNAS_SITUACAO),
  ])
  return <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
    <header className="space-y-1">
      <h1 className="text-2xl font-semibold">Fontes e coletas</h1>
      <p className="text-sm text-zinc-400">PNCP, Compras.gov.br e TCE-RJ são coletados todo dia às 7h e às 8h (Brasília). Use “Sincronizar agora” se uma fonte ficar atrasada.</p>
    </header>
    <section aria-labelledby="situacao-coletas" className="space-y-2">
      <h2 id="situacao-coletas" className="font-semibold">Situação de cada fonte</h2>
      {situacao.error ? <p role="alert">Falha ao consultar a situação das coletas.</p>
        : <QuadroColetas situacoes={(situacao.data ?? []) as unknown as SituacaoColeta[]} acao={fonte => <BotaoSincronizar fonte={fonte} />} />}
    </section>
    <section aria-labelledby="execucoes" className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
      <h2 id="execucoes" className="font-semibold">Execuções recentes</h2>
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
    </section>
  </div>
}
