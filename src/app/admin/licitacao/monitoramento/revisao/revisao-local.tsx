'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'

type Fonte = { fonte: string; identificador: string; observada_em: string }
type Municipio = { codigo_ibge: number; nome: string; uf: string }
type Evidencia = { documento: string; url: string; trecho: string; pagina?: number; item?: string }
type Revisao = Fonte & { id: string; codigo_ibge: number; motivo: string; criada_em: string; autor: string;
  estado: string; decidida_em?: string; revisor?: string; decisao?: string; evidencia?: Evidencia }
const campo = 'block w-full rounded border border-zinc-700 bg-zinc-950 p-2 text-sm'
const botao = 'rounded bg-blue-700 px-4 py-2 text-sm disabled:opacity-50'
const caixa = 'space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4'
const data = (iso: string) => new Date(iso).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})

export function RevisaoLocal({ fontes, municipios, revisoes }: { fontes: Fonte[]; municipios: Municipio[]; revisoes: Revisao[] }) {
  const router = useRouter()
  const [ocupado,setOcupado] = useState(false)
  const [mensagem,setMensagem] = useState('')
  async function enviar(event: FormEvent<HTMLFormElement>, revisao?: Revisao) {
    event.preventDefault()
    if (ocupado) return
    const form = event.currentTarget
    const dados = new FormData(form)
    const texto = (nome: string) => String(dados.get(nome) ?? '').trim()
    setOcupado(true)
    setMensagem('')
    try {
      let erro
      if (revisao) {
        const estado = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value
        const resposta = await supabase.rpc('decidir_local_licitacao',{ p_id:revisao.id,p_estado:estado,p_decisao:texto('motivo'),
          p_documento:texto('documento'),p_url:texto('url'),p_trecho:texto('trecho'),p_pagina:texto('pagina') ? Number(texto('pagina')) : null,p_item:texto('item') })
        erro = resposta.error
      } else {
        const fonte = fontes[Number(texto('fonte'))]
        const resposta = await supabase.rpc('sugerir_local_licitacao',{ p_fonte:fonte.fonte,p_identificador:fonte.identificador,
          p_versao:fonte.observada_em,p_municipio:Number(texto('municipio')),p_motivo:texto('motivo') })
        erro = resposta.error
      }
      if (erro) { setMensagem(erro.message); return }
      form.reset()
      setMensagem('Revisão registrada.')
      router.refresh()
    } catch { setMensagem('Falha ao enviar. Atualize o histórico antes de tentar novamente.') }
    finally { setOcupado(false) }
  }
  return <>
    <form className={caixa} onSubmit={e => enviar(e)}>
      <h2 className="font-semibold">Indicar localização incerta</h2>
      <label className="block">Versão da fonte<select name="fonte" className={campo}>{fontes.map((f,i)=>
        <option key={f.fonte+f.identificador} value={i}>{f.fonte} · {f.identificador} · {data(f.observada_em)}</option>)}</select></label>
      <label className="block">Município sugerido<select required name="municipio" defaultValue="" className={campo}>
        <option value="">Selecione o município</option>{municipios.map(m=><option key={m.codigo_ibge} value={m.codigo_ibge}>{m.nome}/{m.uf}</option>)}</select></label>
      <label className="block">Motivo da indicação<textarea name="motivo" required maxLength={2000} className={campo}/></label>
      <button className={botao} disabled={ocupado || !fontes.length}>Registrar indicação</button>
    </form>
    <p role="status">{mensagem}</p>
    <h2 className="font-semibold">Histórico de revisão</h2>
    {!revisoes.length && <p>Nenhuma indicação registrada.</p>}
    {revisoes.map(r => <article key={r.id} className={caixa}>
      <h3 className="font-semibold">{municipios.find(m=>m.codigo_ibge===r.codigo_ibge)?.nome ?? r.codigo_ibge} · {r.estado}</h3>
      <p className="text-sm">{r.fonte} · {r.identificador} · Versão de {data(r.observada_em)}</p>
      <p>{r.motivo}</p><p className="text-sm text-zinc-400">Indicação de {r.autor} em {data(r.criada_em)}</p>
      {r.decidida_em && <p>{r.decisao} · {r.revisor} · {data(r.decidida_em)}</p>}
      {r.evidencia && <div><blockquote>{r.evidencia.trecho}</blockquote><a className="text-blue-300" href={r.evidencia.url} rel="noreferrer" target="_blank">{r.evidencia.documento} {r.evidencia.pagina && '· pág. '+r.evidencia.pagina} {r.evidencia.item}</a></div>}
      {r.estado==='incerta' && <details><summary>Revisar indicação</summary>
        <form className="mt-3 space-y-2" onSubmit={e=>enviar(e,r)}>
          <label className="block">Justificativa da decisão<textarea className={campo} name="motivo" required maxLength={2000}/></label>
          <fieldset className="space-y-2"><legend>Evidência para confirmação</legend>
            <label className="block">Documento<input className={campo} name="documento"/></label>
            <label className="block">Endereço oficial (HTTPS)<input className={campo} type="url" name="url"/></label>
            <label className="block">Trecho do documento<textarea className={campo} name="trecho"/></label>
            <label className="block">Página ou folha do PDF<input className={campo} type="number" name="pagina" min="1"/></label>
            <label className="block">Item ou seção<input className={campo} name="item"/></label>
          </fieldset>
          <div className="flex gap-3"><button className={botao} disabled={ocupado} value="confirmada">Confirmar com evidência</button>
          <button className="rounded border px-3 py-2" disabled={ocupado} value="descartada">Descartar indicação</button></div>
        </form></details>}
    </article>)}
  </>
}
