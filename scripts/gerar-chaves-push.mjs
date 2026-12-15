// Gera o par de chaves VAPID das notificações no celular (Obra Aberta, item 5.06).
// Uso, na raiz do projeto:
//   node scripts/gerar-chaves-push.mjs            → mostra as duas linhas para copiar
//   node scripts/gerar-chaves-push.mjs --env      → acrescenta ao .env.local (se ainda não houver)
// No Worker da Cloudflare, gravar como segredos (o comando pede o valor):
//   npx wrangler secret put VAPID_PUBLIC_KEY
//   npx wrangler secret put VAPID_PRIVATE_KEY
// Gere uma vez e guarde. Trocar as chaves desliga as notificações de todos os
// aparelhos (cada pessoa precisa ligar de novo em Conta).
import { generateKeyPairSync } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const pub = publicKey.export({ format: 'jwk' })
const priv = privateKey.export({ format: 'jwk' })
const b64u = b => Buffer.from(b).toString('base64url')
const publica = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, 'base64url'), Buffer.from(pub.y, 'base64url')]))
const linhas = `VAPID_PUBLIC_KEY=${publica}\nVAPID_PRIVATE_KEY=${priv.d}\n`

if (process.argv.includes('--env')) {
  const atual = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : ''
  if (/^VAPID_PRIVATE_KEY=/m.test(atual)) {
    console.log('O .env.local já tem chaves VAPID. Nada mudou.')
  } else {
    appendFileSync('.env.local', `${atual && !atual.endsWith('\n') ? '\n' : ''}# Notificações no celular (Obra Aberta 5.06)\n${linhas}`)
    console.log('Chaves VAPID acrescentadas ao .env.local.')
  }
} else {
  process.stdout.write(linhas)
}
