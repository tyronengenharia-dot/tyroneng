import { useSyncExternalStore } from 'react'

// Preferências de tela guardadas no navegador (localStorage): menu novo ou antigo,
// menu recolhido. São do aparelho de quem usa, não dado da empresa: nada disso vai
// para o banco. Mudou numa aba, as outras abas e os outros componentes acompanham.

const EVENTO = 'tyron:preferencia'

export function lerPreferencia(chave: string): string | null {
  try {
    return window.localStorage.getItem(chave)
  } catch {
    return null // navegador que bloqueia o localStorage: fica o padrão
  }
}

/** Grava (ou apaga, com null) e avisa quem está usando a preferência nesta aba. */
export function gravarPreferencia(chave: string, valor: string | null): void {
  try {
    if (valor === null) window.localStorage.removeItem(chave)
    else window.localStorage.setItem(chave, valor)
  } catch {
    return // sem localStorage a escolha não fica guardada; a tela segue no padrão
  }
  window.dispatchEvent(new Event(EVENTO))
}

function assinar(avisar: () => void): () => void {
  window.addEventListener('storage', avisar) // outra aba
  window.addEventListener(EVENTO, avisar) // esta aba
  return () => {
    window.removeEventListener('storage', avisar)
    window.removeEventListener(EVENTO, avisar)
  }
}

/** Valor guardado, ou null. No servidor e durante a hidratação vale null (o padrão). */
export function usePreferencia(chave: string): string | null {
  return useSyncExternalStore(assinar, () => lerPreferencia(chave), () => null)
}
