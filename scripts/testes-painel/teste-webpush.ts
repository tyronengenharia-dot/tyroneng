// Teste do Web Push próprio (src/lib/painel/webpush.ts, item 5.06). Não envia nada.
// Rodar na raiz do projeto:
//   npx esbuild scripts/testes-painel/teste-webpush.ts --bundle --platform=node --format=esm --alias:@=./src --outfile=<pasta temporária>/teste-webpush.mjs
//   node <pasta temporária>/teste-webpush.mjs
// 1. Exemplo do apêndice A da RFC 8291: a mensagem cifrada tem de sair idêntica, byte a byte.
// 2. Ida e volta: o que sai é aberto por uma implementação independente (node:crypto),
//    como o navegador faria com a chave privada do aparelho.
// 3. VAPID: o JWT é conferido com a chave pública por node:crypto.
// 4. Envio com um fetch falso: cabeçalhos e leitura das respostas do serviço de push.
// 5. Texto da notificação e horário (8h às 21h em Brasília).
import { createECDH, createDecipheriv, createPublicKey, hkdfSync, verify, generateKeyPairSync, randomBytes } from 'node:crypto'
import { b64uParaBytes, bytesParaB64u, criptografar, enviarPush, tokenVapid } from '@/lib/painel/webpush'
import { horarioDeAvisar, montarPush, type PendenciaPush } from '@/lib/painel/push'

let falhas = 0
const ok = (c: boolean, m: string) => {
  console.log(`${c ? 'OK  ' : 'FALHA'} ${m}`)
  if (!c) falhas++
}

// 1. RFC 8291, apêndice A
const rfc = {
  mensagem: 'When I grow up, I want to be a watermelon',
  asPublica: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  asPrivada: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPublica: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  sal: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  resultado:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
}
const cifrado = await criptografar(new TextEncoder().encode(rfc.mensagem), { p256dh: rfc.uaPublica, auth: rfc.auth }, { publica: rfc.asPublica, privada: rfc.asPrivada, sal: rfc.sal })
ok(bytesParaB64u(cifrado) === rfc.resultado, 'RFC 8291 apêndice A: mensagem cifrada idêntica à da norma')

// 2. Ida e volta com chaves novas, aberta por node:crypto
function abrir(corpo: Uint8Array, uaPrivada: Buffer, uaPublica: Buffer, auth: Buffer): string {
  const sal = corpo.subarray(0, 16)
  const tamChave = corpo[20]
  const asPublica = Buffer.from(corpo.subarray(21, 21 + tamChave))
  const dados = corpo.subarray(21 + tamChave)
  const ecdh = createECDH('prime256v1')
  ecdh.setPrivateKey(uaPrivada)
  const segredo = ecdh.computeSecret(asPublica)
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublica, asPublica])
  const ikm = Buffer.from(hkdfSync('sha256', segredo, auth, info, 32))
  const cek = Buffer.from(hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: aes128gcm\0'), 16))
  const nonce = Buffer.from(hkdfSync('sha256', ikm, sal, Buffer.from('Content-Encoding: nonce\0'), 12))
  const d = createDecipheriv('aes-128-gcm', cek, nonce)
  d.setAuthTag(Buffer.from(dados.subarray(dados.length - 16)))
  const claro = Buffer.concat([d.update(dados.subarray(0, dados.length - 16)), d.final()])
  if (claro[claro.length - 1] !== 2) throw new Error('delimitador ausente')
  return claro.subarray(0, claro.length - 1).toString('utf8')
}
const ua = createECDH('prime256v1')
ua.generateKeys()
const uaAuth = randomBytes(16)
const texto = JSON.stringify({ t: 'Casa Joá', b: 'Decisão nova: cor da fachada — “urgente” ✓', u: '/painel/obra/x/decisoes' })
const corpo = await criptografar(new TextEncoder().encode(texto), { p256dh: bytesParaB64u(ua.getPublicKey()), auth: bytesParaB64u(uaAuth) })
let aberto = ''
try {
  aberto = abrir(corpo, ua.getPrivateKey(), ua.getPublicKey(), uaAuth)
} catch (e) {
  aberto = String(e)
}
ok(aberto === texto, 'ida e volta: node:crypto abre a mensagem com acentos e símbolos')
const corpo2 = await criptografar(new TextEncoder().encode(texto), { p256dh: bytesParaB64u(ua.getPublicKey()), auth: bytesParaB64u(uaAuth) })
ok(bytesParaB64u(corpo2.subarray(0, 16)) !== bytesParaB64u(corpo.subarray(0, 16)) && bytesParaB64u(corpo2.subarray(21, 86)) !== bytesParaB64u(corpo.subarray(21, 86)), 'cada envio usa sal e chave novos')
let recusou = false
try {
  await criptografar(new Uint8Array([1]), { p256dh: bytesParaB64u(ua.getPublicKey()), auth: 'curto' })
} catch {
  recusou = true
}
ok(recusou, 'segredo do aparelho com tamanho errado é recusado')

// 3. VAPID
const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const jwkPriv = privateKey.export({ format: 'jwk' })
const jwkPub = publicKey.export({ format: 'jwk' })
const publica = bytesParaB64u(new Uint8Array([4, ...b64uParaBytes(jwkPub.x!), ...b64uParaBytes(jwkPub.y!)]))
const vapid = { publica, privada: jwkPriv.d!, assunto: 'mailto:contato@tyronengenharia.com' }
const agora = Date.UTC(2026, 11, 15, 12)
const jwt = await tokenVapid('https://fcm.googleapis.com/fcm/send/abc', vapid, agora)
const [h, c, a] = jwt.split('.')
const claims = JSON.parse(Buffer.from(b64uParaBytes(c)).toString())
ok(JSON.parse(Buffer.from(b64uParaBytes(h)).toString()).alg === 'ES256', 'VAPID: cabeçalho ES256')
ok(claims.aud === 'https://fcm.googleapis.com' && claims.sub === vapid.assunto && claims.exp === agora / 1000 + 12 * 3600, 'VAPID: aud = origem do serviço, sub e validade de 12 h')
ok(verify('sha256', Buffer.from(`${h}.${c}`), { key: createPublicKey({ key: jwkPub, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(b64uParaBytes(a))), 'VAPID: assinatura confere com a chave pública')

// 4. Envio com fetch falso
const insc = { endpoint: 'https://web.push.apple.com/QAbc', p256dh: bytesParaB64u(ua.getPublicKey()), auth: bytesParaB64u(uaAuth) }
let pedido: { url: string; init: RequestInit } | null = null
const falso = (status: number) => (async (url: string, init: RequestInit) => {
  pedido = { url, init }
  return new Response(null, { status })
}) as unknown as typeof fetch
const r1 = await enviarPush(insc, { t: 'Teste' }, vapid, { urgente: true, topico: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' }, falso(201))
const hd = (pedido as unknown as { init: RequestInit }).init.headers as Record<string, string>
ok(r1.resultado === 'ok', 'envio: 201 é entregue')
ok(hd.Authorization.startsWith('vapid t=') && hd.Authorization.endsWith(`, k=${publica}`) && hd['Content-Encoding'] === 'aes128gcm' && hd.Urgency === 'high' && hd.TTL === '86400', 'envio: cabeçalhos VAPID, aes128gcm, urgência e TTL')
ok(hd.Topic === 'aaaaaaaabbbbccccddddeeeeeeeeeeee', 'envio: tópico só com caracteres válidos e até 32')
ok(abrir((pedido as unknown as { init: RequestInit }).init.body as Uint8Array, ua.getPrivateKey(), ua.getPublicKey(), uaAuth) === '{"t":"Teste"}', 'envio: o corpo enviado abre no aparelho')
ok((await enviarPush(insc, {}, vapid, {}, falso(410))).resultado === 'sumiu' && (await enviarPush(insc, {}, vapid, {}, falso(404))).resultado === 'sumiu', 'envio: 404 e 410 = aparelho não existe mais')
ok((await enviarPush(insc, {}, vapid, {}, falso(500))).resultado === 'falha' && (await enviarPush(insc, {}, vapid, {}, falso(429))).resultado === 'falha', 'envio: 500 e 429 = falha (tenta de novo depois)')
const quebra = (async () => {
  throw new Error('rede')
}) as unknown as typeof fetch
ok((await enviarPush(insc, {}, vapid, {}, quebra)).resultado === 'falha', 'envio: erro de rede = falha')
ok((await enviarPush({ ...insc, p256dh: 'AAAA' }, {}, vapid, {}, falso(201))).resultado === 'sumiu', 'envio: chave do aparelho inválida = apagar')

// 5. Texto e horário
const base: PendenciaPush = { obra_id: 'o1', obra_nome: 'Casa Joá', avisos: ['a1', 'a2'], decisoes: [], diarios: 0, fotos: 0, medicoes: 0, pagamentos: 0, aparelhos: [] }
ok(montarPush(base) === null, 'texto: sem conteúdo, sem notificação')
const p1 = montarPush({ ...base, decisoes: ['Cor da fachada'], diarios: 2, fotos: 1, pagamentos: 1 })!
ok(p1.dados.t === 'Casa Joá' && p1.dados.b === 'Decisão aguardando você: Cor da fachada\n2 registros novos no diário com 1 foto\nPagamento registrado', 'texto: decisão, diários com fotos e pagamento, um por linha')
ok(p1.dados.u === '/painel/obra/o1/decisoes' && p1.urgente && p1.dados.tag === 'obra-o1-a1', 'texto: com decisão abre Decisões e é urgente; etiqueta por lote')
const p2 = montarPush({ ...base, diarios: 1, fotos: 12 })!
ok(p2.dados.b === 'Novo registro no diário com 12 fotos' && p2.dados.u === '/painel/obra/o1/diario' && !p2.urgente, 'texto: só diário abre o Diário, sem urgência')
const p3 = montarPush({ ...base, medicoes: 2 })!
ok(p3.dados.b === '2 medições aprovadas' && p3.dados.u === '/painel/obra/o1/financeiro', 'texto: medições abrem o Financeiro')
ok(montarPush({ ...base, decisoes: ['a', 'b', 'c'] })!.dados.b === '3 decisões aguardando você', 'texto: várias decisões viram contagem')
ok(!/R\$|\d+,\d{2}/.test(p1.dados.b + p2.dados.b + p3.dados.b), 'texto: nenhum valor em reais')
const longo = montarPush({ ...base, decisoes: ['x'.repeat(200)] })!
ok(longo.dados.b.length < 110 && longo.dados.b.endsWith('…'), 'texto: título longo cortado')
const emBrasilia = (horaBrasilia: number) => horarioDeAvisar(new Date(Date.UTC(2026, 11, 15, (horaBrasilia + 3) % 24)))
ok(!emBrasilia(7) && emBrasilia(8) && emBrasilia(20) && !emBrasilia(21) && !emBrasilia(23) && !emBrasilia(2), 'horário: das 8h às 21h em Brasília')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
