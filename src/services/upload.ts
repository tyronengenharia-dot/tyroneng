import { supabase } from '@/lib/supabaseClient'
import { linkArquivo } from '@/lib/arquivos'

export async function uploadArquivo(file: File, userId: string) {
  const fileExt = file.name.split('.').pop()
  const fileName = `${userId}/${Date.now()}.${fileExt}`

  const { error } = await supabase.storage
    .from('documentos')
    .upload(fileName, file)

  if (error) {
    console.error('Erro upload:', error)
    throw new Error(error.message)
  }

  // Bucket privado (1.5.03): o link passa pela rota que confere a sessão
  return linkArquivo('documentos', fileName)
}