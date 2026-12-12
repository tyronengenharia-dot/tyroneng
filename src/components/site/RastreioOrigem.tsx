'use client'

import { useEffect } from 'react'

const CHAVE = 'tyron_origem'
const PARAMS_UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid']

export type Origem = {
  pagina?: string
  referrer?: string
  utm?: Record<string, string>
}

// Guarda, uma vez por visita, de onde a pessoa chegou (página de entrada,
// site de origem e UTMs), para o formulário de orçamento enviar junto (brief 6.7).
// Fica só no navegador da pessoa (sessionStorage) até ela enviar o formulário.
export function RastreioOrigem() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(CHAVE)) return
      const url = new URL(location.href)
      const utm: Record<string, string> = {}
      for (const p of PARAMS_UTM) {
        const v = url.searchParams.get(p)
        if (v) utm[p] = v.slice(0, 120)
      }
      const referrer =
        document.referrer && new URL(document.referrer).host !== location.host ? document.referrer : undefined
      const origem: Origem = { pagina: url.pathname, referrer, utm }
      sessionStorage.setItem(CHAVE, JSON.stringify(origem))
    } catch {
      // navegação privada sem storage: segue sem origem
    }
  }, [])
  return null
}

export function lerOrigem(): string {
  try {
    return sessionStorage.getItem(CHAVE) ?? '{}'
  } catch {
    return '{}'
  }
}
