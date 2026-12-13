# Transferência do domínio tyronengenharia.com (Wix → Cloudflare)

Decisão do Rodrigo (12/12/2026): domínio e DNS na **Cloudflare** (preço de
custo). Em 13/12/2026 decidiu que **tudo fica na Cloudflare**:
o site, o painel e o sistema também vão rodar lá (Workers), ligados ao GitHub. A transferência já foi pedida no Wix,
que vai mandar o código de autorização (EPP) por e-mail.

Base: consulta pública (RDAP e DNS) e ajuda oficial do Wix e da Cloudflare
(links no fim). Quem executa é o Rodrigo: tudo exige login e pagamento.

## Situação em 12/12/2026

| Item | Valor |
|---|---|
| Registrador | Wix.com Ltd. (desde 22/01/2022) |
| **Vence em** | **22/01/2027** |
| DNS | Wix (`ns8/ns9.wixdns.net`); DNSSEC desligado (bom: não precisa mexer) |
| E-mail | Zoho (`contato@tyronengenharia.com`), registros dentro do DNS do Wix |
| Site | Wix, em `www` (o domínio sem www redireciona) |

## A regra da Cloudflare que muda a ordem

A Cloudflare **só aceita o código de transferência depois que o domínio já usa o
DNS dela** (status *Active*). Então, mesmo com o código do Wix na mão, a ordem é:
**1º DNS na Cloudflare → 2º trocar os servidores de nome no Wix → 3º transferir.**
O código pode esperar alguns dias; se expirar, peça outro no Wix.

## O e-mail não pode cair

Os registros do e-mail estão hoje no DNS do Wix e **não vão junto** sozinhos. O
arquivo [`tyronengenharia.com.zone`](tyronengenharia.com.zone) tem os 12
registros do DNS público de hoje: e-mail Zoho (3 MX, SPF, assinatura DKIM,
verificação), verificação do Google e, provisoriamente, os endereços do site do
Wix. **Antes de começar**, abra no Wix Domínios → tyronengenharia.com →
Registros DNS e veja se há algum registro que não está no arquivo; se houver, me
mande.

## Passo a passo

**1. Cuidados até o fim do processo**
- Não mude nome, empresa ou e-mail do titular do domínio no Wix (trava a
  transferência por 60 dias).
- No Wix, desligue o "Registro privado" do domínio, se estiver ligado.
- Guarde o e-mail do Wix com o código EPP; não repasse a ninguém.

**2. Cloudflare: criar a conta e adicionar o domínio**
- Crie a conta em cloudflare.com (gratuita) e confirme o e-mail.
- **Add a domain** → `tyronengenharia.com` → escolha importar registros de um
  arquivo (*zone file*) e envie `docs/migracao-wix/tyronengenharia.com.zone`.
  - Se houver a caixa "proxy imported records", **desmarque**.
  - Se a Cloudflare fizer a varredura automática em vez da importação, confira a
    lista contra o arquivo e crie à mão o que faltar.
- Plano: **Free**.

**3. Conferir os registros na Cloudflare (DNS → Records)**
- Devem existir os 12: 3 MX (`mx.zoho.com` 10, `mx2.zoho.com` 20,
  `mx3.zoho.com` 50), 3 TXT na raiz (SPF, Zoho, Google), 1 TXT em
  `zmail._domainkey`, 3 A na raiz (`185.230.63.x`) e o CNAME `www` →
  `cdn3.wixdns.net`.
- **Todos com a nuvem cinza ("DNS only")**, nunca laranja. Apague registros
  extras que a Cloudflare tenha criado por conta própria.

**4. Trocar os servidores de nome no Wix**
- A Cloudflare mostra 2 servidores (algo como `nome.ns.cloudflare.com`).
- No Wix, nas opções do domínio, troque `ns8.wixdns.net` e `ns9.wixdns.net`
  por esses dois.
- Espere a Cloudflare marcar o domínio como **Active** (minutos, até 24 h; ela
  manda e-mail).
- Teste no mesmo dia: mande um e-mail de fora para `contato@` e responda; abra o
  site. Se o site do Wix sair do ar, veja o passo 7 (dá para fazer já agora).

**5. Transferir (só com o domínio Active)**
- Cloudflare → **Domain Registration → Transfer Domains** → selecione
  `tyronengenharia.com` → cole o código EPP → confira os dados de contato →
  pague. Preço: o de custo, sem margem; a transferência soma 1 ano ao
  vencimento.
- Se o Wix mandar e-mail pedindo para aprovar a saída, aprove. Prazo: até 10 dias
  (normalmente o Wix libera em até 5 dias úteis).
- Durante a transferência, site e e-mail continuam funcionando, porque o DNS já
  está na Cloudflare.

**6. Conferir quando terminar**
- Na Cloudflare, o domínio aparece em Domain Registration com o novo vencimento
  (22/01/2028).
- Me avise: confiro pelo DNS público se o e-mail e o site continuam respondendo.

**7. Site antigo até o lançamento**
- Com o DNS fora do Wix (passo 4) ou ao fim da transferência, o Wix pode
  desconectar o site. Para manter o site antigo no ar, no Wix use "Conectar um
  domínio que você já tem" **por apontamento**. Os registros A e `www` já
  apontam para o Wix; se o Wix pedir valores diferentes, troque na Cloudflare
  pelos que ele mostrar.

**8. No lançamento (item 3.03, só com seu OK)**
- O site e o sistema passam a rodar na própria Cloudflare (Workers), ligados ao
  GitHub (item 3.06 do plano). Com o Worker publicado e conferido no endereço
  provisório `*.workers.dev`:
- Cloudflare → Workers → o Worker da Tyron → Settings → **Domains & Routes** →
  adicione `tyronengenharia.com` e `www.tyronengenharia.com` como *Custom
  Domain*. A própria Cloudflare cria os registros e o certificado.
- Antes, apague em DNS → Records os 3 A do Wix (`185.230.63.x`) e o CNAME
  `www` → `cdn3.wixdns.net` (a Cloudflare recusa o domínio do Worker se já
  houver registro com o mesmo nome).
- Não mexa nos registros MX e TXT: são o e-mail.
- `www` redireciona para `tyronengenharia.com` (o código do site já usa o
  endereço sem www).

**9. Só depois do site novo no ar e do e-mail conferido**
- Cancelar o plano do Wix.

## Riscos de prazo

- Vence em **22/01/2027**. Os passos 2 a 5 cabem em poucos dias; o ideal é
  iniciar a transferência (passo 5) até o fim de dezembro.
- O registro foi alterado em 09/11/2026. Se aquilo foi troca de titular, o Wix
  pode recusar a transferência até ~08/01/2027. Se o Wix recusar ou o prazo
  apertar: renove no Wix por 1 ano e transfira depois (a Cloudflare pede 45 dias
  após o vencimento original quando o domínio acabou de ser renovado). O DNS na
  Cloudflare (passos 2 a 4) vale mesmo assim.
- Nunca deixar o domínio vencer.

## Fontes

- Wix: https://support.wix.com/en/article/transferring-your-wix-domain-away-from-wix-2477749
- Cloudflare: https://developers.cloudflare.com/registrar/get-started/transfer-domain-to-cloudflare/
- Cloudflare (domínio próprio num Worker): https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
