import type { NextRequest } from 'next/server'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { cabecalhosArquivo, enderecoArquivoPncp, nomeDoCabecalho, nomeSeguro } from '@/lib/licitacaoDocumentos'
import { BUCKET_LICITACOES } from '@/lib/licitacaoGuarda'
import { buscarPncp } from '@/lib/pncp'

export const preferredRegion = 'gru1'

const aviso = (status: number, texto: string) =>
  new Response(texto, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

// 2.059 · Repassa um documento oficial do PNCP para ver no navegador (?chave=&seq=) ou baixar (&baixar=1);
// 1.041 · ?guardado=<id> abre a cópia guardada pela Central.
// O endereço é montado só com o identificador do PNCP gravado para a oportunidade: a rota não busca
// nenhum outro endereço. O PNCP manda tudo como download (octet-stream); aqui o tipo vem da extensão.
export async function GET(request: NextRequest) {
  const db = await createSupabaseServer()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return aviso(401, 'Entre no sistema para abrir o documento.')
  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!perfil || !['admin', 'gestor'].includes(perfil.role)) return aviso(403, 'Acesso restrito a administradores e gestores.')

  const params = request.nextUrl.searchParams
  // Cópia guardada pela Central (1.041): link assinado de 2 minutos para o arquivo do bucket privado.
  const guardado = Number(params.get('guardado'))
  if (params.has('guardado')) {
    if (!Number.isInteger(guardado) || guardado < 1) return aviso(400, 'Documento inválido.')
    const { data: copia } = await db.from('licitacao_documentos_guardados').select('caminho,nome_arquivo').eq('id', guardado).maybeSingle()
    if (!copia) return aviso(404, 'Esta cópia não existe mais: foi apagada na limpeza do armazenamento.')
    const baixar = params.get('baixar') === '1'
    const assinado = await db.storage.from(BUCKET_LICITACOES).createSignedUrl(copia.caminho, 120,
      baixar ? { download: copia.nome_arquivo } : undefined)
    if (assinado.error || !assinado.data) return aviso(404, 'O arquivo guardado não foi encontrado no armazenamento.')
    return new Response(null, { status: 302, headers: { Location: assinado.data.signedUrl, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
  }
  const chave = (params.get('chave') ?? '').slice(0, 300)
  const seq = Number(params.get('seq'))
  if (!chave || !Number.isInteger(seq) || seq < 1 || seq > 99999) return aviso(400, 'Documento inválido.')
  const { data: registro, error } = await db.from('licitacao_fonte_atual').select('identificador')
    .eq('chave', chave).eq('fonte', 'PNCP').maybeSingle()
  if (error) return aviso(502, 'Não foi possível consultar a oportunidade.')
  const url = registro && enderecoArquivoPncp(registro.identificador, seq)
  if (!url) return aviso(404, 'Esta oportunidade não tem documentos no PNCP.')

  let resposta: Response
  try { resposta = await buscarPncp(url, request.signal) } catch { return aviso(502, 'O PNCP não respondeu. Tente de novo em instantes.') }
  if (!resposta.ok || !resposta.body) {
    await resposta.body?.cancel()
    return [404, 410, 422].includes(resposta.status)
      ? aviso(410, 'O PNCP não oferece mais este arquivo: ele foi substituído ou retirado pelo órgão.')
      : aviso(502, `O PNCP retornou HTTP ${resposta.status}. Tente de novo em instantes.`)
  }
  const nome = nomeSeguro(nomeDoCabecalho(resposta.headers.get('content-disposition')) ?? '', seq)
  return new Response(resposta.body, { headers: cabecalhosArquivo(nome, params.get('baixar') === '1', resposta.headers.get('content-length')) })
}
