'use client'

// 1.058, 2.074–2.078 · Mapa das oportunidades por município do RJ. O servidor manda só os números por
// município (licitacao_mapa); os contornos vêm da malha do IBGE já projetada (malhaRj.json). Calor e
// bolhas usam os mesmos números; a tabela abaixo repete tudo em texto, para leitura sem cor e teclado.
import Link from 'next/link'
import { useMemo, useState, type MouseEvent } from 'react'
import { Crosshair, Home, X } from 'lucide-react'
import MALHA from '@/lib/malhaRj.json'
import { linkComFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { linkOportunidades } from '@/lib/licitacaoOportunidades'
import {
  COMO_MEDE_DISTANCIA, COR_BOLHA, COR_SEM_REGISTRO, MEDIDAS_MAPA, ORIGENS, RAMPA_MAPA, VISTAS_MAPA, descreverOrigens, distanciaKm, faixa,
  formatarKm, formatarMedida, kmNaMalha, limitesFaixas, linkMapa, medir, noMeio, projetar, raio, reaisMapa,
  type DadosMapa, type MedidaMapa, type MunicipioMapa, type SedeMapa, type VistaMapa,
} from '@/lib/licitacaoMapa'
import { OPCOES_RAIO } from '@/lib/licitacaoFiltros'

interface Contorno { codigo: number; nome: string; d: string; centro: [number, number]; origem: string; geo: [number, number] }
const CONTORNOS = MALHA.municipios as Contorno[]
const FUNDO = '#18181b'
const ROTA_CALENDARIO = '/admin/licitacao/monitoramento/calendario'
const n = (v: number) => v.toLocaleString('pt-BR')

export function MapaCliente({ dados, filtro, vistaInicial, medidaInicial, selecionadoInicial, sede }: {
  dados: DadosMapa; filtro: FiltroLicitacoes; vistaInicial: VistaMapa; medidaInicial: MedidaMapa; selecionadoInicial: number | null
  sede: SedeMapa | null
}) {
  const [vista, setVista] = useState(vistaInicial)
  const [medida, setMedida] = useState(medidaInicial)
  const [selecionado, setSelecionado] = useState<number | null>(selecionadoInicial)
  const [dica, setDica] = useState<{ codigo: number; x: number; y: number; virar: boolean } | null>(null)
  const [todas, setTodas] = useState(false)

  const porCodigo = useMemo(() => new Map(dados.municipios.map(m => [m.codigo, m])), [dados])
  const maior = useMemo(() => Math.max(0, ...dados.municipios.map(m => medir(m, medida))), [dados, medida])
  const ordenados = useMemo(() => [...dados.municipios].filter(m => medir(m, medida) > 0)
    .sort((a, b) => medir(b, medida) - medir(a, medida) || a.codigo - b.codigo), [dados, medida])
  const nome = (codigo: number) => CONTORNOS.find(c => c.codigo === codigo)?.nome ?? String(codigo)
  // 2.077: distância da sede até o centro do município, a mesma conta do filtro por raio no banco.
  const pontoSede = sede ? [sede.longitude, sede.latitude] : null
  const daSede = (codigo: number) => {
    const c = pontoSede && CONTORNOS.find(x => x.codigo === codigo)
    return c ? distanciaKm(pontoSede!, c.geo) : null
  }
  const sedeNaMalha = pontoSede ? projetar(pontoSede, MALHA.projecao) : null
  // Rótulos diretos só nos cinco maiores, para não cobrir o mapa.
  const rotulados = new Set(ordenados.slice(0, 5).map(m => m.codigo))

  // Vista, medida e município escolhido ficam na URL, para recarregar e compartilhar igual.
  function mudar(nova: { vista?: VistaMapa; medida?: MedidaMapa; selecionado?: number | null }) {
    const v = nova.vista ?? vista, m = nova.medida ?? medida, s = nova.selecionado === undefined ? selecionado : nova.selecionado
    if (nova.vista) setVista(nova.vista)
    if (nova.medida) setMedida(nova.medida)
    if (nova.selecionado !== undefined) setSelecionado(nova.selecionado)
    window.history.replaceState(null, '', linkMapa(filtro, { vista: v, medida: m, selecionado: s }))
  }

  function mover(e: MouseEvent<SVGSVGElement>) {
    const alvo = (e.target as Element).closest('[data-codigo]')
    if (!alvo) { setDica(null); return }
    const caixa = e.currentTarget.parentElement!.getBoundingClientRect()
    const x = e.clientX - caixa.left
    setDica({ codigo: Number(alvo.getAttribute('data-codigo')), x, y: e.clientY - caixa.top, virar: x > caixa.width - 270 })
  }
  function clicar(e: MouseEvent<SVGSVGElement>) {
    const alvo = (e.target as Element).closest('[data-codigo]')
    if (alvo) { const c = Number(alvo.getAttribute('data-codigo')); mudar({ selecionado: c === selecionado ? null : c }) }
  }

  const cor = (codigo: number) => {
    if (vista === 'bolhas') return COR_SEM_REGISTRO
    const f = faixa(medir(porCodigo.get(codigo), medida), maior)
    return f === null ? COR_SEM_REGISTRO : RAMPA_MAPA[f]
  }
  const atual = selecionado ? porCodigo.get(selecionado) : undefined
  const contornoSel = selecionado ? CONTORNOS.find(c => c.codigo === selecionado) : undefined
  const sobre = dica ? porCodigo.get(dica.codigo) : undefined
  const limites = limitesFaixas(maior)
  const botao = 'rounded-lg border px-3 py-1.5 text-xs transition-colors'
  const ativo = 'border-zinc-500 bg-zinc-800 text-zinc-100'
  const inativo = 'border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Forma do mapa" className="flex gap-2">
        {(Object.keys(VISTAS_MAPA) as VistaMapa[]).map(v => <button key={v} type="button" aria-pressed={v === vista}
          onClick={() => mudar({ vista: v })} className={`${botao} ${v === vista ? ativo : inativo}`}>{VISTAS_MAPA[v]}</button>)}
      </div>
      <div role="group" aria-label="O que medir" className="flex flex-wrap gap-2">
        {(Object.keys(MEDIDAS_MAPA) as MedidaMapa[]).map(m => <button key={m} type="button" aria-pressed={m === medida}
          onClick={() => mudar({ medida: m })} className={`${botao} ${m === medida ? ativo : inativo}`}>{MEDIDAS_MAPA[m]}</button>)}
      </div>
    </div>
    {sede && <nav aria-label="Distância da sede" className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
      <span>Distância da sede:</span>
      {[undefined, ...OPCOES_RAIO].map(r => {
        const marcado = r === filtro.raioKm
        return <Link key={r ?? 0} aria-current={marcado ? 'true' : undefined} className={`${botao} ${marcado ? ativo : inativo}`}
          href={linkMapa({ ...filtro, raioKm: r }, { vista, medida, selecionado })}>{r ? `até ${r} km` : 'qualquer'}</Link>
      })}
      {filtro.raioKm && !(OPCOES_RAIO as readonly number[]).includes(filtro.raioKm) && <span className={`${botao} ${ativo}`}>até {filtro.raioKm} km</span>}
      <span className="text-zinc-500">em linha reta até o centro do município</span>
    </nav>}

    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
        <div className="relative">
          <svg viewBox={`0 0 ${MALHA.largura} ${MALHA.altura}`} className="h-auto w-full cursor-pointer select-none" role="img"
            aria-label={`Mapa do Rio de Janeiro: ${MEDIDAS_MAPA[medida].toLowerCase()} por município`}
            onMouseMove={mover} onMouseLeave={() => setDica(null)} onClick={clicar}>
            <g stroke={FUNDO} strokeWidth={1.2} strokeLinejoin="round">
              {CONTORNOS.map(c => <path key={c.codigo} data-codigo={c.codigo} d={c.d} fill={cor(c.codigo)}
                className="transition-[filter] hover:brightness-125" />)}
            </g>
            {vista === 'bolhas' && <g>
              {/* Maiores primeiro, para as pequenas ficarem por cima; anel da cor do fundo separa as que se tocam. */}
              {[...ordenados].map(m => ({ m, c: CONTORNOS.find(x => x.codigo === m.codigo) })).filter(x => x.c)
                .map(({ m, c }) => <circle key={m.codigo} data-codigo={m.codigo} cx={c!.centro[0]} cy={c!.centro[1]}
                  r={raio(medir(m, medida), maior)} fill={COR_BOLHA} fillOpacity={0.85} stroke={FUNDO} strokeWidth={2} />)}
            </g>}
            {contornoSel && <path d={contornoSel.d} fill="none" stroke="#FF5A1F" strokeWidth={3} pointerEvents="none" />}
            <g pointerEvents="none" fontSize={15} fontWeight={600} textAnchor="middle" fill="#fafafa" stroke={FUNDO} strokeWidth={4}
              paintOrder="stroke" strokeLinejoin="round">
              {CONTORNOS.filter(c => rotulados.has(c.codigo)).map(c => <text key={c.codigo} x={c.centro[0]}
                y={c.centro[1] - (vista === 'bolhas' ? raio(medir(porCodigo.get(c.codigo), medida), maior) + 6 : 0)
                  // Rótulo em cima da sede sobe, para o marcador continuar visível.
                  - (sedeNaMalha && vista !== 'bolhas' && Math.hypot(c.centro[0] - sedeNaMalha[0], c.centro[1] - sedeNaMalha[1]) < 24 ? 16 : 0)}>{c.nome}</text>)}
            </g>
            {sedeNaMalha && <g pointerEvents="none">
              {filtro.raioKm && <circle cx={sedeNaMalha[0]} cy={sedeNaMalha[1]} r={kmNaMalha(filtro.raioKm, MALHA.projecao)} fill="none"
                stroke="#e4e4e7" strokeWidth={2} strokeDasharray="8 6" />}
              <circle cx={sedeNaMalha[0]} cy={sedeNaMalha[1]} r={8} fill="#fafafa" stroke={FUNDO} strokeWidth={3} />
              <circle cx={sedeNaMalha[0]} cy={sedeNaMalha[1]} r={3} fill={FUNDO} />
            </g>}
          </svg>
          {dica && <div role="tooltip" className="pointer-events-none absolute z-10 w-60 rounded-lg border border-zinc-700 bg-zinc-950/95 p-3 text-xs shadow-xl"
            style={{ left: dica.x + 14, top: dica.y + 14, transform: dica.virar ? 'translateX(calc(-100% - 28px))' : undefined }}>
            <p className="font-semibold text-zinc-100">{nome(dica.codigo)}</p>
            {sobre ? <dl className="mt-1.5 space-y-0.5 text-zinc-300">
              <div className="flex justify-between gap-3"><dt>Oportunidades</dt><dd className="tabular-nums">{n(sobre.quantidade)}</dd></div>
              <div className="flex justify-between gap-3"><dt>Com prazo aberto</dt><dd className="tabular-nums">{n(sobre.abertas)}</dd></div>
              <div className="flex justify-between gap-3"><dt>Valor estimado</dt><dd className="tabular-nums">{reaisMapa(Number(sobre.valor))}</dd></div>
            </dl> : <p className="mt-1 text-zinc-400">Nenhuma oportunidade com estes filtros.</p>}
            {sede && <p className="mt-1 text-zinc-400">Da sede: {formatarKm(daSede(dica.codigo)!)} em linha reta</p>}
            <p className="mt-1.5 text-zinc-500">Clique para ver detalhes.</p>
          </div>}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-zinc-400">
          {vista === 'calor'
            ? <><span>{MEDIDAS_MAPA[medida]}:</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-4 rounded-sm" style={{ background: COR_SEM_REGISTRO }} />nenhuma</span>
              {RAMPA_MAPA.map((c, i) => limites[i] <= (limites[i + 1] ?? maior) && maior > 0 && <span key={c} className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded-sm" style={{ background: c }} />
                {i === RAMPA_MAPA.length - 1 ? `${formatarMedida(medida, limites[i])} a ${formatarMedida(medida, maior)}` : `a partir de ${formatarMedida(medida, limites[i])}`}</span>)}
              <span className="text-zinc-500">escala logarítmica</span></>
            : <span className="flex items-center gap-2"><svg width="34" height="22" aria-hidden><circle cx="11" cy="11" r="10" fill={COR_BOLHA} fillOpacity={0.85} />
              <circle cx="28" cy="15" r="5" fill={COR_BOLHA} fillOpacity={0.85} /></svg>
              Área da bolha proporcional a {MEDIDAS_MAPA[medida].toLowerCase()}{ordenados[0] && <> · maior: {nome(ordenados[0].codigo)}, {formatarMedida(medida, medir(ordenados[0], medida))}</>}</span>}
          {sede && <span className="flex items-center gap-1.5"><svg width="16" height="16" aria-hidden><circle cx="8" cy="8" r="6" fill="#fafafa" stroke={FUNDO} strokeWidth={2} /><circle cx="8" cy="8" r="2.2" fill={FUNDO} /></svg>
            Sede{filtro.raioKm ? <> · tracejado: {filtro.raioKm} km</> : null}</span>}
        </div>
      </div>

      <aside aria-label="Detalhe do município" className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4 text-sm">
        <label className="block space-y-1 text-xs text-zinc-400">Município
          <select value={selecionado ?? ''} onChange={e => mudar({ selecionado: e.target.value ? Number(e.target.value) : null })}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100">
            <option value="">Todo o estado</option>
            {[...CONTORNOS].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(c =>
              <option key={c.codigo} value={c.codigo}>{c.nome}{porCodigo.has(c.codigo) ? ` (${n(porCodigo.get(c.codigo)!.quantidade)})` : ''}</option>)}
          </select>
        </label>
        {selecionado ? <Detalhe codigo={selecionado} nome={nome(selecionado)} m={atual} filtro={filtro} km={daSede(selecionado)} fechar={() => mudar({ selecionado: null })} />
          : <Estado dados={dados} raioKm={sede ? filtro.raioKm : undefined} />}
      </aside>
    </div>

    <section aria-labelledby="tabela-mapa" className="rounded-xl border border-zinc-800 bg-zinc-900">
      <h2 id="tabela-mapa" className="border-b border-zinc-800 px-4 py-3 text-sm font-semibold">
        Municípios por {MEDIDAS_MAPA[medida].toLowerCase()} <span className="font-normal text-zinc-500">· {n(ordenados.length)} com registros</span></h2>
      {ordenados.length ? <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs uppercase tracking-wider text-zinc-500">
          <th className="px-4 py-2 font-medium">Município</th><th className="px-4 py-2 text-right font-medium">Oportunidades</th>
          <th className="px-4 py-2 text-right font-medium">Prazo aberto</th><th className="px-4 py-2 text-right font-medium">Valor estimado</th>
          {sede && <th className="px-4 py-2 text-right font-medium">Da sede</th>}
          <th className="px-4 py-2 font-medium">Posição</th><th className="px-4 py-2" /></tr></thead>
        <tbody className="divide-y divide-zinc-800">{(todas ? ordenados : ordenados.slice(0, 15)).map(m => <tr key={m.codigo}
          className={m.codigo === selecionado ? 'bg-zinc-800/60' : undefined}>
          <td className="px-4 py-2"><button type="button" onClick={() => mudar({ selecionado: m.codigo })}
            className="inline-flex items-center gap-1.5 text-zinc-100 hover:underline"><Crosshair className="h-3.5 w-3.5 text-zinc-500" />{nome(m.codigo)}</button></td>
          <td className="px-4 py-2 text-right tabular-nums">{n(m.quantidade)}</td>
          <td className="px-4 py-2 text-right tabular-nums">{n(m.abertas)}</td>
          <td className="px-4 py-2 text-right tabular-nums">{reaisMapa(Number(m.valor))}{m.semValor > 0 && <span className="block text-xs text-zinc-500">{n(m.semValor)} sem valor</span>}</td>
          {sede && <td className="px-4 py-2 text-right tabular-nums text-zinc-300">{formatarKm(daSede(m.codigo)!)}</td>}
          <td className="px-4 py-2 text-xs text-zinc-400">{(['execucao', 'unidade', 'ente'] as const).filter(o => m[o] > 0)
            .map(o => `${o === 'execucao' ? 'execução' : o === 'unidade' ? 'unidade' : 'ente'} ${n(m[o])}`).join(' · ')}</td>
          <td className="px-4 py-2 text-right"><Link className="text-xs text-blue-300 hover:underline" href={linkOportunidades({ ...filtro, locais: [m.codigo] })}>Ver lista →</Link></td>
        </tr>)}</tbody>
      </table>
        {ordenados.length > 15 && <button type="button" onClick={() => setTodas(!todas)} className="w-full border-t border-zinc-800 px-4 py-2 text-xs text-zinc-400 hover:text-zinc-200">
          {todas ? 'Mostrar só os 15 primeiros' : `Mostrar os ${n(ordenados.length)} municípios`}</button>}
      </div> : <p className="p-4 text-sm text-zinc-400">Nenhum município com oportunidades nestes filtros.</p>}
    </section>
  </div>
}

function Estado({ dados, raioKm }: { dados: DadosMapa; raioKm?: number }) {
  return <div className="space-y-3">
    <div>
      <p className="text-xs uppercase tracking-wider text-zinc-500">Com estes filtros</p>
      <p className="mt-1 text-2xl font-semibold text-zinc-50">{n(dados.total)} <span className="text-sm font-normal text-zinc-400">oportunidades</span></p>
      <p className="text-xs text-zinc-400">{n(dados.abertas)} com prazo aberto · {reaisMapa(Number(dados.valor))} estimados</p>
    </div>
    <ul className="space-y-1 text-xs text-zinc-300">
      <li>{n(dados.noRj)} em municípios do RJ, no mapa{raioKm ? `, com centro até ${raioKm} km da sede` : ''}</li>
      {dados.semLocal > 0 && <li>{n(dados.semLocal)} sem município identificável (por exemplo, o governo do estado no TCE-RJ)</li>}
      {dados.foraRj.length > 0 && <li>{n(dados.foraRj.reduce((s, f) => s + f.quantidade, 0))} com unidade fora do RJ ({dados.foraRj.map(f => `${f.uf} ${n(f.quantidade)}`).join(', ')})</li>}
    </ul>
    <p className="text-xs text-zinc-500">Passe o mouse para ver os números; clique num município, ou escolha acima, para o detalhe e a lista.</p>
  </div>
}

function Detalhe({ codigo, nome, m, filtro, km, fechar }: {
  codigo: number; nome: string; m: MunicipioMapa | undefined; filtro: FiltroLicitacoes; km: number | null; fechar: () => void
}) {
  const comLocal = { ...filtro, locais: [codigo] }
  return <div className="space-y-3">
    <div className="flex items-start justify-between gap-2">
      <h2 className="text-lg font-semibold text-zinc-50">{nome}</h2>
      <button type="button" onClick={fechar} aria-label="Voltar ao estado" className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><X className="h-4 w-4" /></button>
    </div>
    {km !== null && <p className="flex items-start gap-1.5 text-xs text-zinc-300" title={COMO_MEDE_DISTANCIA}>
      <Home className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" /><span>{formatarKm(km)} da sede, em linha reta até o centro do município</span></p>}
    {!m ? <p className="text-zinc-400">Nenhuma oportunidade neste município com estes filtros.</p> : <>
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-xs text-zinc-500">Oportunidades</dt><dd className="text-xl font-semibold tabular-nums">{n(m.quantidade)}</dd></div>
        <div><dt className="text-xs text-zinc-500">Com prazo aberto</dt><dd className="text-xl font-semibold tabular-nums">{n(m.abertas)}</dd></div>
        <div><dt className="text-xs text-zinc-500">Valor estimado</dt><dd className="tabular-nums">{reaisMapa(Number(m.valor))}</dd></div>
        <div><dt className="text-xs text-zinc-500">Valor com prazo aberto</dt><dd className="tabular-nums">{reaisMapa(Number(m.valorAbertas))}</dd></div>
      </dl>
      {m.semValor > 0 && <p className="text-xs text-zinc-500">{n(m.semValor)} sem valor informado não entram na soma.</p>}
      {m.orgaos.length > 0 && <div>
        <p className="text-xs text-zinc-500">Órgãos com mais registros</p>
        <ul className="mt-1 space-y-0.5">{m.orgaos.map(o => <li key={o.orgao} className="flex justify-between gap-3 text-xs">
          <span className="truncate text-zinc-200">{o.orgao}</span><span className="tabular-nums text-zinc-400">{n(o.quantidade)}</span></li>)}</ul>
      </div>}
      <div>
        <p className="text-xs text-zinc-500">Como chegaram a este município</p>
        <ul className="mt-1 space-y-0.5 text-xs text-zinc-300">{descreverOrigens(m).map(t => <li key={t}>{t}</li>)}</ul>
      </div>
      <div className="flex flex-col gap-2 pt-1">
        <Link href={linkOportunidades(comLocal)} className="rounded-lg bg-[#FF5A1F] px-3 py-2 text-center text-sm font-medium text-white hover:bg-[#ff6d39]">
          Ver as {n(m.quantidade)} oportunidades</Link>
        <Link href={linkComFiltro(ROTA_CALENDARIO, comLocal)} className="rounded-lg border border-zinc-700 px-3 py-2 text-center text-sm text-zinc-200 hover:bg-zinc-800">
          Prazos deste município no calendário</Link>
      </div>
    </>}
    <p className="text-xs text-zinc-500">A posição é a do município, não a da obra. {ORIGENS.execucao} vale primeiro; sem ela, {noMeio(ORIGENS.unidade)}; sem ela, {noMeio(ORIGENS.ente)}.</p>
  </div>
}
