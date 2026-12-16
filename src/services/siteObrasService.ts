// Obras do site no admin (item 6.01, migration 0069). Só o admin lê e grava (RLS).
// As regras de formato ficam em src/lib/siteObras.ts; quem decide é o banco.
import { supabase } from '@/lib/supabaseClient'
import { prepararFotoSite } from '@/lib/siteFotos'
import {
  BUCKET_SITE,
  galeriaVazia,
  slugDe,
  type DadosObraSite,
  type FotoSite,
  type ObraSite,
  type TipoObraSite,
} from '@/lib/siteObras'

export type Leitura<T> = { ok: true; dados: T } | { ok: false; semMigracao: boolean; erro: string }
type ErroBanco = { code?: string; message: string } | null

const semTabela = (code?: string) => code === '42P01' || code === 'PGRST205' || code === 'PGRST202'

const MENSAGENS: Record<string, string> = {
  site_obras_slug_unico: 'Já existe outra obra com esse endereço. Escolha outro.',
  site_obras_slug: 'Endereço inválido: use só letras minúsculas sem acento, números e hífen.',
  site_obras_nome: 'Dê um nome à obra (de 2 a 80 caracteres).',
  site_obras_tipo: 'Tipo deve ser Residencial ou Comercial.',
  site_obras_ano: 'Ano com 4 dígitos (ex.: 2026).',
  site_obras_numeros: 'Confira os números: aditivos em % (ex.: 0%) e área só com o número (ex.: 306,93).',
  site_obras_tamanhos: 'Algum texto passou do tamanho máximo.',
  site_obras_capa: 'A foto de capa está num formato que o site não aceita. Envie de novo.',
  site_obras_galeria: 'Alguma foto da galeria está num formato que o site não aceita, ou há mais de 30 num grupo.',
  site_obras_depoimento: 'Depoimento precisa de autor e de quem ele é.',
  site_obras_completa_para_publicar: 'Para publicar, preencha todos os campos, a capa e a autorização do cliente.',
}

export function traduzirErro(e: ErroBanco): string {
  if (!e) return 'Erro desconhecido'
  if (semTabela(e.code)) return 'Falta aplicar a migration 0069 no SQL Editor do Supabase.'
  if (e.code === '42501') return 'Só o administrador mexe nas obras do site.'
  const restricao = /constraint "([^"]+)"/.exec(e.message)?.[1]
  return (restricao && MENSAGENS[restricao]) || e.message
}

const normalizar = (o: ObraSite): ObraSite => ({ ...o, galeria: { ...galeriaVazia(), ...(o.galeria ?? {}) } })

export async function listarObrasSite(): Promise<Leitura<ObraSite[]>> {
  const { data, error } = await supabase.from('site_obras').select('*').order('ordem').order('criado_em')
  if (error) return { ok: false, semMigracao: semTabela(error.code), erro: traduzirErro(error) }
  return { ok: true, dados: ((data ?? []) as ObraSite[]).map(normalizar) }
}

export async function lerObraSite(id: string): Promise<Leitura<ObraSite | null>> {
  const { data, error } = await supabase.from('site_obras').select('*').eq('id', id).maybeSingle()
  if (error) return { ok: false, semMigracao: semTabela(error.code), erro: traduzirErro(error) }
  return { ok: true, dados: data ? normalizar(data as ObraSite) : null }
}

/** Cria um rascunho. O endereço sai do nome; se já existir, ganha -2, -3... */
export async function criarObraSite(nome: string, tipo: TipoObraSite): Promise<{ id: string } | { erro: string }> {
  const base = slugDe(nome)
  for (let n = 1; n <= 20; n++) {
    const slug = n === 1 ? base : `${base.slice(0, 76)}-${n}`
    const { data, error } = await supabase.from('site_obras').insert({ nome: nome.trim(), tipo, slug }).select('id').single()
    if (!error && data) return { id: data.id as string }
    if (error?.code !== '23505') return { erro: traduzirErro(error) }
  }
  return { erro: 'Já existem muitas obras com esse nome. Mude o nome.' }
}

export async function salvarObraSite(id: string, dados: DadosObraSite): Promise<string | null> {
  const { error } = await supabase.from('site_obras').update(dados).eq('id', id)
  return error ? traduzirErro(error) : null
}

export async function apagarObraSite(id: string): Promise<string | null> {
  const { error } = await supabase.from('site_obras').delete().eq('id', id)
  return error ? traduzirErro(error) : null
}

/** Grava a ordem da lista inteira (a primeira obra publicada é o destaque da home). */
export async function reordenarObrasSite(ids: string[]): Promise<string | null> {
  const { error } = await supabase.rpc('site_obras_reordenar', { p_ids: ids })
  return error ? traduzirErro(error) : null
}

export type EstadoSite = {
  alterado_em: string | null
  publicacao_pedida_em: string | null
  publicacao_pedida_por: string | null
}

export async function lerEstadoSite(): Promise<EstadoSite | null> {
  const { data } = await supabase.from('site_estado').select('*').maybeSingle()
  return (data as EstadoSite | null) ?? null
}

/** Há mudança no que o site mostra que ainda não foi publicada? */
export function haAlteracaoNaoPublicada(e: EstadoSite | null): boolean {
  if (!e?.alterado_em) return false
  if (!e.publicacao_pedida_em) return true
  return new Date(e.alterado_em) > new Date(e.publicacao_pedida_em)
}

export type UsoFotosSite = { bytes: number; arquivos: number; soltas: string[]; soltas_bytes: number }

export async function usoFotosSite(): Promise<UsoFotosSite | null> {
  const { data, error } = await supabase.rpc('site_obras_fotos_uso')
  if (error) return null
  return data as UsoFotosSite
}

/** Reduz, apaga a localização e envia a foto. Devolve o item pronto para a obra. */
export async function enviarFotoSite(obraId: string, arquivo: File, alt: string): Promise<FotoSite> {
  const { blob, largura, altura } = await prepararFotoSite(arquivo)
  const caminho = `${obraId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET_SITE)
    .upload(caminho, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })
  if (error) throw new Error(`${arquivo.name}: ${error.message}`)
  return { src: caminho, alt, largura, altura }
}

/** Apaga arquivos do bucket (fotos soltas). */
export async function apagarArquivosSite(caminhos: string[]): Promise<string | null> {
  if (!caminhos.length) return null
  const { error } = await supabase.storage.from(BUCKET_SITE).remove(caminhos)
  return error ? error.message : null
}
