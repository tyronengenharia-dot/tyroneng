'use client'

// 1.044 · Cadastro das categorias e subcategorias da triagem. Escreve pelas funções
// licitacao_salvar_categoria e licitacao_excluir_categoria, que validam e devolvem mensagens legíveis.
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import { arvoreCategorias, type CategoriaLicitacao } from '@/lib/licitacaoCategorias'

const campo = 'block w-full rounded border border-zinc-700 bg-zinc-950 p-2 text-sm'
const botao = 'rounded bg-blue-700 px-4 py-2 text-sm disabled:opacity-50'
const secundario = 'rounded border border-zinc-700 px-3 py-1.5 text-sm disabled:opacity-50'
const caixa = 'space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4'

type Enviar = (event: FormEvent<HTMLFormElement>, categoria: CategoriaLicitacao | null, paiId: number | null) => void

function FormCategoria({ categoria, paiId, raizes, ocupado, enviar, rotulo }: {
  categoria: CategoriaLicitacao | null; paiId: number | null; raizes: CategoriaLicitacao[]
  ocupado: boolean; enviar: Enviar; rotulo: string
}) {
  // Na edição, a categoria pode trocar de nível: principal, ou subcategoria de outra principal.
  const destinos = raizes.filter(r => r.id !== categoria?.id)
  return <form className="space-y-2" onSubmit={e => enviar(e, categoria, paiId)}>
    <label className="block text-sm">Nome<input name="nome" required minLength={2} maxLength={80}
      defaultValue={categoria?.nome} className={campo} /></label>
    <label className="block text-sm">Descrição (o que entra nesta categoria)<textarea name="descricao" maxLength={500} rows={2}
      defaultValue={categoria?.descricao ?? ''} className={campo} /></label>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="block text-sm">Ordem na lista<input name="ordem" type="number" min={0} max={9999} required
        defaultValue={categoria?.ordem ?? 0} className={campo} /></label>
      {categoria && <label className="block text-sm">Nível<select name="pai" defaultValue={categoria.pai_id ?? ''} className={campo}>
        <option value="">Categoria principal</option>
        {destinos.map(r => <option key={r.id} value={r.id}>Subcategoria de {r.nome}</option>)}
      </select></label>}
    </div>
    {categoria && <label className="flex items-center gap-2 text-sm"><input name="ativa" type="checkbox" defaultChecked={categoria.ativa} />
      Ativa (inativas não entram na triagem{categoria.pai_id === null ? '; desativar também desativa as subcategorias' : ''})</label>}
    <button className={botao} disabled={ocupado}>{rotulo}</button>
  </form>
}

export function CategoriasLicitacao({ categorias }: { categorias: CategoriaLicitacao[] }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const arvore = arvoreCategorias(categorias)

  async function executar(acao: () => PromiseLike<{ error: { message: string } | null }>, sucesso: string, form?: HTMLFormElement) {
    if (ocupado) return
    setOcupado(true)
    setMensagem('')
    try {
      const { error } = await acao()
      if (error) { setMensagem(error.message); return }
      form?.reset()
      setMensagem(sucesso)
      router.refresh()
    } catch { setMensagem('Falha ao enviar. Atualize a página e tente novamente.') }
    finally { setOcupado(false) }
  }

  const enviar: Enviar = (event, categoria, paiId) => {
    event.preventDefault()
    const form = event.currentTarget
    const dados = new FormData(form)
    const texto = (nome: string) => String(dados.get(nome) ?? '').trim()
    const pai = categoria ? (texto('pai') ? Number(texto('pai')) : null) : paiId
    executar(() => supabase.rpc('licitacao_salvar_categoria', {
      p_id: categoria?.id ?? null, p_pai_id: pai, p_nome: texto('nome'), p_descricao: texto('descricao') || null,
      p_ordem: Number(texto('ordem') || 0), p_ativa: categoria ? dados.get('ativa') === 'on' : true,
    }), categoria ? `"${texto('nome')}" salva.` : `"${texto('nome')}" incluída.`, categoria ? undefined : form)
  }

  function excluir(categoria: CategoriaLicitacao) {
    if (!window.confirm(`Excluir "${categoria.nome}"? A exclusão fica no histórico dos critérios.`)) return
    executar(() => supabase.rpc('licitacao_excluir_categoria', { p_id: categoria.id }), `"${categoria.nome}" excluída.`)
  }

  const cabecalho = (c: CategoriaLicitacao, nivel: 'h2' | 'h3') => {
    const Titulo = nivel
    return <div className="flex flex-wrap items-baseline gap-2">
      <Titulo className={nivel === 'h2' ? 'text-lg font-semibold' : 'font-medium'}>{c.nome}</Titulo>
      {!c.ativa && <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">Inativa</span>}
    </div>
  }
  const acoes = (c: CategoriaLicitacao) => <div className="flex flex-wrap gap-2">
    <details className="w-full"><summary className="cursor-pointer text-sm text-blue-300">Editar</summary>
      <div className="mt-2"><FormCategoria key={c.atualizada_em} categoria={c} paiId={c.pai_id} raizes={arvore} ocupado={ocupado} enviar={enviar} rotulo="Salvar alterações" /></div>
    </details>
    <button type="button" className={secundario} disabled={ocupado} onClick={() => excluir(c)}>Excluir</button>
  </div>

  return <div className="space-y-5">
    <p role="status" aria-live="polite" className="min-h-5 text-sm text-emerald-300">{mensagem}</p>
    {!arvore.length && <p className="text-zinc-400">Nenhuma categoria cadastrada. Comece pelas áreas em que a Tyron atua, como obras civis, infraestrutura e serviços urbanos.</p>}
    {arvore.map(c => <article key={c.id} className={caixa} aria-label={c.nome}>
      {cabecalho(c, 'h2')}
      {c.descricao && <p className="text-sm text-zinc-300">{c.descricao}</p>}
      {acoes(c)}
      <div className="space-y-2 border-l border-zinc-700 pl-4">
        <p className="text-sm text-zinc-400">{c.subcategorias.length ? `${c.subcategorias.length} subcategoria${c.subcategorias.length > 1 ? 's' : ''}` : 'Sem subcategorias'}</p>
        {c.subcategorias.map(s => <section key={s.id} className="space-y-1 rounded-lg border border-zinc-800 p-3" aria-label={s.nome}>
          {cabecalho(s, 'h3')}
          {s.descricao && <p className="text-sm text-zinc-300">{s.descricao}</p>}
          {acoes(s)}
        </section>)}
        {c.ativa && <details><summary className="cursor-pointer text-sm text-blue-300">Nova subcategoria em {c.nome}</summary>
          <div className="mt-2"><FormCategoria categoria={null} paiId={c.id} raizes={arvore} ocupado={ocupado} enviar={enviar} rotulo="Incluir subcategoria" /></div>
        </details>}
      </div>
    </article>)}
    <section className={caixa}>
      <h2 className="font-semibold">Nova categoria principal</h2>
      <FormCategoria categoria={null} paiId={null} raizes={arvore} ocupado={ocupado} enviar={enviar} rotulo="Incluir categoria" />
    </section>
  </div>
}
