// Web Push sem biblioteca externa (item 5.06). Só Web Crypto, que existe no
// Worker da Cloudflare e no Node: a biblioteca "web-push" usa partes do Node que
// o Worker não tem. Duas normas:
//   * RFC 8291 — criptografia da mensagem (aes128gcm, RFC 8188);
//   * RFC 8292 — VAPID: o servidor se identifica com um JWT ES256.
// Conferido com o exemplo do apêndice A da RFC 8291 (scripts/testes-painel/teste-webpush.ts).

export type InscricaoPush = { endpoint: string; p256dh: string; auth: string }
export type ChavesVapid = { publica: string; privada: string; assunto: string }
export type ResultadoPush = 'ok' | 'sumiu' | 'falha'

const te = new TextEncoder()

export function b64uParaBytes(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function bytesParaB64u(b: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i])
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function juntar(...partes: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of partes) {
    out.set(p, i)
    i += p.length
  }
  return out
}

async function hkdf(sal: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, tamanho: number) {
  const chave = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, chave, tamanho * 8))
}

/** Chave P-256 (pública em 65 bytes, privada em 32) no formato JWK do Web Crypto. */
function jwkP256(publica: Uint8Array, privada?: Uint8Array): JsonWebKey {
  if (publica.length !== 65 || publica[0] !== 4) throw new Error('Chave pública P-256 inválida')
  return {
    kty: 'EC',
    crv: 'P-256',
    x: bytesParaB64u(publica.slice(1, 33)),
    y: bytesParaB64u(publica.slice(33, 65)),
    ...(privada ? { d: bytesParaB64u(privada) } : {}),
    ext: true,
  }
}

/**
 * Criptografa a mensagem para um aparelho (RFC 8291). `fixo` existe só para
 * conferir com o exemplo da norma; em uso normal o par de chaves e o sal são novos a cada envio.
 */
export async function criptografar(
  mensagem: Uint8Array,
  inscricao: Pick<InscricaoPush, 'p256dh' | 'auth'>,
  fixo?: { publica: string; privada: string; sal: string },
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublica = b64uParaBytes(inscricao.p256dh)
  const segredo = b64uParaBytes(inscricao.auth)
  if (segredo.length !== 16) throw new Error('Segredo do aparelho inválido')

  let asPrivada: CryptoKey
  let asPublica: Uint8Array<ArrayBuffer>
  if (fixo) {
    asPublica = b64uParaBytes(fixo.publica)
    asPrivada = await crypto.subtle.importKey('jwk', jwkP256(asPublica, b64uParaBytes(fixo.privada)), { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
  } else {
    const par = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
    asPrivada = par.privateKey
    asPublica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  }

  const uaChave = await crypto.subtle.importKey('raw', uaPublica, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaChave }, asPrivada, 256))

  const ikm = await hkdf(segredo, ecdh, juntar(te.encode('WebPush: info\0'), uaPublica, asPublica), 32)
  const sal = fixo ? b64uParaBytes(fixo.sal) : crypto.getRandomValues(new Uint8Array(16))
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12)

  const chaveAes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, chaveAes, juntar(mensagem, new Uint8Array([2]))))

  // Cabeçalho: sal (16) | tamanho do registro (4) | tamanho da chave (1) | chave pública do servidor (65)
  const cabecalho = new Uint8Array(21)
  cabecalho.set(sal, 0)
  new DataView(cabecalho.buffer).setUint32(16, 4096)
  cabecalho[20] = asPublica.length
  return juntar(cabecalho, asPublica, cifrado)
}

/** JWT ES256 do VAPID (RFC 8292) para a origem do serviço de push. */
export async function tokenVapid(endpoint: string, vapid: ChavesVapid, agora = Date.now()): Promise<string> {
  const publica = b64uParaBytes(vapid.publica)
  const chave = await crypto.subtle.importKey('jwk', jwkP256(publica, b64uParaBytes(vapid.privada)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const json = (o: object) => bytesParaB64u(te.encode(JSON.stringify(o)))
  const corpo = `${json({ typ: 'JWT', alg: 'ES256' })}.${json({ aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: vapid.assunto })}`
  const assinatura = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, te.encode(corpo)))
  return `${corpo}.${bytesParaB64u(assinatura)}`
}

export function vapidDoAmbiente(assunto: string): ChavesVapid | null {
  const publica = process.env.VAPID_PUBLIC_KEY?.trim()
  const privada = process.env.VAPID_PRIVATE_KEY?.trim()
  if (!publica || !privada) return null
  return { publica, privada, assunto }
}

/**
 * Envia um push. Devolve 'sumiu' quando o serviço diz que a inscrição não existe
 * mais (404/410: apagar), 'falha' para o resto. `topico` substitui uma mensagem
 * ainda não entregue com o mesmo tópico (até 32 caracteres; traços saem).
 */
export async function enviarPush(
  inscricao: InscricaoPush,
  dados: object,
  vapid: ChavesVapid,
  opcoes: { ttl?: number; urgente?: boolean; topico?: string } = {},
  enviar: typeof fetch = fetch,
): Promise<{ resultado: ResultadoPush; status: number }> {
  let corpo: Uint8Array<ArrayBuffer>
  try {
    corpo = await criptografar(te.encode(JSON.stringify(dados)), inscricao)
  } catch {
    return { resultado: 'sumiu', status: 0 } // chaves do aparelho inválidas: não há como entregar
  }
  const headers: Record<string, string> = {
    Authorization: `vapid t=${await tokenVapid(inscricao.endpoint, vapid)}, k=${vapid.publica}`,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(opcoes.ttl ?? 24 * 3600),
    Urgency: opcoes.urgente ? 'high' : 'normal',
  }
  // Sem traços: o id da obra (uuid) vira 32 caracteres e cabe inteiro no limite do tópico
  if (opcoes.topico) headers.Topic = opcoes.topico.replace(/[^A-Za-z0-9_]/g, '').slice(0, 32)
  try {
    const r = await enviar(inscricao.endpoint, { method: 'POST', headers, body: corpo })
    if (r.ok) return { resultado: 'ok', status: r.status }
    return { resultado: r.status === 404 || r.status === 410 ? 'sumiu' : 'falha', status: r.status }
  } catch {
    return { resultado: 'falha', status: 0 }
  }
}
