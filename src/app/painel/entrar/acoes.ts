'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createSupabaseServer } from '@/lib/supabaseServer'
import { garantirContaCliente } from '@/lib/painel/contaCliente'

// Entrada do cliente no painel (sem senha). 1) e-mail → código de 6 dígitos (e
// link) enviado pelo Supabase, só se o e-mail tiver acesso a alguma obra com o
// painel ligado; 2) código → sessão. A resposta da etapa 1 é sempre a mesma,
// para a tela não revelar quem é cliente da Tyron.

export type EstadoEntrada = {
  etapa: 'email' | 'codigo'
  email: string
  erro?: string
  aviso?: string
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

function destinoSeguro(v: FormDataEntryValue | null) {
  const s = typeof v === 'string' ? v : ''
  return s.startsWith('/painel') && !s.startsWith('//') ? s : '/painel'
}

async function origem() {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'tyronengenharia.com'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return `${proto}://${host}`
}

export async function pedirCodigo(_: EstadoEntrada, form: FormData): Promise<EstadoEntrada> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  if (!EMAIL.test(email) || email.length > 200) {
    return { etapa: 'email', email, erro: 'Confira o e-mail: parece que falta alguma parte.' }
  }

  const db = await createSupabaseServer()
  const { data: autorizado, error } = await db.rpc('painel_email_autorizado', { p_email: email })
  if (error) {
    console.error('[painel] painel_email_autorizado', error.code, error.message)
    return { etapa: 'email', email, erro: 'O painel está em manutenção. Tente de novo em alguns minutos.' }
  }

  if (autorizado) {
    const next = destinoSeguro(form.get('next'))
    const enviar = async () =>
      db.auth.signInWithOtp({
        email,
        options: {
          // O cadastro público do Supabase fica desligado; a conta é criada abaixo.
          shouldCreateUser: false,
          emailRedirectTo: `${await origem()}/painel/auth/confirmar?next=${encodeURIComponent(next)}`,
        },
      })
    let { error: erroEnvio } = await enviar()
    // Primeiro acesso: ainda não há conta. Cria (só para e-mail autorizado) e tenta de novo.
    if (erroEnvio && ['otp_disabled', 'signup_disabled', 'user_not_found'].includes(erroEnvio.code ?? '')) {
      const conta = await garantirContaCliente(email)
      if (conta.ok) ({ error: erroEnvio } = await enviar())
      else console.error('[painel] conta do cliente', conta.motivo)
    }
    if (erroEnvio) {
      console.error('[painel] signInWithOtp', erroEnvio.status, erroEnvio.code, erroEnvio.message)
      return {
        etapa: 'email',
        email,
        erro: 'Não conseguimos enviar o código agora. Aguarde um minuto e tente de novo.',
      }
    }
  }

  return { etapa: 'codigo', email }
}

export async function confirmarCodigo(_: EstadoEntrada, form: FormData): Promise<EstadoEntrada> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const codigo = String(form.get('codigo') ?? '').replace(/\D/g, '')
  if (codigo.length < 6) {
    return { etapa: 'codigo', email, erro: 'O código tem 6 dígitos.' }
  }

  const db = await createSupabaseServer()
  const { error } = await db.auth.verifyOtp({ email, token: codigo, type: 'email' })
  if (error) {
    return {
      etapa: 'codigo',
      email,
      erro: 'Código inválido ou vencido. Confira o último e-mail recebido ou peça um novo.',
    }
  }
  redirect(destinoSeguro(form.get('next')))
}

export async function sair() {
  const db = await createSupabaseServer()
  await db.auth.signOut()
  redirect('/painel/entrar?saiu=1')
}
