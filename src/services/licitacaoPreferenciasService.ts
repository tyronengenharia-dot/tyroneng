import { supabase } from '@/lib/supabaseClient'

// Favoritos e filtros da Central por usuário (2.052). As permissões do banco
// restringem cada pessoa aos próprios registros; o usuário vem da sessão.

export async function listarFavoritos(): Promise<string[]> {
  const { data, error } = await supabase.from('licitacao_favoritos').select('chave')
  if (error) throw new Error('Não foi possível carregar seus favoritos.')
  return data.map(linha => linha.chave)
}

export async function favoritar(chave: string) {
  const { error } = await supabase.from('licitacao_favoritos')
    .upsert({ chave, origem: 'sistema' }, { onConflict: 'usuario_id,chave', ignoreDuplicates: true })
  if (error) throw new Error('Não foi possível salvar o favorito.')
}

export async function desfavoritar(chave: string) {
  const { error } = await supabase.from('licitacao_favoritos').delete().eq('chave', chave)
  if (error) throw new Error('Não foi possível remover o favorito.')
}

/** Importa favoritos que estavam só no navegador, após confirmação do usuário. */
export async function importarFavoritos(chaves: string[]) {
  if (!chaves.length) return
  const { error } = await supabase.from('licitacao_favoritos')
    .upsert(chaves.map(chave => ({ chave, origem: 'navegador' })), { onConflict: 'usuario_id,chave', ignoreDuplicates: true })
  if (error) throw new Error('Não foi possível importar os favoritos.')
}

export async function lerPreferencia(contexto: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await supabase.from('licitacao_preferencias').select('valor').eq('contexto', contexto).maybeSingle()
  if (error) throw new Error('Não foi possível carregar seus filtros.')
  return data?.valor ?? null
}

export async function salvarPreferencia(contexto: string, valor: Record<string, unknown>) {
  const { error } = await supabase.from('licitacao_preferencias')
    .upsert({ contexto, valor, atualizada: new Date().toISOString() }, { onConflict: 'usuario_id,contexto' })
  if (error) throw new Error('Não foi possível salvar seus filtros.')
}
