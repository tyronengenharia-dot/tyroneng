'use client'

// 2.073 · Sede da empresa, de onde o mapa e o filtro por raio medem a distância (licitacao_sede, 0050).
// A posição é o centro do município (IBGE) ou as coordenadas que a Tyron informar, com a fonte; a origem
// aparece sempre junto. Só o admin altera (regra do banco); nada é enviado a serviço de mapas.
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Home, Pencil } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import MUNICIPIOS from '@/lib/municipiosRj.json'
import { COMO_MEDE_DISTANCIA, ORIGENS_SEDE, type SedeMapa } from '@/lib/licitacaoMapa'

const NOMES = Object.entries(MUNICIPIOS as Record<string, string>).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
const campo = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600'
const rotulo = 'space-y-1 text-xs text-zinc-400'

/** "-22.9744, -43.3925" (como o Google Maps copia) → [latitude, longitude], ou null. Recusa fora do RJ. */
export function lerCoordenadas(texto: string): [number, number] | null {
  const m = texto.trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,2}(?:[.,]\d+)?)$/)
  if (!m) return null
  const [lat, lon] = [m[1], m[2]].map(v => Number(v.replace(',', '.')))
  if (lat < -23.5 || lat > -20.6 || lon < -45 || lon > -40.8) return null
  return [Math.round(lat * 1e6) / 1e6, Math.round(lon * 1e6) / 1e6]
}

export function SedeEmpresa({ sede }: { sede: SedeMapa }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [informar, setInformar] = useState(sede.origem === 'informada')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const municipio = (MUNICIPIOS as Record<string, string>)[sede.codigoIbge] ?? String(sede.codigoIbge)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const endereco = String(f.get('endereco') ?? '').trim()
    const codigo = Number(f.get('municipio'))
    const mudanca: Record<string, unknown> = { endereco, codigo_ibge: codigo, origem: informar ? 'informada' : 'municipio' }
    if (endereco.length < 5) { setErro('Escreva o endereço da sede.'); return }
    if (informar) {
      const ponto = lerCoordenadas(String(f.get('coordenadas') ?? ''))
      const fonte = String(f.get('fonte') ?? '').trim()
      if (!ponto) { setErro('Coordenadas inválidas: use latitude e longitude no RJ, como "-22.9744, -43.3925".'); return }
      if (fonte.length < 2) { setErro('Diga de onde vieram as coordenadas (por exemplo, "Google Maps").'); return }
      Object.assign(mudanca, { latitude: ponto[0], longitude: ponto[1], fonte })
    }
    setSalvando(true); setErro('')
    const { data, error } = await supabase.from('licitacao_sede').update(mudanca).eq('id', 1).select('id')
    setSalvando(false)
    if (error || !data?.length) { setErro('Não foi possível salvar (só o admin pode mudar a sede).'); return }
    setAberto(false)
    router.refresh()
  }

  return <section aria-labelledby="sede-titulo" className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <h2 id="sede-titulo" className="flex items-center gap-2 font-semibold"><Home className="h-4 w-4 text-zinc-400" /> Sede da empresa</h2>
        <p className="text-zinc-200">{sede.endereco}</p>
        <p className="text-xs text-zinc-400">Posição no mapa: {ORIGENS_SEDE[sede.origem]}{sede.origem === 'municipio' ? ` de ${municipio}` : ` (fonte: ${sede.fonte})`}
          {' '}· {sede.latitude.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}, {sede.longitude.toLocaleString('pt-BR', { maximumFractionDigits: 4 })}
          {' '}· alterada em {new Date(sede.alteradaEm).toLocaleDateString('pt-BR')}</p>
        <p className="text-xs text-zinc-500">{COMO_MEDE_DISTANCIA}</p>
      </div>
      {!aberto && <button type="button" onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800">
        <Pencil className="h-3.5 w-3.5" /> Alterar</button>}
    </div>
    {aberto && <form onSubmit={salvar} className="mt-4 space-y-3 border-t border-zinc-800 pt-4">
      <div className="grid gap-3 md:grid-cols-3">
        <label className={`${rotulo} md:col-span-2`}>Endereço
          <input name="endereco" defaultValue={sede.endereco} maxLength={300} required className={campo} /></label>
        <label className={rotulo}>Município
          <select name="municipio" defaultValue={sede.codigoIbge} className={campo}>
            {NOMES.map(([c, nome]) => <option key={c} value={c}>{nome}</option>)}</select></label>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs text-zinc-400">Posição usada para medir distâncias</legend>
        <label className="flex items-center gap-2 text-zinc-300"><input type="radio" name="origem" checked={!informar} onChange={() => setInformar(false)} />
          Centro do município (IBGE)</label>
        <label className="flex items-center gap-2 text-zinc-300"><input type="radio" name="origem" checked={informar} onChange={() => setInformar(true)} />
          Coordenadas exatas da sede</label>
      </fieldset>
      {informar && <div className="grid gap-3 md:grid-cols-2">
        <label className={rotulo}>Latitude, longitude (no Google Maps: botão direito no local, clicar nos números)
          <input name="coordenadas" inputMode="decimal" required className={campo} placeholder="-22.9744, -43.3925"
            defaultValue={sede.origem === 'informada' ? `${sede.latitude}, ${sede.longitude}` : ''} /></label>
        <label className={rotulo}>De onde vieram
          <input name="fonte" maxLength={120} required className={campo} placeholder="Ex.: Google Maps" defaultValue={sede.fonte ?? ''} /></label>
      </div>}
      {erro && <p role="alert" className="text-xs text-red-300">{erro}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={salvando} className="rounded-lg bg-[#FF5A1F] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#ff6d39] disabled:opacity-60">
          {salvando ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" onClick={() => { setAberto(false); setErro('') }} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800">Cancelar</button>
      </div>
    </form>}
  </section>
}
