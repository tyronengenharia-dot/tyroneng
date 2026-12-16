// 1.058, 2.074–2.078 · Mapa das oportunidades por município do RJ. Sem dependências de servidor: usado
// pela página e pelo componente do navegador. Os números vêm de licitacao_mapa (migração 0049) e os
// contornos de malhaRj.json (malha do IBGE, scripts/gerar-malha-rj.mjs).
import { filtroParaParams, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'

export const ROTA_MAPA = '/admin/licitacao/monitoramento/mapa'

export interface MunicipioMapa {
  codigo: number
  quantidade: number
  abertas: number
  valor: number
  valorAbertas: number
  semValor: number
  /** Quantas entraram por cada regra de posição (ver ORIGENS). */
  execucao: number
  unidade: number
  ente: number
  orgaos: { orgao: string; quantidade: number }[]
}

export interface DadosMapa {
  total: number
  valor: number
  abertas: number
  /** Oportunidades com município no RJ (cada uma uma vez). */
  noRj: number
  /** Sem município identificável (governo do estado no TCE-RJ, por exemplo). */
  semLocal: number
  foraRj: { uf: string; quantidade: number }[]
  municipios: MunicipioMapa[]
}

/** Como cada oportunidade foi posta no mapa, da regra mais precisa para a menos precisa (2.074). */
export const ORIGENS = {
  execucao: 'Execução confirmada no edital',
  unidade: 'Município da unidade compradora',
  ente: 'Ente informante (TCE-RJ)',
} as const

export const VISTAS_MAPA = { calor: 'Mapa de calor', bolhas: 'Bolhas por município' } as const
export type VistaMapa = keyof typeof VISTAS_MAPA
export const MEDIDAS_MAPA = { quantidade: 'Oportunidades', abertas: 'Com prazo aberto', valor: 'Valor estimado' } as const
export type MedidaMapa = keyof typeof MEDIDAS_MAPA

// Rampa sequencial de um só tom (a mesma dos Indicadores), do quase zero perto do fundo ao maior.
export const RAMPA_MAPA = ['#0e3d7e', '#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7'] as const
export const COR_SEM_REGISTRO = '#27272a'
export const COR_BOLHA = '#338ced'

type Parametros = URLSearchParams | Record<string, string | string[] | undefined>
const um = (p: Parametros, nome: string) => {
  const v = p instanceof URLSearchParams ? p.get(nome) : p[nome]
  return (Array.isArray(v) ? v[0] : v) ?? ''
}

export function lerMapa(params: Parametros): { vista: VistaMapa; medida: MedidaMapa; selecionado: number | null } {
  const vista = um(params, 'vista'), medida = um(params, 'medida'), sel = um(params, 'sel')
  return {
    vista: vista in VISTAS_MAPA ? vista as VistaMapa : 'calor',
    medida: medida in MEDIDAS_MAPA ? medida as MedidaMapa : 'quantidade',
    selecionado: /^33\d{5}$/.test(sel) ? Number(sel) : null,
  }
}

/** Link do mapa com o filtro; vista e medida padrão ficam fora da URL. Sem filtro, "todas=1" evita a
 *  troca pelo filtro padrão, como no calendário. */
export function linkMapa(filtro: FiltroLicitacoes, opcoes: { vista?: VistaMapa; medida?: MedidaMapa; selecionado?: number | null } = {}) {
  const extras: Record<string, string> = {}
  if (opcoes.vista && opcoes.vista !== 'calor') extras.vista = opcoes.vista
  if (opcoes.medida && opcoes.medida !== 'quantidade') extras.medida = opcoes.medida
  if (opcoes.selecionado) extras.sel = String(opcoes.selecionado)
  const p = filtroParaParams(filtro, extras)
  if (![...p.keys()].some(k => !['vista', 'medida', 'sel'].includes(k))) p.set('todas', '1')
  return `${ROTA_MAPA}?${p}`
}

export const medir = (m: MunicipioMapa | undefined, medida: MedidaMapa) =>
  !m ? 0 : medida === 'valor' ? Number(m.valor) : medida === 'abertas' ? m.abertas : m.quantidade

/** Faixa de cor (0 a RAMPA_MAPA.length - 1) em escala logarítmica até o maior; null sem registro. */
export function faixa(valor: number, maior: number): number | null {
  if (!(valor > 0) || !(maior > 0)) return null
  const n = RAMPA_MAPA.length
  return Math.min(n - 1, Math.floor((Math.log1p(valor) / Math.log1p(maior)) * n))
}

/** Limites inferiores das faixas, arredondados para cima (contagens inteiras, valores em reais). */
export function limitesFaixas(maior: number): number[] {
  const n = RAMPA_MAPA.length
  return Array.from({ length: n }, (_, i) => i === 0 ? (maior > 0 ? Math.min(1, maior) : 0) : Math.ceil(Math.expm1((Math.log1p(maior) * i) / n)))
}

/** Raio da bolha: área proporcional à medida. */
export function raio(valor: number, maior: number, maximo = 30, minimo = 3): number {
  if (!(valor > 0) || !(maior > 0)) return 0
  return Math.max(minimo, maximo * Math.sqrt(valor / maior))
}

export function reaisMapa(n: number): string {
  const f = (v: number, d = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: d })
  if (n >= 1e9) return `R$ ${f(n / 1e9)} bi`
  if (n >= 1e6) return `R$ ${f(n / 1e6)} mi`
  if (n >= 1e3) return `R$ ${f(n / 1e3, 0)} mil`
  return `R$ ${f(n, 0)}`
}

export function formatarMedida(medida: MedidaMapa, valor: number): string {
  return medida === 'valor' ? reaisMapa(valor) : valor.toLocaleString('pt-BR')
}

/** Só a primeira letra em minúscula, para usar o rótulo no meio da frase sem estragar siglas (TCE-RJ). */
export const noMeio = (rotulo: string) => rotulo.charAt(0).toLowerCase() + rotulo.slice(1)

/** Frase de precisão do município (2.074): quantas por cada regra, da mais precisa para a menos. */
export function descreverOrigens(m: MunicipioMapa): string[] {
  return (Object.keys(ORIGENS) as (keyof typeof ORIGENS)[]).filter(o => m[o] > 0)
    .map(o => `${m[o].toLocaleString('pt-BR')} · ${noMeio(ORIGENS[o])}`)
}

/** Distância em linha reta (haversine, Terra com 6.371 km), em km com uma casa; a mesma conta da 0050.
 *  Pontos em [longitude, latitude]. */
export function distanciaKm([lon1, lat1]: readonly number[], [lon2, lat2]: readonly number[]): number {
  const r = (g: number) => (g * Math.PI) / 180
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)) * 10) / 10
}

// 2.073, 2.077 · Sede da empresa (licitacao_sede, 0050) e distância até cada município.
export interface SedeMapa {
  endereco: string
  codigoIbge: number
  latitude: number
  longitude: number
  origem: 'municipio' | 'informada'
  fonte: string | null
  alteradaEm: string
}
export const ORIGENS_SEDE: Record<SedeMapa['origem'], string> = {
  municipio: 'centro do município (IBGE)',
  informada: 'coordenadas informadas pela Tyron',
}
/** Como a distância é medida: dita junto de todo número de distância. */
export const COMO_MEDE_DISTANCIA = 'Distância em linha reta da sede até o centro do município da oportunidade (centroide do IBGE), não pela estrada.'

interface Projecao { oeste: number; norte: number; cosLat: number; escala: number }
/** [longitude, latitude] para a posição na malha (a mesma conta de scripts/gerar-malha-rj.mjs). */
export function projetar([lon, lat]: readonly number[], p: Projecao): [number, number] {
  return [(lon - p.oeste) * p.cosLat * p.escala, (p.norte - lat) * p.escala]
}
/** Raio em km na escala da malha (1 grau de latitude = 2π·6.371/360 km). */
export function kmNaMalha(km: number, p: Projecao): number {
  return (km / ((2 * Math.PI * 6371) / 360)) * p.escala
}
/** "12 km", "8,4 km", "0 km": uma casa só abaixo de 10 km. */
export function formatarKm(km: number): string {
  return `${(km < 10 ? Math.round(km * 10) / 10 : Math.round(km)).toLocaleString('pt-BR')} km`
}
