// Notificações no celular, lado do aparelho (item 5.06). Só roda no navegador.
// O service worker fica em /painel/sw.js (escopo /painel/); o servidor guarda a
// inscrição por /api/painel/push.

export type SituacaoPush = 'sem-suporte' | 'instalar-ios' | 'negado' | 'desligado' | 'ligado'

const ROTA = '/api/painel/push'

function bytes(b64u: string): Uint8Array<ArrayBuffer> {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}

const instalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
const ehIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Nome curto do aparelho, só para a equipe saber "iPhone", "Android · Chrome"… */
function nomeDoAparelho(): string {
  const ua = navigator.userAgent
  const so = ehIos() ? (/iPad/.test(ua) ? 'iPad' : 'iPhone') : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Computador'
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ''
  return [so, ehIos() && instalado() ? 'app' : nav].filter(Boolean).join(' · ')
}

async function chamar(corpo: object): Promise<{ ok?: boolean; ativo?: boolean; erro?: string }> {
  const r = await fetch(ROTA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }).catch(() => null)
  const j = (await r?.json().catch(() => null)) as { ok?: boolean; ativo?: boolean; erro?: string } | null
  if (!r || !j) return { erro: 'Sem conexão. Tente de novo.' }
  if (!r.ok) return { erro: j.erro ?? 'Não foi possível agora.' }
  return j
}

const registro = () => navigator.serviceWorker.register('/painel/sw.js', { scope: '/painel/', updateViaCache: 'none' })

export function suporte(): 'ok' | 'instalar-ios' | 'sem-suporte' {
  if (typeof window === 'undefined') return 'sem-suporte'
  const tem = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  // No iPhone, o push só existe no app instalado na tela de início (iOS 16.4+)
  if (ehIos() && !instalado()) return 'instalar-ios'
  return tem ? 'ok' : 'sem-suporte'
}

export async function situacao(): Promise<SituacaoPush> {
  const s = suporte()
  if (s !== 'ok') return s
  if (Notification.permission === 'denied') return 'negado'
  const reg = await registro()
  const sub = await reg.pushManager.getSubscription()
  if (!sub || Notification.permission !== 'granted') return 'desligado'
  const r = await chamar({ acao: 'situacao', endpoint: sub.endpoint })
  return r.ativo ? 'ligado' : 'desligado'
}

/** Pede a permissão, inscreve o aparelho e avisa o servidor. Devolve a situação ou um erro em texto. */
export async function ligar(chavePublica: string): Promise<{ situacao: SituacaoPush; erro?: string }> {
  const permissao = await Notification.requestPermission()
  if (permissao === 'denied') return { situacao: 'negado' }
  if (permissao !== 'granted') return { situacao: 'desligado' }

  const reg = await registro()
  await navigator.serviceWorker.ready
  const chave = bytes(chavePublica)
  let sub = await reg.pushManager.getSubscription()
  // Inscrição antiga feita com outra chave do servidor: refaz
  if (sub && sub.options.applicationServerKey) {
    const atual = new Uint8Array(sub.options.applicationServerKey)
    if (atual.length !== chave.length || atual.some((b, i) => b !== chave[i])) {
      await sub.unsubscribe()
      sub = null
    }
  }
  try {
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave })
  } catch {
    return { situacao: 'desligado', erro: 'O aparelho não deixou ligar as notificações agora. Tente de novo.' }
  }
  const r = await chamar({ acao: 'inscrever', inscricao: sub.toJSON(), aparelho: nomeDoAparelho() })
  if (r.erro) {
    await sub.unsubscribe().catch(() => {})
    return { situacao: 'desligado', erro: r.erro }
  }
  return { situacao: 'ligado' }
}

export async function desligar(): Promise<{ erro?: string }> {
  const reg = await registro()
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return {}
  const r = await chamar({ acao: 'cancelar', endpoint: sub.endpoint })
  if (r.erro) return r
  await sub.unsubscribe().catch(() => {})
  return {}
}

export async function testar(): Promise<{ erro?: string }> {
  const reg = await registro()
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return { erro: 'Este aparelho não está com as notificações ligadas.' }
  const r = await chamar({ acao: 'teste', endpoint: sub.endpoint })
  return r.erro ? { erro: r.erro } : {}
}
