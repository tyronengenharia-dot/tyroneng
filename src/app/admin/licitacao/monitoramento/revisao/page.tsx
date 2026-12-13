import Link from 'next/link'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { RevisaoLocal } from './revisao-local'

export default async function Revisao({ searchParams }: { searchParams: Promise<{ chave?: string }> }) {
  const { chave } = await searchParams
  const db = await createSupabaseServer()
  const [item, fontes, municipios, revisoes] = await Promise.all([
    db.from('licitacao_consulta').select('dados').eq('chave',chave ?? '').maybeSingle(),
    db.from('licitacao_fontes_revisao').select('fonte,identificador,observada_em').eq('chave',chave ?? '').order('fonte'),
    db.from('licitacao_municipios').select('codigo_ibge,nome,uf').order('nome'),
    db.from('licitacao_revisoes_local').select('id,fonte,identificador,observada_em,codigo_ibge,motivo,criada_em,autor,estado,decidida_em,revisor,decisao,evidencia').eq('chave',chave ?? '').order('criada_em',{ascending:false}),
  ])
  const erro = [item,fontes,municipios,revisoes].some(r=>r.error)
  return <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-8">
    <Link href="/admin/licitacao/monitoramento/catalogo" className="text-sm text-blue-300 hover:underline">← Voltar ao catálogo</Link>
    <h1 className="text-2xl font-semibold">Revisão do local de execução</h1>
    {erro ? <p role="alert">Falha ao carregar a revisão.</p> : !item.data ? <p>Certame indisponível.</p> : <>
      <p>{item.data.dados.objeto}</p>
      <a className="text-blue-300" href={item.data.dados.link} rel="noreferrer" target="_blank">Consultar publicação oficial ↗</a>
      <RevisaoLocal fontes={fontes.data ?? []} municipios={municipios.data ?? []} revisoes={revisoes.data ?? []} />
    </>}
  </div>
}
