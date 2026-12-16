# Publicar a Tyron na Cloudflare (Workers)

Decisão do Rodrigo (13/12/2026): **tudo na Cloudflare**: domínio, DNS, site,
painel, admin e as coletas da Central de Licitações. Item 3.06 do
`PLANO.obra-aberta.md`.

## O que já está pronto no código

- Adaptador OpenNext (`@opennextjs/cloudflare` 1.21.0) e Wrangler 4.173.1.
- Next.js atualizado de 16.2.1 para **16.4.6**: é a versão mínima que o OpenNext 1.21
  aceita (as anteriores têm correções de segurança pendentes).
- `wrangler.jsonc`: Worker `tyron`, otimização de imagens, as duas coletas agendadas
  e até 5 min de processamento por pedido.
- `worker.ts`: entrada do Worker. Repassa as visitas ao Next e roda as coletas nos
  mesmos horários dos crons antigos (7h e 8h de Brasília).
- `open-next.config.ts`: páginas estáticas servidas dos próprios arquivos, sem R2.
- Testado localmente (Ubuntu/WSL, 13/12/2026), com o build da Cloudflare:
  - login e bloqueio do admin (`proxy.ts`);
  - site ligado e desligado;
  - as 13 páginas do site;
  - redirecionamentos do Wix, inclusive os com acento;
  - sitemap, robots, imagens de compartilhamento e imagens otimizadas;
  - formulário de contato (validação no servidor);
  - as duas coletas agendadas: chegam às rotas e passam pelo `CRON_SECRET`.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run cf:build` | gera o Worker em `.open-next/` |
| `npm run cf:preview` | gera e roda localmente em `localhost:8787` |
| `npm run cf:deploy` | gera e publica (a publicação normal é pelo GitHub) |

O OpenNext não garante o build no Windows: rode estes comandos no Ubuntu (WSL) ou
deixe a Cloudflare fazer o build pelo GitHub.

## Passo a passo no painel da Cloudflare (Rodrigo)

**1. Plano Workers Paid (US$ 5/mês)**
- Workers & Pages → Plans → **Workers Paid**.
- Ele é obrigatório: o Worker tem 3,5 MB compactado, e o plano gratuito aceita
  3 MB, com só 10 ms de processamento por visita.

**2. Criar o Worker ligado ao GitHub**
- O Worker é criado no painel da conta, não dentro do domínio. O domínio só é
  ligado a ele no lançamento (passo 7).
- Workers & Pages → **Create** → **Import a repository** → GitHub →
  `tyronengenharia-dot/tyroneng`.
- Nome do Worker: **`tyron`**. Tem de ser exatamente esse, porque é o nome usado
  em `wrangler.jsonc`.
- Branch: a que tiver este código (hoje, a `obra-aberta/fase-1`; depois do merge, a `main`).
- Build command: `npx opennextjs-cloudflare build`.
- Deploy command: `npx opennextjs-cloudflare deploy`.

**3. Variáveis**

São duas listas no Worker:
- **Build variables:** Settings → Build → Variables and secrets.
- **Variáveis do Worker:** Settings → Variables and Secrets (no painel pode
  aparecer como "Runtime variables and secrets"). Não use a seção **Bindings**:
  as ligações de que o Worker precisa (ASSETS, IMAGES, WORKER_SELF_REFERENCE)
  já estão em `wrangler.jsonc` e são criadas no deploy.

Copie os valores do painel antigo ou do `.env.local`. Os marcados como segredo
entram como **Secret**; os outros, como **Text**. O `wrangler.jsonc` tem
`keep_vars: true`, para o deploy não apagar as variáveis de texto do painel.

| Nome | Build | Worker | Observação |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | sim | sim | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sim | sim | |
| `SITE_PUBLICO` | sim | sim | `0` até o lançamento; `1` no lançamento (3.03), nas duas listas |
| `SUPABASE_SERVICE_ROLE_KEY` | | **Secret** | Supabase → Project Settings → API Keys → aba "Legacy API keys" → `service_role`, do mesmo tipo da anon usada hoje. Só no servidor |
| `CRON_SECRET` | | **Secret** | pode ser um valor novo (texto longo aleatório) |
| `RESEND_API_KEY` | | **Secret** | aviso de novo pedido por e-mail |
| `LEAD_AVISO_EMAIL` | | sim | quem recebe o aviso |
| `LEAD_AVISO_DE` | | não criar por enquanto | sem ela, o remetente é `Site Tyron <onboarding@resend.dev>`. Só criar depois de verificar o domínio no Resend, com algo como `Site Tyron <site@tyronengenharia.com>` |
| `LEAD_IP_SAL` | | **Secret** | |
| `CALLMEBOT_TELEFONE`, `CALLMEBOT_APIKEY` | | **Secret** | só quando ativar o aviso por WhatsApp |
| `CLOUDFLARE_DEPLOY_HOOK_URL` | | **Secret** | endereço do gatilho do botão "Publicar no site" das obras do site (passo 9). Só no servidor |

Depois de mudar variáveis, faça um novo deploy: `SITE_PUBLICO` e as
`NEXT_PUBLIC_*` são lidas no build.

**4. Imagens**
- O `next/image` usa o Cloudflare Images.
- Se o painel pedir para ativar o **Images**, ative.
- Há uma cota gratuita de transformações por mês, suficiente para o site; confira
  o valor na página do Images.

**5. Supabase (login)**
- Em Authentication → URL Configuration, acrescente os endereços novos:
  - o provisório `https://tyron.<sua-conta>.workers.dev`;
  - no lançamento, `https://tyronengenharia.com`.

**6. Testar no endereço provisório (`*.workers.dev`)**
- Conferir:
  - login;
  - admin: obras, compras, financeiro;
  - os PDFs: proposta e cronograma;
  - `/admin/leads`;
  - a Central de Licitações.
- As coletas passam a rodar também na Cloudflare. Rodar duas vezes no mesmo dia
  não duplica dados: o executor abre uma execução por fonte e por dia, e a segunda
  chamada só retoma ou encerra.
- Ver os registros das coletas: Worker → **Logs**.

**7. Lançamento (3.03, só com o OK do Rodrigo)**
- Domínio no Worker (ver `docs/migracao-wix/transferencia-dominio.md`, passo 8).
- `SITE_PUBLICO=1` nas duas listas de variáveis e novo deploy.

**7b. Depois do lançamento (conferido em 15/12/2026)**
- O site está no ar em `tyronengenharia.com`, e o domínio já é da Cloudflare (vence em 22/01/2028).
- Conferência automática, sem login e sem gravar nada:
  `node scripts/conferir-producao.mjs` (ou passe outro endereço, como o `workers.dev`).
  O script confere:
  - páginas do sitemap e robots;
  - os 15 endereços antigos do Wix e os 404 decididos;
  - o `www` levando para a raiz, `http` → `https` e o HSTS;
  - `/admin` e `/painel` pedindo login, e as rotas fechadas;
  - o e-mail da Zoho no DNS.
- Ajustes no código (valem no próximo deploy):
  - `www` → raiz com redirecionamento permanente;
  - HSTS na raiz;
  - `X-Robots-Tag: noindex` no `*.workers.dev`, para o Google não indexar a cópia.
- **No painel da Cloudflare (Rodrigo):** SSL/TLS → **Edge Certificates** → ligar **Always Use HTTPS**. Hoje `http://tyronengenharia.com` abre sem levar para `https`.
- Rodar o script de novo depois do deploy e desse ajuste: deve dar 0 falha.

**8. Desligar a Vercel antiga (3.06)**

Conferido em 15/12/2026:
- Site, admin e painel no ar pela Cloudflare em `tyronengenharia.com`.
- As coletas da Central gravaram sem erro em 14/12 e 15/12: PNCP às 10h UTC, Compras.gov.br e TCE-RJ às 11h UTC.
- **Falta saber quem rodou as coletas:** a Vercel ainda tem as mesmas duas coletas no mesmo horário (`vercel.json`). Rodar duas vezes não duplica nada (uma execução por fonte e por dia), mas só depois de ver a Cloudflare rodando é seguro desligar a Vercel.

Na ordem:
1. **Cloudflare:** Workers & Pages → `tyron` → **Logs** (ou Observability). Filtrar por "Cron" ou "scheduled" em um dia depois das 11h UTC (8h de Brasília).
   - Deve haver `Coleta /api/monitoramento-pncp concluída` às 10h UTC e `Coleta /api/coletas-complementares concluída` às 11h UTC, além do `/api/painel/avisos` de hora em hora.
   - Se aparecer `CRON_SECRET ausente`, criar o segredo no Worker (passo 3) antes de seguir.
2. **Teste rápido logado em `tyronengenharia.com`:** abrir uma obra, gerar a proposta em PDF e o cronograma em PDF, e abrir `/admin/leads`.
3. **Vercel** (painel da conta da Tyron, não pelo Claude):
   - Project → Settings → **Git** → *Disconnect*. Isso para os deploys automáticos.
   - Settings → **Cron Jobs** → *Disable*. Ou apagar o projeto inteiro: Settings → *Delete Project*, o que também apaga as variáveis guardadas lá, inclusive a `SUPABASE_SERVICE_ROLE_KEY`.
   - Se houver domínio `tyronengenharia.com` listado em Settings → Domains, remover. O DNS já aponta para a Cloudflare.
4. **Supabase:** Authentication → URL Configuration → remover o endereço `*.vercel.app` de **Redirect URLs** e conferir que o **Site URL** é `https://tyronengenharia.com`.
5. **Cloudflare DNS:** conferir que não sobrou registro apontando para `vercel` (`cname.vercel-dns.com` ou `76.76.21.21`).
6. **No código (Claude, depois do OK dos passos 1 a 3):** apagar o `vercel.json` (os crons antigos) e a pasta `.vercel/`.

Opcional: trocar o `CRON_SECRET` por um valor novo só na Cloudflare, para que a cópia antiga deixe de valer.

**9. Botão "Publicar no site" das obras do site (6.01)**

O site é estático. Uma obra publicada em `/admin/site/obras` só aparece no site
depois de um build novo, que lê o banco (migration 0069). O botão pede esse build
à Cloudflare por um Deploy Hook. Sem ele, o botão fica cinza com uma orientação,
e o site só atualiza as obras a cada envio de código ao GitHub.

1. Workers & Pages → `tyron` → **Settings → Builds → Deploy Hooks**:
   - **Nome:** `publicar-pelo-admin`. É só um nome para reconhecer.
   - **Branch:** a mesma da produção em Settings → Builds. Hoje é a `obra-aberta/fase-1`; depois do merge, a `main`.
   - **Create** e copiar o endereço gerado: `https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/...`.
2. Worker `tyron` → **Settings → Variables and Secrets** (a lista do Worker, não a de Build) → **Add**:
   - Tipo **Secret**, nome `CLOUDFLARE_DEPLOY_HOOK_URL`, valor: o endereço copiado → **Deploy**.
3. Conferir:
   - Em `/admin/site/obras`, o botão "Publicar no site" fica ativo.
   - Depois de publicar, o build aparece na lista de builds do Worker com o nome do gatilho.
   - O site atualiza em uns 5 minutos.

Cuidados:
- Quem tem o endereço dispara builds sem senha. Não colar em código, chat ou e-mail.
  Se vazar, apagar o gatilho (o endereço para na hora), criar outro e trocar o segredo.
- Ao trocar a branch de produção (merge na `main`), criar um gatilho para a `main` e trocar o segredo.
- A Cloudflare aceita até 10 builds por minuto por Worker. O botão espera 1 minuto entre dois pedidos.
- Código que lê uma migration nova do site só vai ao GitHub depois de aplicar a migration.
  Sem ela o build falha, e o site no ar continua como estava.
