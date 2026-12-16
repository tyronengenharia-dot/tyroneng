// Sessão no navegador para as telas da Central, sem disputar a trava de login do Supabase.
//
// O supabase-js guarda a sessão atrás de uma trava do navegador ("lock:sb-…-auth-token"). Dentro da aba,
// quem chega enquanto ela está ocupada entra numa fila, e quem a segura só solta depois de esvaziar a fila.
// Quem espera de fora desiste em 5 s e "rouba" a trava; a operação que a segurava falha com
// "Lock broken by another request with the 'steal' option". getUser() vai ao servidor de login dentro da
// trava; várias chamadas seguidas (página, menu, renovação do login) passam dos 5 s em conexão lenta.
// Aqui: quem está logado vem da sessão já guardada (getSession, sem ida ao servidor). As permissões continuam
// no banco (RLS); o papel só decide o que a tela mostra. E falhas da trava são reconhecidas e repetidas.
import type { SupabaseClient } from '@supabase/supabase-js'

export interface SessaoCentral { userId: string | null; papel: string | null }

/** Usuário da sessão guardada e o papel dele em profiles. Sem sessão, nada. */
export async function lerSessaoCentral(cliente: SupabaseClient): Promise<SessaoCentral> {
  const { data } = await comNovaTentativa(() => cliente.auth.getSession())
  const userId = data.session?.user.id ?? null
  if (!userId) return { userId: null, papel: null }
  const perfil = await comNovaTentativa(() => cliente.from('profiles').select('role').eq('id', userId).maybeSingle())
  return { userId, papel: (perfil.data as { role?: string } | null)?.role ?? null }
}

/**
 * 2.088 · Quem está logado, no servidor, sem segurar a trava do cliente. getUser() sem argumento vai ao servidor
 * de login com a trava presa, e toda leitura do mesmo cliente pede o token por essa trava: num Promise.all, as
 * leituras só saem depois da volta do login. Aqui o token vem da sessão guardada no cookie (sem rede) e a
 * conferência no servidor de login usa getUser(token), que não pega a trava; as leituras seguem em paralelo.
 * Sem sessão ou com token recusado, null.
 */
export async function usuarioDoServidor(cliente: SupabaseClient): Promise<string | null> {
  const { data } = await cliente.auth.getSession()
  const token = data.session?.access_token
  if (!token) return null
  const { data: conferido } = await cliente.auth.getUser(token)
  return conferido.user?.id ?? null
}

/** Erro causado pela trava de login (roubo, espera esgotada ou pedido abortado por ela). */
export function ehErroDeTrava(erro: unknown): boolean {
  if (!erro) return false
  const e = erro as { name?: string; message?: string; hint?: string; details?: string }
  const texto = [e.name, e.message, e.hint, e.details, typeof erro === 'string' ? erro : ''].filter(Boolean).join(' ')
  return /Lock broken|steal|NavigatorLockAcquireTimeout|LockAcquireTimeout|lock:sb-|Request was aborted|AbortError/i.test(texto)
}

/** Repete a operação quando falha pela trava (exceção ou { error } do supabase-js); outros erros passam direto. */
export async function comNovaTentativa<T>(fn: () => PromiseLike<T>, tentativas = 3, esperaMs = 600): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      const r = await fn()
      const erro = (r as { error?: unknown } | null)?.error
      if (erro && ehErroDeTrava(erro) && i < tentativas) { await esperar(esperaMs * i); continue }
      return r
    } catch (e) {
      if (!ehErroDeTrava(e) || i >= tentativas) throw e
      await esperar(esperaMs * i)
    }
  }
}

const esperar = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Mensagem para quem vê a tela quando a leitura falhou de vez. */
export function mensagemFalhaLeitura(erro: unknown): string {
  if (ehErroDeTrava(erro)) return 'A conexão com o login ficou ocupada e a leitura não terminou. Tente de novo; se repetir, feche outras abas do sistema.'
  const e = erro as { message?: string } | null
  if (/JWT|401|not authenticated|sessão/i.test(e?.message ?? '')) return 'Sua sessão expirou. Entre de novo para ver as licitações.'
  return 'Não foi possível carregar as licitações. Verifique a conexão e tente de novo.'
}
