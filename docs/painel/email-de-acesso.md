# Obra Aberta: e-mail de acesso do cliente

O cliente entra no painel sem senha. Ele digita o e-mail na tela `/painel/entrar` e recebe uma mensagem com:

- um **código de 6 dígitos**, para digitar na mesma tela (funciona mesmo que o e-mail seja aberto em outro aparelho);
- um **botão de acesso**, que entra direto.

Quem envia essa mensagem é o **Supabase Auth**. O convite inicial ("Você foi convidado para acompanhar a obra") sai do próprio sistema pelo **Resend** (aba Obra Aberta → Convidar).

Siga os passos abaixo uma vez, na ordem. Nada disso exige mudança de código.

---

## 0. Cadastro público continua desligado (de propósito)

Em **Authentication** → **Sign In / Providers**, "Allow new users to sign up" fica **desligado**. Assim ninguém cria conta sozinho. A conta do cliente é criada pelo próprio sistema no primeiro pedido de código, e só para e-mail cadastrado numa obra com o painel ligado. Para isso o servidor precisa da variável `SUPABASE_SERVICE_ROLE_KEY`, que já existe no Worker. Para testar no computador, ela também precisa estar no `.env.local`.

Sem SMTP próprio (passo 2), o Supabase só entrega e-mails para quem é membro da equipe do projeto no painel do Supabase. Qualquer outro endereço recebe erro, e a tela mostra "Não conseguimos enviar o código agora".

## 1. Verificar o domínio no Resend

Sem domínio verificado, o Resend só entrega para o dono da conta. Os clientes não receberiam nada.

1. Abra resend.com → **Domains** → **Add domain** → `tyronengenharia.com`.
2. O Resend mostra os registros DNS (MX e TXT do `send`, DKIM `resend._domainkey`).
3. Crie esses registros na **Cloudflare** (DNS do domínio), com o proxy **desligado** (nuvem cinza).
4. Volte ao Resend e clique em **Verify**. Pode levar alguns minutos.

> Os registros do Resend usam o subdomínio `send.` e o `resend._domainkey`. Eles **não** mexem no MX principal, então o e-mail da Zoho continua funcionando.

## 2. SMTP próprio no Supabase

O envio padrão do Supabase só entrega para membros da equipe do projeto e tem limite de poucas mensagens por hora. Para clientes, é obrigatório usar SMTP próprio.

Supabase → **Authentication** → **Emails** → **SMTP Settings** → **Enable custom SMTP**:

| Campo | Valor |
|---|---|
| Sender email | `obra@tyronengenharia.com` (ou outro endereço do domínio verificado) |
| Sender name | `Tyron Engenharia` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | uma **API key do Resend** (pode ser a mesma do `RESEND_API_KEY` ou uma nova só para isso) |

Salve. Em **Rate Limits**, confira o limite de e-mails por hora (o padrão com SMTP próprio é 30; suficiente).

## 3. Modelos de e-mail

Supabase → **Authentication** → **Emails** → **Templates**.

Edite **dois** modelos: **Magic Link** (cliente que já entrou antes) e **Confirm signup** (primeiro acesso). Use o mesmo texto nos dois.

**Assunto:**

```
Seu código de acesso: {{ .Token }}
```

**Corpo (HTML):**

```html
<div style="font-family:Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#0D0E10">
  <p style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#6B6E73;margin:0 0 24px">Tyron Engenharia · Obra Aberta</p>
  <h1 style="font-size:24px;font-weight:600;margin:0 0 12px">Seu acesso à obra</h1>
  <p style="font-size:15px;line-height:1.6;margin:0 0 24px">Digite este código na tela de entrada. Ele vale por 1 hora e só pode ser usado uma vez.</p>
  <p style="font-family:'Courier New',monospace;font-size:34px;letter-spacing:.3em;font-weight:700;margin:0 0 28px;padding:18px 0;text-align:center;background:#F4F2EE;border-radius:6px">{{ .Token }}</p>
  <p style="font-size:15px;line-height:1.6;margin:0 0 16px">Ou entre direto por este botão:</p>
  <p style="margin:0 0 32px">
    <a href="{{ .SiteURL }}/painel/auth/confirmar?token_hash={{ .TokenHash }}&type=email"
       style="display:inline-block;background:#FF5A1F;color:#ffffff;text-decoration:none;font-weight:600;padding:14px 22px;border-radius:4px">Abrir minha obra</a>
  </p>
  <p style="font-size:13px;line-height:1.6;color:#6B6E73;margin:0">Se você não pediu este acesso, ignore esta mensagem. Ninguém entra sem o código.</p>
</div>
```

Em **Authentication** → **Providers** → **Email**, deixe **Email OTP Length** em `6` e **Email OTP Expiration** em `3600` (1 hora, como diz o texto). A tela aceita códigos de 6 a 10 dígitos.

O botão aponta para `/painel/auth/confirmar` com `token_hash`. Isso funciona em qualquer aparelho, ao contrário do link padrão do Supabase, que exige abrir no mesmo navegador.

## 4. URLs de redirecionamento

Supabase → **Authentication** → **URL Configuration**:

- **Site URL**: o endereço principal do sistema (hoje `https://tyron.tyronengenharia.workers.dev`; depois da virada do domínio, `https://tyronengenharia.com`). O botão do e-mail usa esse valor.
- **Redirect URLs**: acrescente
  - `https://tyron.tyronengenharia.workers.dev/painel/auth/confirmar`
  - `https://tyronengenharia.com/painel/auth/confirmar` (já pode deixar cadastrada)
  - `http://localhost:3000/painel/auth/confirmar` (para testes locais)

## 5. Variável do convite no Worker (Cloudflare)

Cloudflare → Workers → `tyron` → **Settings** → **Variables and Secrets**:

| Nome | Tipo | Valor |
|---|---|---|
| `PAINEL_EMAIL_DE` | texto | `Tyron Engenharia <obra@tyronengenharia.com>` |

`RESEND_API_KEY` já existe (é a mesma do aviso de pedidos). Sem `PAINEL_EMAIL_DE`, o convite usa `LEAD_AVISO_DE`. Se nenhuma das duas existir, a aba mostra "Envio de e-mail não configurado".

## 6. Teste completo (uma vez)

1. Aplique `supabase/migrations/0048_obra_aberta_painel.sql` no SQL Editor (se ainda não aplicou).
2. No sistema: **Obras** → uma obra → aba **Obra Aberta**.
3. Em **Quem acompanha**, adicione um e-mail seu que **não** seja da equipe (por exemplo, um Gmail pessoal), papel "Titular", com "pode aprovar".
4. Ligue o painel no interruptor do topo.
5. Clique em **Convidar**. O e-mail de convite deve chegar.
6. Abra o link do convite numa janela anônima → digite o e-mail → **Receber código**.
7. Confira: o código chega, a entrada funciona pelo código **e** pelo botão, e a obra aparece com os dados certos.
8. Teste uma decisão: crie uma na aba, aprove pelo celular e veja o registro "quem e quando" voltar para a aba.

Se a tela disser "Não conseguimos enviar o código agora": nos logs do Worker (Cloudflare → Workers → `tyron` → Logs) procure `[painel]`. A linha mostra o motivo exato, como chave de serviço ausente, SMTP ou limite de envio.

Se o código não chegar: Supabase → **Authentication** → **Logs** mostra o erro do SMTP. As causas mais comuns são o domínio ainda não verificado e a senha (API key) errada.

## 7. Avisos automáticos ao cliente (item 5.02)

Depois da migration `0055_obra_avisos.sql`, o sistema avisa por e-mail quem acompanha a obra:

- **Decisão nova:** sai na hora seguinte.
- **Diário liberado, medição aprovada, pagamento registrado:** vão num resumo às 19h (no máximo um por dia).
- Recebe quem tem acesso ativo, já foi convidado ou já entrou, e não desligou os avisos. O cliente liga e desliga em **Conta**, no topo do painel.

Quem envia é o cron do Worker, de hora em hora (`0 * * * *` no `wrangler.jsonc`, rota `/api/painel/avisos`). Ele usa variáveis que já existem: `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` e `PAINEL_EMAIL_DE`.

Uma variável é nova e opcional: **`PAINEL_URL`** (texto), com a base dos links do e-mail. Enquanto o domínio não aponta para o Worker, use `https://tyron.tyronengenharia.workers.dev`. Sem ela, os links usam `https://tyronengenharia.com`.

Para testar sem esperar o cron: no sistema, abra a obra → aba **Obra Aberta** → **Avisos por e-mail** → **Enviar agora**. O botão envia na hora tudo o que está na fila daquela obra.

## 8. Notificações no celular (item 5.06)

Depois da migration `0060_obra_push.sql`, quem instalou o Obra Aberta pode receber notificação no celular. A pessoa liga em **Conta → Avisos → Ligar notificações**; no app instalado aparece também um convite discreto ("Saiba na hora").

- **O que chega:** decisão nova, registro no diário, medição aprovada e pagamento, das **8h às 21h** (Brasília). O que surgir à noite sai às 8h. Aviso com mais de 3 dias não é enviado.
- **O texto mostra só o assunto, sem valores**, porque a tela bloqueada pode ser vista por outras pessoas. Tocar na notificação abre a página certa (Decisões, Diário ou Financeiro).
- **iPhone:** funciona só com o app instalado na tela de início (iOS 16.4 ou mais novo). Pelo Safari comum, o painel explica como instalar. **Android:** pelo Chrome, instalado ou não.
- Sai pelo mesmo cron dos e-mails (`/api/painel/avisos`, de hora em hora). O botão **Enviar agora** da aba Obra Aberta também envia as notificações, respeitando o horário.

**Configurar (uma vez):** as notificações precisam de um par de chaves do servidor (VAPID).

1. Na raiz do projeto, gere as chaves:
   ```
   node scripts/gerar-chaves-push.mjs
   ```
   Saem duas linhas: `VAPID_PUBLIC_KEY=...` e `VAPID_PRIVATE_KEY=...`. Guarde as duas num lugar seguro (por exemplo, no gerenciador de senhas).
2. Grave no Worker como **segredos** (cada comando pede o valor; cole o que vem depois do `=`):
   ```
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   ```
3. Publique o Worker.

Para testar: entre no painel pelo celular (como cliente), abra **Conta**, toque em **Ligar notificações** e aceite. Chega na hora uma notificação de teste ("Tudo certo…"). Na aba **Obra Aberta** do sistema, a pessoa passa a mostrar "notificação em iPhone · app" (ou o aparelho dela).

**Não troque as chaves depois de em uso:** isso desliga as notificações de todos os aparelhos, e cada pessoa precisa ligar de novo. O `.env.local` do computador já tem um par próprio, só para testes locais.

Se não chegar: nos logs do Worker procure `[painel] push`. Um aparelho que o serviço diz não existir mais é apagado sozinho, e o mesmo vale para um aparelho que falha 5 vezes seguidas.

