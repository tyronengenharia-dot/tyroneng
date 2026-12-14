// Tela Armazenamento da Central (pedido da Tyron em 14/12/2026): quanto o projeto ocupa no Supabase
// Storage, quanto é da Central, e sugestões para liberar espaço, como o celular faz com a memória cheia.

/** Bucket privado da Central no Supabase Storage (migração 0047). */
export const BUCKET_LICITACOES = 'licitacoes'
export const ROTA_ARMAZENAMENTO = '/admin/licitacao/monitoramento/armazenamento'
export const GB = 1024 ** 3

/** Opções de limite oferecidas ao admin: o plano gratuito do Supabase tem 1 GB; o Pro inclui 100 GB. */
export const LIMITES = [
  { bytes: 1 * GB, rotulo: '1 GB (plano gratuito do Supabase)' },
  { bytes: 5 * GB, rotulo: '5 GB' },
  { bytes: 10 * GB, rotulo: '10 GB' },
  { bytes: 50 * GB, rotulo: '50 GB' },
  { bytes: 100 * GB, rotulo: '100 GB (incluídos no plano Pro)' },
] as const

const NOMES_BUCKETS: Record<string, string> = {
  licitacoes: 'Documentos de licitações', acervo: 'Acervo técnico', comprovantes: 'Comprovantes',
  documentos: 'Documentos gerais', 'diario de obra': 'Diário de obra', receipts: 'Recibos',
}
export const nomeBucket = (b: string) => NOMES_BUCKETS[b] ?? b

const numero = (casas: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 })
/** 1.536 → "1,5 KB"; base 1024, como o painel do Supabase. */
export function formatarBytes(b: number) {
  const v = Math.max(0, Number(b) || 0)
  if (v < 1024) return `${v} B`
  const [u, d] = v < 1024 ** 2 ? ['KB', 1024] : v < GB ? ['MB', 1024 ** 2] : ['GB', GB]
  const x = v / (d as number)
  return `${numero(x < 10 ? 1 : 0).format(x)} ${u}`
}

export interface UsoArmazenamento {
  limite: number
  buckets: { bucket: string; bytes: number; arquivos: number }[]
  orfaos: { bytes: number; arquivos: number; caminhos: string[] }
}

/** Totais para a barra: Central, outros módulos, livre e o nível de alerta. */
export function resumirUso(uso: UsoArmazenamento) {
  const central = uso.buckets.filter(b => b.bucket === 'licitacoes').reduce((s, b) => s + Number(b.bytes), 0)
  const total = uso.buckets.reduce((s, b) => s + Number(b.bytes), 0)
  const limite = Number(uso.limite)
  const fracao = limite > 0 ? total / limite : 1
  return {
    total, central, outros: total - central, limite, livre: Math.max(0, limite - total), fracao,
    nivel: fracao >= 1 ? 'cheio' as const : fracao >= 0.8 ? 'alerta' as const : 'normal' as const,
  }
}

export interface LinhaGuardada {
  chave: string; objeto: string | null; orgao: string | null; encerramento_em: string | null
  guardando: boolean; pedida_em: string | null; verificada_em: string | null; erro: string | null
  status: string | null; arquivos: number; bytes: number; substituidos: number; bytes_substituidos: number; ultimo_guardado: string | null
}

export type IdSugestao = 'perdidas' | 'encerradas' | 'substituidas'
export interface Sugestao { id: IdSugestao; titulo: string; descricao: string; chaves: string[]; bytes: number }

const DIA = 86_400_000
/**
 * Sugestões de limpeza, sem repetir licitação entre elas. Ganhas e em andamento em Minhas licitações
 * nunca são sugeridas. "Substituídas" apaga só as versões antigas, que são as únicas cópias.
 */
export function sugestoesLimpeza(linhas: LinhaGuardada[], agora: number): Sugestao[] {
  const comArquivos = linhas.filter(l => l.arquivos > 0)
  const perdidas = comArquivos.filter(l => l.status === 'perdeu')
  const encerradas = comArquivos.filter(l => !l.status && l.encerramento_em && Date.parse(l.encerramento_em) < agora - 30 * DIA)
  const ja = new Set([...perdidas, ...encerradas].map(l => l.chave))
  const substituidas = comArquivos.filter(l => l.substituidos > 0 && !ja.has(l.chave) && l.status !== 'ganhou')
  const soma = (ls: LinhaGuardada[], campo: 'bytes' | 'bytes_substituidos' = 'bytes') => ls.reduce((s, l) => s + Number(l[campo]), 0)
  return [
    { id: 'perdidas' as const, titulo: 'Licitações perdidas', descricao: 'Marcadas como perdidas em Minhas licitações.', chaves: perdidas.map(l => l.chave), bytes: soma(perdidas) },
    { id: 'encerradas' as const, titulo: 'Encerradas sem participação', descricao: 'Prazo encerrado há mais de 30 dias e nunca levadas para Minhas licitações.', chaves: encerradas.map(l => l.chave), bytes: soma(encerradas) },
    { id: 'substituidas' as const, titulo: 'Versões substituídas', descricao: 'Versões antigas de editais trocados pelo órgão. O PNCP já apagou as dele: estas são as únicas cópias.', chaves: substituidas.map(l => l.chave), bytes: soma(substituidas, 'bytes_substituidos') },
  ].filter(s => s.chaves.length > 0)
}
