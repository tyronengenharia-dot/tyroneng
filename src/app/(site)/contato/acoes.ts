'use server'

import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { INVESTIMENTOS, PRAZOS_INICIO, TEM_PROJETO, TIPOS_OBRA_FORMULARIO } from '@/content/orcamento'
import { avisarLeadPorEmail, avisarLeadPorWhatsApp } from '@/lib/avisoLead'

export type EstadoOrcamento = {
  erros?: Partial<Record<string, string>>
  erroGeral?: string
  valores?: Record<string, string>
}

const texto = (fd: FormData, campo: string) => String(fd.get(campo) ?? '').trim()
const valido = (lista: readonly { valor: string }[], v: string) => lista.some(o => o.valor === v)

// Menos de 3 s entre abrir a página e enviar = robô
const TEMPO_MINIMO_MS = 3000

export async function enviarOrcamento(_anterior: EstadoOrcamento, fd: FormData): Promise<EstadoOrcamento> {
  // Antispam: campo isca (invisível para pessoas) e tempo mínimo de preenchimento.
  // Robô recebe a mesma página de obrigado, sem nada gravado.
  const abertoEm = Number(texto(fd, 'aberto_em'))
  if (texto(fd, 'site_empresa') !== '' || !abertoEm || Date.now() - abertoEm < TEMPO_MINIMO_MS) {
    redirect('/contato/obrigado')
  }

  const v = {
    nome: texto(fd, 'nome'),
    whatsapp: texto(fd, 'whatsapp'),
    email: texto(fd, 'email'),
    tipo_obra: texto(fd, 'tipo_obra'),
    local: texto(fd, 'local'),
    metragem: texto(fd, 'metragem'),
    prazo_inicio: texto(fd, 'prazo_inicio'),
    investimento: texto(fd, 'investimento'),
    tem_projeto: texto(fd, 'tem_projeto'),
    mensagem: texto(fd, 'mensagem'),
    // devolvidos à tela em caso de erro, porque o React limpa o formulário após o envio
    aberto_em: texto(fd, 'aberto_em'),
    origem: texto(fd, 'origem'),
    consentimento: fd.get('consentimento') === 'on' ? 'on' : '',
  }
  const consentimento = v.consentimento === 'on'
  const digitos = v.whatsapp.replace(/\D/g, '')

  const erros: Record<string, string> = {}
  if (v.nome.length < 2) erros.nome = 'Informe seu nome.'
  if (digitos.length < 10 || digitos.length > 13) erros.whatsapp = 'Informe o WhatsApp com DDD, por exemplo (21) 98765-4321.'
  if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) erros.email = 'Confira o e-mail.'
  if (!valido(TIPOS_OBRA_FORMULARIO, v.tipo_obra)) erros.tipo_obra = 'Escolha o tipo de obra.'
  if (v.local.length < 2) erros.local = 'Informe o bairro ou a cidade.'
  if (!valido(PRAZOS_INICIO, v.prazo_inicio)) erros.prazo_inicio = 'Escolha quando quer começar.'
  if (!valido(INVESTIMENTOS, v.investimento)) erros.investimento = 'Escolha uma faixa de investimento.'
  if (v.tem_projeto && !valido(TEM_PROJETO, v.tem_projeto)) erros.tem_projeto = 'Escolha uma opção.'
  if (v.mensagem.length > 2000) erros.mensagem = 'Use até 2.000 caracteres.'
  if (!consentimento) erros.consentimento = 'É preciso concordar para enviarmos o retorno.'

  if (Object.keys(erros).length > 0) return { erros, valores: v }

  let origem: { pagina?: string; referrer?: string; utm?: Record<string, string> } = {}
  try {
    origem = JSON.parse(v.origem || '{}')
  } catch {
    origem = {}
  }

  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || ''
  const ipHash = ip ? createHash('sha256').update(`${ip}|${process.env.LEAD_IP_SAL ?? 'tyron'}`).digest('hex').slice(0, 32) : null

  // Cliente anônimo, sem sessão: a única coisa que ele pode fazer é chamar a função.
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: id, error } = await db.rpc('registrar_lead', {
    p_nome: v.nome,
    p_whatsapp: digitos,
    p_email: v.email || null,
    p_tipo_obra: v.tipo_obra,
    p_local: v.local,
    p_metragem: v.metragem || null,
    p_prazo_inicio: v.prazo_inicio,
    p_investimento: v.investimento,
    p_tem_projeto: v.tem_projeto || null,
    p_mensagem: v.mensagem || null,
    p_consentimento: consentimento,
    p_origem_pagina: origem.pagina?.slice(0, 300) ?? null,
    p_referrer: origem.referrer?.slice(0, 500) ?? null,
    p_utm: origem.utm && Object.keys(origem.utm).length > 0 ? origem.utm : null,
    p_ip_hash: ipHash,
  })

  if (error) {
    console.error('[lead] falha ao gravar', error.code, error.message)
    return {
      valores: v,
      erroGeral:
        error.code === 'P0429'
          ? 'Recebemos vários pedidos seus em pouco tempo. Se preferir, fale direto pelo WhatsApp.'
          : 'Não conseguimos enviar agora. Tente de novo em instantes ou fale pelo WhatsApp.',
    }
  }

  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'tyronengenharia.com'
  const protocolo = h.get('x-forwarded-proto') ?? 'https'
  const urlAdmin = `${protocolo}://${host}/admin/leads`
  after(() =>
    avisarLeadPorEmail(
      {
        id: String(id),
        nome: v.nome,
        whatsapp: digitos,
        email: v.email || null,
        tipo_obra: v.tipo_obra,
        local: v.local,
        metragem: v.metragem || null,
        prazo_inicio: v.prazo_inicio,
        investimento: v.investimento,
        tem_projeto: v.tem_projeto || null,
        mensagem: v.mensagem || null,
        origem: [origem.pagina, origem.referrer, origem.utm && JSON.stringify(origem.utm)].filter(Boolean).join(' · ') || null,
      },
      urlAdmin,
    ).catch(e => console.error('[lead] aviso por e-mail falhou', e)),
  )
  after(() =>
    avisarLeadPorWhatsApp({ tipo_obra: v.tipo_obra, local: v.local }, urlAdmin).catch(e =>
      console.error('[lead] aviso por WhatsApp falhou', e),
    ),
  )

  redirect('/contato/obrigado')
}
