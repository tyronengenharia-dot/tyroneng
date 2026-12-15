import { supabase } from '@/lib/supabaseClient'
import { Membro, Documento } from '@/types'
import {
  BUCKET_DOCUMENTOS,
  LIMITE_DOCUMENTO,
  TIPOS_DOCUMENTO,
  caminhoDoDocumento,
  caminhoDoLink,
  extensao,
  linkDoDocumento,
  tamanhoLegivel,
} from '@/lib/obraDocumentos'

// ── Equipe ───────────────────────────────────────────────────────────────────

export async function getMembrosByObra(obra_id: string): Promise<Membro[]> {
  const { data, error } = await supabase
    .from('membros')
    .select('*')
    .eq('obra_id', obra_id)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('getMembrosByObra error:', error)
    return []
  }
  return data ?? []
}

export async function createMembro(
  payload: Omit<Membro, 'id' | 'created_at'>
): Promise<Membro | null> {
  const { data, error } = await supabase
    .from('membros')
    .insert(payload)
    .select()
    .single()

  if (error) {
    console.error('createMembro error:', error)
    return null
  }
  return data
}

export async function updateMembro(
  id: string,
  payload: Partial<Omit<Membro, 'id' | 'created_at'>>
): Promise<Membro | null> {
  const { data, error } = await supabase
    .from('membros')
    .update(payload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('updateMembro error:', error)
    return null
  }
  return data
}

export async function deleteMembro(id: string): Promise<boolean> {
  const { error } = await supabase.from('membros').delete().eq('id', id)
  if (error) return false
  return true
}

// ── Documentos ───────────────────────────────────────────────────────────────
// Documentos de cada obra ficam em `documentos_obras`. A tabela `documentos` é a
// dos documentos gerais da empresa (sem obra_id) e não serve aqui.

export async function getDocumentosByObra(obra_id: string): Promise<Documento[]> {
  const { data, error } = await supabase
    .from('documentos_obras')
    .select('*')
    .eq('obra_id', obra_id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('getDocumentosByObra error:', error)
    return []
  }
  return data ?? []
}

export async function createDocumento(
  payload: Omit<Documento, 'id' | 'created_at'>
): Promise<Documento | null> {
  const { data, error } = await supabase
    .from('documentos_obras')
    .insert(payload)
    .select()
    .single()

  if (error) {
    console.error('createDocumento error:', error)
    return null
  }
  return data
}

/**
 * Envia o arquivo de um documento novo para o bucket privado obra-documentos (0062).
 * Cria o registro primeiro (o caminho leva o id), envia, e grava o link. Se algo
 * falhar no meio, desfaz o que já foi feito.
 */
export async function enviarDocumentoComArquivo(
  payload: Omit<Documento, 'id' | 'created_at' | 'url' | 'tamanho_kb'>,
  arquivo: File,
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const ext = extensao(arquivo.name)
  const tipo = TIPOS_DOCUMENTO[ext]
  if (!tipo) return { ok: false, erro: 'Tipo de arquivo não aceito. Use PDF, imagem, Word ou Excel.' }
  if (arquivo.size > LIMITE_DOCUMENTO) return { ok: false, erro: `Arquivo maior que ${tamanhoLegivel(LIMITE_DOCUMENTO)}.` }

  const { data: doc, error: e1 } = await supabase.from('documentos_obras').insert(payload).select('id').single()
  if (e1 || !doc) {
    console.error('enviarDocumentoComArquivo insert:', e1)
    return { ok: false, erro: 'Não foi possível registrar o documento.' }
  }

  const caminho = caminhoDoDocumento(payload.obra_id, doc.id, arquivo.name)
  const { error: e2 } = await supabase.storage.from(BUCKET_DOCUMENTOS).upload(caminho, arquivo, { contentType: tipo, upsert: false })
  if (e2) {
    console.error('enviarDocumentoComArquivo upload:', e2)
    await supabase.from('documentos_obras').delete().eq('id', doc.id)
    const semBucket = /bucket not found/i.test(e2.message)
    return {
      ok: false,
      erro: semBucket
        ? 'Envio de arquivo ainda não ligado: falta aplicar a migration 0062 no Supabase.'
        : /size|exceed|large/i.test(e2.message)
          ? `Arquivo maior que ${tamanhoLegivel(LIMITE_DOCUMENTO)}.`
          : 'O envio falhou. Confira a conexão e tente de novo.',
    }
  }

  const { error: e3 } = await supabase
    .from('documentos_obras')
    .update({ url: linkDoDocumento(caminho), tamanho_kb: Math.max(1, Math.ceil(arquivo.size / 1024)) })
    .eq('id', doc.id)
  if (e3) {
    console.error('enviarDocumentoComArquivo update:', e3)
    await supabase.storage.from(BUCKET_DOCUMENTOS).remove([caminho])
    await supabase.from('documentos_obras').delete().eq('id', doc.id)
    return { ok: false, erro: 'Não foi possível salvar o documento.' }
  }
  return { ok: true }
}

/** Apaga o documento e, se for arquivo enviado pelo sistema, o arquivo também.
 *  Se a remoção do arquivo falhar, ele aparece como "solto" para a limpeza. */
export async function deleteDocumento(id: string, url?: string | null): Promise<boolean> {
  const { error } = await supabase.from('documentos_obras').delete().eq('id', id)
  if (error) return false
  const caminho = caminhoDoLink(url)
  if (caminho) {
    const { error: e } = await supabase.storage.from(BUCKET_DOCUMENTOS).remove([caminho])
    if (e) console.error('deleteDocumento: arquivo ficou solto', e)
  }
  return true
}

export type UsoDocumentos = { bytes: number; arquivos: number; total_projeto: number; soltos: string[]; soltos_bytes: number }

/** Espaço dos arquivos da obra (0062). 'sem-migracao' enquanto a 0062 não foi aplicada. */
export async function usoDocumentos(obra_id: string): Promise<UsoDocumentos | 'sem-migracao' | null> {
  const { data, error } = await supabase.rpc('obra_documentos_uso', { p_obra_id: obra_id })
  if (error) return error.code === 'PGRST202' || error.code === '42883' ? 'sem-migracao' : null
  return data as UsoDocumentos
}

export async function limparDocumentosSoltos(caminhos: string[]): Promise<boolean> {
  if (!caminhos.length) return true
  const { error } = await supabase.storage.from(BUCKET_DOCUMENTOS).remove(caminhos)
  return !error
}
