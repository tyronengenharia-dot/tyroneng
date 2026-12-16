# Plano de trabalho — Obra Aberta (site público + painel do cliente + rebrand)

Fonte: brief “Obra Aberta” v1 (09/12/2026), entregue pelo Rodrigo na sessão de 11/12/2026. Este plano é separado do `PLANO.central-licitacoes.md`; não misturar os dois.

## Ponto de retomada — 15/12/2026 (site no ar no domínio; Fase 5 pronta no código)

**Fase 4 pronta** (0048 e 0051 aplicadas; Rodrigo entrou como cliente). **4.08 ligada** (15/12, OK do Rodrigo): "Área do cliente" no menu e no rodapé do site; vale no ar com o próximo deploy. **5.01 fotos do diário:** 0054 aplicada; falta testar um envio real pelo celular. **5.02 avisos por e-mail:** código pronto. **5.03 entrega:** código pronto. **5.04 pessoas pelo titular:** código pronto. **5.06 notificações no celular:** código pronto. **1.5.03 arquivos privados:** código pronto e conferido com um PDF real do acervo (equipe abre; sem sessão, 404); a `0061_arquivos_privados.sql` só pode ser aplicada **depois de publicar** o Worker com a rota `/api/arquivo`. **5.05 documentos enviados:** código pronto; `0062_obra_documentos.sql` depois da 0056 e do deploy. **Falta o Rodrigo:** (1) aplicar `0055_obra_avisos.sql`, `0056_obra_entrega.sql`, `0057_obra_pessoas.sql` e `0060_obra_push.sql` no SQL Editor, nessa ordem (0058 e 0059 são da Central de Licitações); (2) e-mail próprio no Resend e no Supabase (guia `docs/painel/email-de-acesso.md`, passos 1 a 7), incluindo `PAINEL_URL` no Worker enquanto o domínio não aponta para ele; (3) gerar as chaves das notificações e gravar no Worker (`node scripts/gerar-chaves-push.mjs`, depois `npx wrangler secret put VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`; guia, seção 8) e publicar o Worker (o cron novo `0 * * * *` só vale depois do deploy); (4) testar os avisos ("Enviar agora" na aba Obra Aberta) e a entrega (aba Entrega da obra: "Usar modelo Tyron", revisar prazos, publicar, marcar vistoria e entrega, e confirmar o recebimento entrando como cliente) e o convite pelo titular (entrar como titular, abrir **Conta**, convidar um e-mail de teste e removê-lo) e as notificações (no celular, como cliente: **Conta → Ligar notificações**; chega uma de teste). O build voltou a passar em 15/12. Depois do deploy: aplicar a 0061 e abrir um comprovante em Financeiro, Pagamentos ou Empréstimos (deve abrir normalmente; o mesmo link, sem login, dá 404); aplicar a 0062, enviar um PDF na aba Docs & Contratos, liberar na aba Obra Aberta e abrir como cliente em Documentos. **Fase 5 concluída no código.** **Fase 3 (15/12):** domínio já na Cloudflare (vence 22/01/2028) e site público no ar em `tyronengenharia.com` (Worker). Conferência: `node scripts/conferir-producao.mjs`. Hoje dá 2 falhas: o `www` serve o site duplicado (corrigido no código, vale no próximo deploy) e `http` não leva a `https` (Rodrigo: Cloudflare → SSL/TLS → Edge Certificates → Always Use HTTPS). **Fase 7 (15/12):** página `/construcao-para-investidores` pronta (7.01) e estudo da captação em `docs/investimento/caminho-captacao.md` (7.02). **7.03 (15/12):** módulo **Empreendimentos** no admin (só admin): estudo de viabilidade com lucro, margem, TIR, VPL, caixa preso no pico e mês em que o caixa volta, gráfico mês a mês, cenários "e se der errado", aprovação congelada e ligação com uma obra (orçamento, cronograma e o que já foi pago). Falta o Rodrigo aplicar `0065_empreendimentos.sql` (pode ser já: não depende de deploy nem das outras). **Produção (2ª conferência, 15/12):** 0 falhas; deploy novo no ar (com `/construcao-para-investidores`), então a 0061 e a 0062 já podem ser aplicadas. **3.04/3.05:** guia pronto em `docs/google/search-console-e-perfil.md`; falta o Rodrigo executar e decidir o horário. **5.07 briefing do cliente (15/12):** 0066 aplicada; v2 com perguntas de construtora. **5.08 cadastro de obra leve:** falta o Rodrigo aplicar `0067_obra_cadastro_flexivel.sql` (sem ela, a obra nova ainda exige valor, data e "Em andamento"). **5.09 chamados do cliente (16/12):** código pronto; falta aplicar `0071_obra_chamados.sql` e testar entrando como cliente. **6.01 obras do site (16/12):** tela `/admin/site/obras` pronta e testada com dados reais; 0069 aplicada; a Magari agora vem do banco. Falta o Rodrigo criar o Deploy Hook e o segredo `CLOUDFLARE_DEPLOY_HOOK_URL` (passo 9 do guia da Cloudflare) e enviar ao GitHub um commit que passe no build (o envio de 16/12 às 00:26 falhou na Cloudflare por causa do exemplo temporário dos chamados; ver 5.09). **Próximo:** testes reais do Rodrigo (inclusive cadastrar o primeiro estudo de verdade); executar 3.04/3.05; desligar a Vercel antiga quando as coletas estiverem conferidas; 7.04 só depois do advogado e da plataforma.

## Ponto de retomada anterior — 11/12/2026

**Fases 1 e 1.5 (exceto 1.5.02b/1.5.03) prontas; 0027/0028 aplicadas.** O Rodrigo vai commitar e juntar a branch na `main` por conta própria. Até isso, produção (`main` em `f7b7e20`) segue com `/propostas` e `/acervotecnico` quebrados (código antigo × banco fechado).
**Fase 2 em andamento:** layout, home, `/contato`, `/privacidade`, `/admin/leads` e parceiros prontos, atrás da chave `SITE_PUBLICO`. Formulário testado ponta a ponta (grava + e-mail). **Falta o Rodrigo:** aplicar `0030_leads_guarda.sql`; ativar o CallMeBot e pôr `CALLMEBOT_TELEFONE`/`CALLMEBOT_APIKEY`; conferir na Vercel as mesmas variáveis do `.env.local` (formato `NOME=valor`, sem `;`). `0030` aplicada. **Direção visual revisada (2.04c)** a pedido do Rodrigo ("site antigo é mais sofisticado"): home, header, rodapé, contato no novo estilo; aguarda OK dele e 3 fotos de obra (`src/content/fotos.ts`). **2ª revisão (2.04d)**: home "editorial" que se revela ao rolar. Versões anteriores fora do git: `scratchpad/versao-A` e `versao-B`. 2.05 `/como-funciona` e 2.06 `/obras` + case pronto. 2.07 a 2.10 prontas: **Fase 2 concluída no código.** Para ligar o site faltam só os dados do Rodrigo (**0 pendências: o site pode ser ligado com o OK do Rodrigo** — próximos passos: domínio no Cloudflare (3.02) e lançamento (3.03); fotos do Magari provisórias até chegarem as do fotógrafo) e o OK dele. **Fase 3:** 3.01 (mapa de redirecionamentos do Wix) pronta e decidida. **Domínio em transferência do Wix para a Cloudflare** (pedido feito no Wix em 12/12; vence 22/01/2027; site segue na Vercel; ver 3.02). Próximo ID: 3.02 (domínio e DNS), só depois do merge e das pendências. **Decidido (12/12):** a Tyron não vende projeto de arquitetura; trabalha com escritórios parceiros (ver diário).

## Decisões tomadas

| Data | Decisão |
| --- | --- |
| 11/12/2026 | Plano da Fase 0 aprovado. Site público, painel e admin num único projeto Next.js, servido em tyronengenharia.com. |
| 11/12/2026 | Admin muda para `/admin` (decisão pendente nº 8 do brief). Caminhos antigos redirecionam com 307 (temporário), porque `/` e `/obras` serão do site público. |
| 11/12/2026 | `middleware.ts` (convenção depreciada no Next 16) vira `src/proxy.ts`. Com a pasta `src/`, o Next 16 só detecta o arquivo dentro de `src/` (na raiz o build local o ignorava e o `/admin` abria sem login). |
| 11/12/2026 | Fontes da marca ficam em variáveis no `<html>`, mas só valem dentro da classe `.marca`; o admin mantém Inter e o mono atual até a Fase 6. |
| 11/12/2026 | Texto do status "ok" usa `#0E4D2C`: o `#0E7A4F` do brief dá 4,42:1 sobre `#D3F0DF` e reprova AA. Cinza sobre concreto (4,41:1) também fica proibido. |
| 11/12/2026 | Styleguide em `/admin/styleguide`: no App Router, pastas com `_` são privadas e não viram rota, então `/_styleguide` não funciona. Fica protegido pelo login de admin. |
| 11/12/2026 | Papéis novos reaproveitam a coluna existente `profiles.role` (não criar `papel`). |
| 11/12/2026 | **Modelo de contrato: preço fechado item a item, pago por medição** (como obra pública). Um modelo só: não criar `obras.modelo_contrato` por ora. Financeiro do cliente = Contratado (planilha de venda) · Medido/Pago (boletins de medição) · Aditivos. Nunca mostrar custo planejado, custo real, BDI, margem ou preço de fornecedor. Textos do site sem a variante “por administração”. |
| 11/12/2026 | **Área de atendimento:** bairros de classe média para cima do Rio de Janeiro e Niterói; outras cidades analisadas caso a caso. No site: “Rio de Janeiro e Niterói”, sem lista de bairros e sem páginas por bairro. |
| 11/12/2026 | **Endereço único** em site, JSON-LD, Google e Instagram: Avenida Ator José Wilker, 600 — Barra Olímpica — CEP 22775-024, Rio de Janeiro/RJ (atendimento com sala de reunião no condomínio). Sem bloco/apartamento. |
| 11/12/2026 | **Destaque: laranja `#FF5A1F`** (cobre comparado no styleguide e descartado). |
| 11/12/2026 | **Valores dos cases:** prazo previsto × realizado e aditivos em % do contratado. Nada de R$ sem autorização escrita do cliente. |
| 11/12/2026 | Site atrás da chave `SITE_PUBLICO=1` (env). Desligado: só equipe logada vê, com faixa “Prévia” e `noindex`; o resto do mundo tem o comportamento antigo (`/` → `/admin`, páginas do site → 404). Ligado: o build roda `scripts/check-placeholders.mjs` e **falha** se restar algum `PENDENTE(...)`/`<Pendente>`. |
| 11/12/2026 | Dados institucionais numa fonte só: `src/content/empresa.ts`. CREA tirado de Configurações do sistema (`empresa_config.rt_crea` = RJ-2019103029). |
| 11/12/2026 | Dados do Rodrigo: CNPJ 40.738.112/0001-69; 23 obras entregues; primeiro retorno em até 1 hora (útil); painel disponível a partir de dezembro de 2026; arquiteta Ticiana Andrade (UNIFACS; dados da página about-3 do Wix, reescritos no tom do brief), CAU ainda sem número; faixas de investimento do brief aprovadas. |
| 11/12/2026 | Pedidos do site gravam por uma função `registrar_lead` (security definer, valida e limita frequência), chamada com a chave pública. Assim não entra chave de serviço do Supabase no projeto, e anon continua sem ler nada. Aviso por e-mail via Resend (API HTTP, sem dependência nova). |
| 11/12/2026 | Favicon: logo inteiro (sem recorte nem redesenho) sobre o papel, em `src/app/favicon.ico` (16/32/48), `icon.png` (512) e `apple-icon.png` (180). Substituiu o triângulo padrão da Vercel, inclusive no admin. |
| 11/12/2026 | **Arquiteta fora do site por enquanto** (Rodrigo). Textos ajustados para não prometer arquiteta/CAU/RRT em toda obra: selo “ART em toda obra”; risco 03 só com engenheiro; RRT só “quando há projeto de arquitetura”. Dados guardados para o futuro: Ticiana Andrade, arquiteta e urbanista (UNIFACS), interiores residenciais/comerciais/corporativos; CAU não informado. |
| 11/12/2026 | Ano de início: 2021. Retrato profissional novo do Rodrigo (`public/site/rodrigo-ramos-retrato.jpg`, 880×1100). Seção “Quem assina” com um responsável e números (23 obras · desde 2021 · ART em toda obra). |
| 11/12/2026 | **Guarda dos pedidos: 12 meses** para os que não viram obra (status ≠ ganho), apagados pela própria `registrar_lead` a cada pedido novo (0030) — sem agendador. Linhas de lead são pequenas; o objetivo é não acumular dado pessoal sem uso. |
| 11/12/2026 | **Aviso por WhatsApp via CallMeBot com dados mínimos:** só tipo de obra, bairro e link do sistema (o serviço não é oficial e recebe o texto na URL). E-mail (Resend) leva o pedido completo. |
| 11/12/2026 | **Parceiros comerciais na home** (pedido do Rodrigo): seção “Com quem a Tyron trabalha.”, lista em `src/content/parceiros.ts` (parceiros, fornecedores, marcas; logo opcional). |
| 11/12/2026 | Logo do site: PNGs transparentes (preto e branco) recortados de `public/logofundobranco.jpg`, sem redesenho, em `public/brand/`. Trocar pelos vetores oficiais quando chegarem. |
| 11/12/2026 | Nome do painel: **Obra Aberta**. Logo do guindaste mantido sem alteração. |
| 11/12/2026 | 2ª revisão ("minimalista, diferencial, que dê curiosidade e prenda"): abertura só com o título; cabeçalho mínimo (logo · Pedir orçamento · Menu) que some ao rolar para baixo; menu em tela cheia; manifesto que acende palavra por palavra; o painel contado em 4 capítulos com o painel parado e a parte da vez em destaque; riscos "riscados" por uma linha laranja; método numa linha de cota que se desenha; itálico fino em palavras de destaque; grão de filme nos fundos escuros. Tudo respeita "reduzir movimento" e funciona sem JS. |
| 11/12/2026 | As fotos da capa (living) e do detalhe (porta + travertino) são **referências**, não obra da Tyron. Ficam só na prévia, marcadas com `REFERENCIA(` em `src/content/fotos.ts`; o build com `SITE_PUBLICO=1` falha enquanto houver uma. Antes de ligar: fotos reais de obra entregue nesse mesmo clima. |
| 11/12/2026 | Direção visual "mais sofisticada" (amigos preferiram o site antigo): o site mantém a estrutura útil (painel, método, números, formulário) e adota a linguagem do antigo: foto escura em tela cheia no topo, títulos finos (Archivo 300), rótulos em caixa alta espaçada, mais respiro, laranja só em detalhes (traços, ícones, sublinhado do menu), botões grafite/papel de cantos retos, entrada suave das seções (respeita "reduzir movimento"). Foto profissional de obra passa a ser requisito para ligar o site. |

## Decisões pendentes (perguntar antes da parte afetada)

1. Lista de parceiros/fornecedores/marcas (nome, categoria, logo, site).

## Achados da Fase 0 (11/12/2026)

- Next 16.2.1 App Router (`src/app`), React 19.2 + React Compiler, Tailwind v4.2 (com resíduos de config v3), `@supabase/ssr` 0.10, login por e-mail e senha, papéis em `profiles.role` (`admin`/`gestor`/`funcionario`).
- Admin inteiro em client components consultando o Supabase direto do navegador com a anon key.
- **Bloqueador de segurança:** RLS desligada ou permissiva (`using (true)` para `anon`). Sem login, a anon key lê `obras`, `etapas`, `diarios_obra`, `documentos`, `profiles` e `planilha_itens` (custos). Buckets `comprovantes`, `documentos`, `acervo` públicos; `comprovantes` aceita escrita por `anon`. Resolver na Fase 1.5.
- Conector Supabase desta máquina aponta para outra conta: policies reais precisam ser lidas via SQL Editor pelo Rodrigo ou com o conector certo.
- Fotos do diário são URLs coladas manualmente (não há upload).
- `Cronograma_Obra_Magari_Cucina.xlsx` está apagado localmente e não commitado; pode ser a fonte do prazo previsto × real do case.

## Fases

### Fase 1 — Fundação

- [x] **1.01** Admin em `/admin` (`git mv` do grupo `(app)`), APIs continuam em `/api` (crons do `vercel.json` intactos).
- [x] **1.02** Links internos, Sidebar, login e mapa de papéis apontando para `/admin`.
- [x] **1.03** `proxy.ts`: rotas públicas abertas; `/admin` exige login e papel; redirects 307 dos caminhos antigos; papel sem acesso não entra em laço de redirect.
- [x] **1.04** Tokens de cor (`@theme`), Archivo + IBM Plex Mono via `next/font`, sem alterar a aparência do admin.
- [x] **1.05** Componentes base em `src/components/brand/`: `Container`, `Section`, `LinhaDeCota`, `Button`, `StatusChip`, `PainelPreview`.
- [x] **1.06** `/admin/styleguide` (noindex, só admin) com tokens e componentes.
- [x] **1.07** Aceite: build e lint ok; admin igual ao anterior, rota por rota; contraste AA dos pares usados.

### Fase 1.5 — Fechar o banco

- [x] **1.5.01** Levantar RLS e policies reais de todas as tabelas, views e buckets.
- [x] **1.5.02** (aplicada em 11/12/2026) `is_staff()` + policies “staff faz tudo” no lugar de `anon_all`; views com `security_invoker`. Arquivos `0027_fechar_banco_rls.sql` e `0028_storage_so_equipe_grava.sql`, com `.down.sql`.
- [x] **1.5.02a** Código de servidor que usava o cliente do navegador (acessa como anon): `/admin/propostas`, `/admin/propostas/[id]`, `/admin/acervotecnico` e `/api/propostas*` passam a usar a sessão (`createSupabaseServer` / `exigirEquipe`).
- [x] **1.5.02b** *Feito: a 0048 (4.02) põe `tyron_exigir_equipe()` nas 6 RPCs de planilha/medição; `transferir_entre_contas` não é security definer, então vale o RLS de `bancos_movimentacoes` (só equipe desde a 0027). Caixa marcada em 15/12.* Antes da Fase 4: as RPCs `security definer` (aprovar_custo_planejado, criar_aditivo, fechar_aditivo, fechar_venda, reabrir_custo_planejado, criar_boletim_medicao, transferir_entre_contas) precisam checar `is_staff()`, senão um cliente logado poderia chamá-las.
- [x] **1.5.03** Buckets sensíveis privados + URL assinada. *Código pronto; aplicar a `0061_arquivos_privados.sql` só depois de publicar o código.*
- [x] **1.5.04** Script de reversão pronto; teste módulo a módulo; teste de que a anon key sem login não lê nada.

- [x] **1.5.05** `/api/propostas` e `/api/propostas/[id]` exigem admin logado (401 sem login).

### Achados fora do escopo (não corrigidos)

- O código consulta tabelas que não existem no banco: `membros` (aba Equipe da obra), `veiculos`, `maquinarios`, `equipamentos`, `licitacao` (singular, no dashboard). Essas telas devem estar vazias ou com erro hoje.
- `materiais`, `medicao_boletins` e `medicao_itens` estavam com RLS ligada e sem policy: nem a equipe acessava pelo app (estoque e boletins de medição). A 0027 libera para a equipe.
- `src/app/api/propostas/route.ts` tem CREA padrão `CREA/RJ 2019103029` — confirmar com o Rodrigo se é o número a usar no site (placeholder `[Nº]` do brief).

- Dashboard (`/admin`) mostra 0 obras ativas: a consulta pede `nome, progresso, cidade`, mas a tabela usa `name` e não tem as outras duas. Já acontecia antes da Fase 1.
- Com a janela estreita, o layout do admin rola na horizontal (sidebar fixa + conteúdo). Já acontecia antes.

### Fase 2 — Site público (atrás de `SITE_PUBLICO`)

- [x] **2.01** Chave do site no proxy + `/obras/<uuid>` → admin + checagem de pendências no `build`.
- [x] **2.02** Layout: header (dropdown Serviços, menu mobile com `aria-expanded`), footer grafite, barra mobile WhatsApp/Orçamento, faixa de prévia, JSON-LD `GeneralContractor`, fundo papel no body.
- [x] **2.03** Home completa (Apêndice A, adaptada ao contrato por medição).
- [x] **2.04** `/contato` + `/contato/obrigado` + `/privacidade` + `/admin/leads` + 0029 (aplicada) + 0030 (guarda, **falta aplicar**) + aviso por e-mail (testado) e WhatsApp/CallMeBot (código pronto, **falta ativar**).
- [x] **2.04b** Seção de parceiros na home (aguarda a lista).
- [x] **2.04c** Revisão visual (home, header transparente sobre a foto, rodapé, botões, `LinhaDeCota`, formulário). Vagas de foto em `src/content/fotos.ts` (hero, projeto e obra, painel) com pendência visível.
- [x] **2.04d** 2ª revisão da home (`ObraAberta`, `TextoQueAcende`, `Contador`, menu em tela cheia, `PainelPreview` com `foco`). Archivo itálico carregado.
- [x] **2.05** `/como-funciona`: método (4 etapas com "o que você recebe"), `#painel` demo interativa (`DemoPainel`, abas WAI-ARIA, rótulo "Obra de demonstração · dados fictícios", bloco "Aguardando sua decisão" novo no `PainelPreview`), contrato e pagamentos (Contratado · Pago · Aditivos), FAQ em `<details>` + JSON-LD `FAQPage`.
- [x] **2.06** `/obras` (portfólio com filtro Residencial · Comercial · Arquitetura) + `/obras/[slug]` (template do brief 6.5: capa, ficha técnica, desafio, solução, galeria antes/durante/depois, números, depoimento opcional, CTA). `/obras` incluída em `ROTAS_SITE`; `/obras/<uuid>` e `/obras/nova` seguem para o admin.
- [x] **2.07** `/arquitetura`, `/reformas`, `/construcao`, `/comercial`: modelo único `PaginaServico` + conteúdo em `src/content/servicos.ts`.
- [x] **2.08** `/sobre`: abertura, números, responsáveis técnicos (engenheiro + linha de arquitetura pendente), o sistema, "o que você pode cobrar da gente", dados da empresa, CTA. (`/privacidade` já feita em 2.04.)
- [x] **2.09** SEO técnico: `robots.ts` e `sitemap.ts` (fechados com o site desligado), `seo()` em todas as páginas (título, descrição, canônico, Open Graph), imagem de compartilhamento por rota (`opengraph-image.tsx` + `src/lib/og.tsx`), `noindex` no login, `/home` → `/` permanente. JSON-LD `GeneralContractor` já existia no layout.
- [x] **2.10** Auditoria: links e âncoras ok; axe sem violações graves (corrigidas); CLS 0; LCP no celular simulado 1,5–3,3 s (era até 5,5 s); textos e cores conforme o brief. **Zero pendências ainda não:** 17 dados do Rodrigo → ligar `SITE_PUBLICO` só com OK dele.

**Conteúdo que só o Rodrigo tem (bloqueia ligar o site):** 3 fotos profissionais de obra entregue para a home, substituindo as 2 referências atuais (topo horizontal ≥ 2400 px; vertical de detalhe/acabamento; obra em andamento organizada); Magari Cucina (lista abaixo); lista de parceiros com logos; vetores oficiais do logo (os PNGs atuais vêm do JPG). Depoimentos: opcionais.

**Magari Cucina — o que mandar:**
1. Autorização por escrito do dono (nome do restaurante, fotos, números; e depoimento, se houver). Campo `autorizacao` em `src/content/cases.ts`: enquanto for `PENDENTE`, o site não liga.
   - Também: bairro do restaurante e uma frase de abertura do case (ex.: "restaurante de 180 m² em Icaraí, entregue para a inauguração").
2. Números: área (m²); escopo (o que foi feito, em 1–2 linhas); data de início e de entrega; prazo previsto e realizado (semanas); aditivos em % do contratado (ou “sem aditivos”).
3. Fotos: 8–15 da obra pronta (mínimo 2000 px no lado maior, horizontal e vertical, de dia, ambiente arrumado; salão, cozinha, fachada, detalhes de acabamento); 3–6 de antes/durante, de preferência do mesmo ângulo das finais. Fotos originais da câmera, não enviadas pelo WhatsApp (ele comprime). Por link do Google Drive ou WeTransfer.
4. Texto (pode ser tópico solto, eu escrevo): o desafio (prazo da inauguração? obra com vizinho? instalação de cozinha industrial?), 2–3 decisões técnicas, o que saiu do plano e como foi resolvido.
5. Vídeo: opcional (até 60 s, horizontal, para o case; não é obrigatório para lançar).

**Depoimentos — o que mandar (opcional, só reais):** texto de 2–4 frases escrito ou aprovado pelo cliente; nome como pode aparecer (ex.: “Ana S.”) e bairro ou nome do estabelecimento; autorização por escrito (mensagem de WhatsApp com “autorizo a Tyron a publicar” basta); foto do cliente opcional. Vídeo-depoimento: opcional.

### Fase 3 — Domínio e lançamento

- [x] **3.01** Sitemap antigo do Wix salvo em `docs/migracao-wix/` (18 páginas + 2 posts, lido em 12/12/2026) e mapa em `src/content/redirecionamentos-wix.ts` (308, ligado em `next.config.ts`). 15 endereços redirecionados; `/` e `/arquitetura` existem iguais.
  - **Decidido (Rodrigo, 12/12/2026):** Chácara Macacu encerrada → seus 6 endereços ficam sem redirecionamento (404, saem do Google). `/investimento` também 404 por enquanto, com o caminho reservado para a futura página de investidores (item 7.x). Do Wix não se traz nenhuma página: o site na Vercel é só o que está sendo criado aqui; os 308 apenas levam visitas e links antigos para essas páginas novas.
- [x] **3.02** *Concluída: RDAP de 15/12 mostra o registrador Cloudflare, Inc. e vencimento em 22/01/2028; NS da Cloudflare; MX/SPF/DKIM da Zoho respondendo. Falta só cancelar o plano do Wix (Rodrigo).* Domínio e DNS. Situação em 12/12/2026 (consulta pública): domínio **registrado no Wix** (desde 22/01/2022, **vence em 22/01/2027**); DNS no Wix (`ns8/ns9.wixdns.net`); `www` aponta para o Wix e o domínio sem www redireciona para ele; **e-mail na Zoho** (registros MX `mx/mx2/mx3.zoho.com` dentro do DNS do Wix, mais SPF/DKIM se houver).
  - **Decidido (Rodrigo, 12/12/2026, revisto no mesmo dia): domínio e DNS na Cloudflare** (preço de custo); ~~site na Vercel~~ → **revisto em 13/12: tudo na Cloudflare, Vercel abandonada** (ver 3.06). Transferência **já pedida no Wix** (aguarda o e-mail com o código EPP). Passo a passo em `docs/migracao-wix/transferencia-dominio.md`; registros a preservar (e-mail Zoho, Google, site do Wix provisório) em `docs/migracao-wix/tyronengenharia.com.zone`, para importar na Cloudflare.
  - Ordem (a Cloudflare só aceita o código com o DNS dela já Active): conta Cloudflare + importar zone file (tudo "DNS only") → trocar servidores de nome no Wix → Active + testar e-mail → Transfer Domains com o código EPP → conferir → site do Wix por apontamento até o lançamento → no lançamento, ligar raiz + `www` (→ raiz) ao projeto na Vercel e trocar A/CNAME na Cloudflare → só então cancelar o Wix.
- [x] **3.03** *No ar (feito pelo Rodrigo; conferido em 15/12 com `scripts/conferir-producao.mjs`: sitemap, robots, 15 redirecionamentos do Wix, 404 decididos, áreas fechadas e e-mail OK). 2ª conferência em 15/12: **0 falhas** (www → raiz, http → https e HSTS ok após o deploy). PageSpeed (Lighthouse 12 local, 15/12): computador 93/100/100/100, celular 75/100/100/100 (desempenho/acessibilidade/práticas/SEO). Correções do celular (logo pequeno com prioridade, cache dos estáticos em `public/_headers`) **no ar e conferidas em 15/12**. **PageSpeed oficial (pagespeed.web.dev, 15/12 16:53): celular 97/100/100/100** (FCP 1,7 s, LCP 1,8 s, TBT 20 ms, CLS 0, Speed Index 3,8 s). **3.03 concluída.*** Ligar `SITE_PUBLICO=1` no Worker da Cloudflare (só com OK do Rodrigo e 0 pendências), ligar o domínio ao Worker, conferir robots/sitemap/redirecionamentos em produção, PageSpeed Insights. Depende do 3.06.
- [ ] **3.06** (parcial: Worker `tyron` publicado em `tyron.tyronengenharia.workers.dev` pela branch `obra-aberta/fase-1`; falta o Rodrigo acrescentar a URL no login do Supabase e testar o admin logado, PDFs e coletas, ver `docs/cloudflare/publicacao.md`) Migrar a hospedagem da Vercel para a Cloudflare (decisão do Rodrigo, 13/12/2026: "Agora tudo é Cloudflare"). Site, painel, admin e as duas coletas agendadas. Proposta: **15/12:** coletas gravadas sem erro em 14 e 15/12; o Worker dispara as coletas, mas 3 de 4 terminaram em exceção (14 e 15/12); **não desligar a Vercel** até a Central corrigir isso; depois desligar a Vercel pelo roteiro do passo 8 de `docs/cloudflare/publicacao.md`; depois apagar `vercel.json` e `.vercel/`.
  - Adaptador **OpenNext** (`@opennextjs/cloudflare`): roda o build do próprio Next; suporta Next 16; o `proxy.ts` (Node) tem suporte experimental desde a 1.20.3 (a página da Cloudflare ainda diz "não suportado": testar primeiro). Alternativa: **vinext** (recomendado pela Cloudflare para apps novos, mas reimplementa o Next e está em beta: risco maior para o admin).
  - Plano **Workers Paid** (US$ 5/mês): o gratuito limita a 10 ms de CPU e 3 MB de código, insuficiente para o admin.
  - Crons do `vercel.json` → *Cron Triggers* do Worker chamando as mesmas rotas, com `CRON_SECRET` (15 min por execução diária).
  - `next/image`: binding de Cloudflare Images (pode ter custo) ou imagens sem otimização em tempo real (as do site já são exportadas no tamanho certo).
  - Build no Windows não é garantido pelo OpenNext: build e deploy pelo GitHub (Workers Builds) e testes locais pelo WSL (Ubuntu instalado).
  - Ordem: Worker de teste em `*.workers.dev` com as mesmas variáveis → conferir login, admin, PDFs, formulário, crons → domínio no Worker (3.03) → só então desligar a Vercel antiga (crons e sistema em uso rodam lá até a virada).
- [x] **3.04** Search Console: verificar domínio, enviar o sitemap novo, acompanhar 404 por 4 semanas. *Preparado em 15/12: guia `docs/google/search-console-e-perfil.md` (TXT de verificação já no DNS da Cloudflare; sitemap com 11 páginas; tabela do que é 404 normal). Falta o Rodrigo executar (conta Google dele); conferências em 22/12, 29/12, 05/01 e 12/01.* **Feito pelo Rodrigo em 15/12** (domínio, sitemap, indexação). Seguem as conferências de 404 em 22/12, 29/12, 05/01 e 12/01 pela tabela do guia.
- [x] **3.05** Perfil da Empresa no Google: site, endereço, horário (sem "7h–22h"), fotos reais. *Preparado em 15/12 no mesmo guia: dados idênticos ao site, categorias, descrição pronta (565 caracteres, sem termos de investimento), serviços e lista de fotos reais. Horário de atendimento colocado no Perfil pelo Rodrigo em 15/12. Falta o resto do guia (categorias, descrição, serviços, fotos, verificação), se ainda não feito.* **Feito pelo Rodrigo em 15/12.** Horário: seg a sex 9h–18h, sáb 10h–12h, dom fechado; o mesmo no site (rodapé, contato) e no JSON-LD (`openingHoursSpecification`), via `EMPRESA.horario` em `src/content/empresa.ts`.

### Fase 4 — Painel do cliente "Obra Aberta" (aplicativo)

Pedido do Rodrigo (14/12/2026): "aplicativo para o cliente ver a sua obra; planejado, completo, premium". Entrega o que o site já promete (`/como-funciona`, FAQ e `PainelPreview`): cronograma previsto × realizado, avanço físico, financeiro do contrato (Contratado · Pago · Aditivos), diário com fotos, documentos e alterações para aprovar, com registro de quem decidiu e quando; acesso por e-mail, sem senha; acesso para cônjuge e arquiteto.

**Arquitetura (decidida nesta rodada):**
- **Aplicativo = PWA** em `/painel` (mesmo projeto, mesmo domínio): instala na tela inicial do celular (Android e iPhone), abre sem barra do navegador, ícone do logo. Sem loja de aplicativos (o FAQ diz "não precisa instalar aplicativo": o PWA é opcional).
- **O cliente nunca lê tabela.** Tudo passa por funções `painel_*` (security definer) que devolvem só os campos permitidos. Motivo: `planilha_itens` guarda venda e custo na mesma tabela e a RLS filtra linha, não coluna; uma policy errada vazaria custo. Com funções, a lista branca de campos fica num lugar só e é testável.
- **Acesso por e-mail:** tabela `obra_acessos` (obra, e-mail, nome, papel, pode aprovar). O cliente entra com código de 6 dígitos ou link (Supabase OTP); a função confere o e-mail do token. O cadastro público do Supabase fica desligado; a conta do cliente é criada pelo servidor (chave de serviço) só para e-mail autorizado.
- **Equipe vê como o cliente vê:** a equipe logada abre o mesmo `/painel/obra/<id>` (faixa "Visualização da equipe"), sem precisar de conta de cliente.
- **Decisões:** tabela `obra_decisoes` (título, descrição, impacto em R$ e em dias, aditivo ligado, prazo para responder). O cliente aprova ou recusa no painel; fica gravado quem, quando e o comentário; depois de decidida, a decisão não pode ser alterada nem apagada (trigger).
- **O que o cliente nunca vê:** custo planejado, custo real, BDI, margem, preço de fornecedor, lista de compras, contas bancárias, empréstimos, riscos, observações internas do diário, nomes da equipe.

- [x] **4.01** Plano e arquitetura (este bloco).
- [x] **4.02** Migration `0048_obra_aberta_painel.sql` (+ `.down.sql`): 1.5.02b (as 6 RPCs de planilha/medição passam a exigir `is_staff()`), `obra_painel`, `obra_acessos`, `obra_decisoes` (trava de auditoria), `diarios_obra.visivel_cliente` (padrão sim), `documentos.visivel_cliente` (padrão não), funções `painel_email_autorizado`, `painel_minhas_obras`, `painel_obra`, `painel_decidir`.
- [x] **4.03** Entrada do cliente: `/painel/entrar` (e-mail → código de 6 dígitos ou link), `/painel/auth/confirmar`, sair; proxy protege `/painel`.
- [x] **4.04** Aplicativo: manifesto, ícones, cor de tema, sugestão de instalação (Android e iPhone).
- [x] **4.05** Telas do cliente: Início (capa, status, avanço, semana X de Y, próximas etapas, último diário, decisões pendentes, resumo financeiro, quem acompanha, responsável técnico), Cronograma (Gantt previsto × hoje), Diário (linha do tempo + galeria), Financeiro (contratado por etapa, medições, aditivos), Documentos, Decisões (aprovar/recusar com confirmação).
- [x] **4.06** Admin: aba "Obra Aberta" na obra (ligar painel, capa, mensagem, acessos com convite por e-mail, decisões, o que o cliente vê do diário e dos documentos, botão "Ver como o cliente").
- [x] **4.07** Verificação com dados reais pelo fluxo normal: Rodrigo entrou como cliente (14/12); equipe conferiu Início, Cronograma, Financeiro e Decisões da obra real (ajuste: estado "Em planejamento" para obra sem cronograma).
- [x] **4.08** Ligar "Área do cliente" no site (`PAINEL_NO_AR`) quando houver uma obra real no painel (OK do Rodrigo). *Ligada em 15/12 com o OK do Rodrigo: menu e rodapé.*

**Pendências do Rodrigo para o cliente entrar:** aplicar 0048; no Supabase, SMTP próprio (Resend) e modelo do e-mail "Magic Link" com o código (`{{ .Token }}`), guia em `docs/painel/email-de-acesso.md`; acrescentar `/painel/auth/confirmar` nas URLs de redirecionamento.

### Fase 5 — Painel v2 (depois do uso real)

- [x] **5.01** Upload de fotos do diário direto no admin (hoje são URLs coladas), com redução de tamanho e sem metadados de localização. *0054 aplicada (14/12); falta testar um envio real pelo celular.*
- [x] **5.02** Avisos ao cliente: e-mail quando entra diário novo, medição ou decisão pendente. *Código pronto; falta aplicar a `0055_obra_avisos.sql` e o e-mail próprio (guia, passo 7).* Push do PWA fica para depois (5.06).
- [x] **5.06** Notificação no celular (push do PWA). *Código pronto; falta aplicar a `0060_obra_push.sql` e gravar as chaves VAPID no Worker (guia, seção 8).*
- [x] **5.03** Entrega: termo de entrega, garantias por item e manual de uso e manutenção dentro do painel. *Código pronto; falta aplicar a `0056_obra_entrega.sql`. Prazos do modelo são sugestões: revisar com o contrato e a ABNT NBR 17170:2022 antes de publicar.*
- [x] **5.04** O titular convida e remove pessoas sozinho. *Código pronto; falta aplicar a `0057_obra_pessoas.sql` (depois da 0055 e da 0056).*
- [x] **5.05** Documentos e comprovantes em bucket privado com URL assinada (depende de 1.5.03). *Código pronto; comprovantes ficaram na 1.5.03 (0061). Documentos da obra: aplicar a `0062_obra_documentos.sql` depois da 0056 e do deploy.*
- [x] **5.07** Briefing do cliente no painel: questionário padrão da Tyron para o primeiro atendimento, respondido em `/painel/obra/<id>/briefing` e gravado na obra; aba **Briefing** no admin com diagnóstico de projetos e documentos. *0066 aplicada e testada no banco real (15/12). v2 (15/12): perguntas de construtora, não de arquitetura.*
- [x] **5.08** Cadastro de obra leve: só nome e cliente obrigatórios; valor e datas opcionais; situações orcamento · a_iniciar · andamento · pausada · atrasada · concluida · cancelada (`src/lib/obraStatus.ts`). Obra "Em orçamento" nasce com o briefing liberado. *Falta aplicar a `0067_obra_cadastro_flexivel.sql` (não depende de deploy).*
- [x] **5.09** Chamados do cliente no painel: dúvida, pedido, problema ou outro, com conversa registrada (nome, data e hora), resposta da equipe na aba **Chamados** da obra, avisos por e-mail e no celular. *Código pronto (16/12); falta aplicar `0071_obra_chamados.sql` (não depende de deploy).*

### Fases 6 e 7

Conforme seção 13 do brief (admin + portfólio, depois).

- [x] **6.01** Obras do site pelo admin (`/admin/site/obras`, só admin): cadastro, fotos (reduzidas e sem localização no navegador), ordem (a primeira publicada é o destaque da home), rascunho ou publicada, autorização do cliente obrigatória, prévia e botão "Publicar no site" (Deploy Hook da Cloudflare). O site continua estático: o build lê as obras publicadas no banco. *16/12: 0069 aplicada e tela testada com dados reais. Falta o Rodrigo criar o gatilho e o segredo `CLOUDFLARE_DEPLOY_HOOK_URL` (passo 9 de `docs/cloudflare/publicacao.md`).*
- [x] **7.01** Página `/construcao-para-investidores` (serviço de construção para quem investe em imóvel; sem cota, rentabilidade nem captação). *Pronta em 15/12; entra com o próximo deploy.*
- [x] **7.02** Estudo do caminho legal para captar capital e incorporar com caixa próprio: `docs/investimento/caminho-captacao.md`. *15/12; não é parecer: passos com advogado e contador.*
- [x] **7.03** Módulo "Empreendimentos próprios" no sistema: estudo de viabilidade (terreno, custo pelo orçamento, prazo, VGV, impostos, margem), curva e pico de caixa, caixa por empreendimento. *Feito em 15/12 (`/admin/empreendimentos`, só admin). Falta o Rodrigo aplicar `0065_empreendimentos.sql`.*
- [ ] **7.04** `/investimento` com oferta por plataforma autorizada pela CVM. *Só depois do advogado e da plataforma (Rodrigo decidiu em 15/12: quer captar capital).* **15/12: página pronta e trancada** (`src/content/oferta.ts`: 404 enquanto `OFERTA` for null, faltar dado, vencer o prazo ou houver termo proibido; 19 testes). Ligar = advogado aprova o texto → oferta publicada na plataforma → preencher `OFERTA` → deploy.
- [ ] **7.x (original)** Página de investidores em `/investimento` (pedido do Rodrigo, 12/12/2026): trazer a oferta do Wix (cotas em empreendimentos) numa fórmula melhor para atrair investidores. Antes de escrever: regras da CVM para oferta pública de investimento (captação coletiva / sociedade em conta de participação) e o que pode ser anunciado; sem promessa de rentabilidade sem base.

## Diário

### 11/12/2026 — Fase 0
- Exploração do repo, rotas, schema (pelo código e migrations) e contagem de linhas legíveis pela anon key sem login (sem ler dados). Resultado acima em “Achados”. Plano aprovado com admin em `/admin`.

### 11/12/2026 — Fase 1 (1.01–1.06)
- `git mv` de `src/app/(app)` para `src/app/admin` e de `admin/api` para `src/app/api` (URLs das APIs e crons intactas). 67 links internos, Sidebar (item Início e destaque ativo), abas de Compras e Propostas apontando para `/admin`.
- `src/proxy.ts`: `/` e os 21 caminhos antigos → 307 para `/admin/...` (com query); `/admin/**` exige login; papel sem área → `/login?erro=sem-acesso` (antes, papel desconhecido entrava em laço de redirect). Login aceita só `next` interno, padrão `/admin`.
- Tokens `@theme` em `globals.css`, `src/app/fonts.ts` (Archivo com eixo wdth + IBM Plex Mono), componentes em `src/components/brand/`, `/admin/styleguide` com contraste calculado na própria página. Admin com `robots: noindex`.
- Testes: `tsc` sem erros; `npm run build` ok (34 rotas + Proxy); lint sem erros nos arquivos novos ou alterados (42 avisos antigos no resto). `next start` na porta 3100, sem login: `/`→`/admin`, `/obras/abc?x=1`→`/admin/obras/abc?x=1`, `/financeiro`→`/admin/financeiro`, `/admin/**`→login com `next`, `/login?erro=sem-acesso` mostra o aviso, estáticos e 404 normais.
- Erro encontrado e corrigido: `proxy.ts` na raiz não era detectado (o build gerava um proxy vazio). Movido para `src/proxy.ts`.
- Pendente: commit.

### 11/12/2026 — Fase 1 (1.07, aceite)
- Rodrigo entrou no navegador do app (`next start`, porta 3100). Abri logado: `/admin`, obras (lista com 8 e detalhe de uma), financeiro (via redirect de `/financeiro`), agenda, bancos, empréstimos, gestão de pessoas, licitações, monitoramento (catálogo e dashboard, renderizados no servidor), acervo, compras, estoque, folha, insumos, notas fiscais, propostas, contratos, referências, serviços, relatórios, configurações, comparação. Todas carregaram com dados e com os links internos em `/admin/...`.
- Sidebar: só o item da página atual fica destacado ("Início" não acende em todas).
- `/admin/styleguide`: h1 em Archivo com largura 110%, rótulos em IBM Plex Mono, menu do admin segue em Inter, `robots` = noindex, nofollow. Botões, status e PainelPreview conferidos visualmente.

### 11/12/2026 — Fase 1.5 (1.5.01, 1.5.02 escrita, 1.5.02a, 1.5.05)
- Rodrigo rodou no SQL Editor a consulta de RLS/policies/grants (a primeira versão falhou com `operator is not unique: text || "char"` em `polcmd`; refeita com `pg_policies`). Resultado: 43 tabelas com RLS desligada; 11 com RLS e `using (true)` para anon; 3 com RLS e sem policy; 8 da Central de Licitações já protegidas por papel; `profiles` aberto a leitura e escrita do anon; 5 buckets públicos; `comprovantes` com escrita/exclusão para anon; policies "por usuário" (`auth.uid() = user_id`) existentes mas inertes porque a RLS da tabela está desligada.
- Decisão: uma policy única `equipe_tudo` por tabela, em vez de ligar a RLS e manter as policies por usuário — ligar estas últimas mudaria o que cada pessoa da equipe vê (ex.: gestor deixaria de ver licitações criadas pelo admin).
- Decisão: buckets continuam públicos para leitura nesta etapa; tornar privados exige URL assinada no código (1.5.03).
- Conector Supabase continua no FoodSy (Rodrigo está trabalhando nele): migrations serão aplicadas manualmente no SQL Editor.
- Código: serviços de propostas e acervo aceitam o cliente como parâmetro; páginas de servidor e API usam a sessão. `tsc` e lint ok; build ok. Teste logado com o banco ainda aberto: `/admin/propostas` e `/api/propostas` 200 (0 propostas, tabela vazia), `/admin/acervotecnico` com 1 documento e 1 profissional; sem login: GET/POST/DELETE em `/api/propostas*` → 401.
- Ordem obrigatória para aplicar: (1) pré-checagem do cadastro aberto e do papel padrão em `profiles`; (2) publicar esta branch em produção, senão propostas e acervo quebram no código antigo; (3) 0027, depois 0028; (4) 1.5.04.
- Pré-checagem (Rodrigo, SQL Editor): `profiles.role` tem padrão `'viewer'`; não há trigger em `auth.users` (perfil não é criado no cadastro); papéis atuais: 4 admin, 2 gestor. Conclusão: conta criada por cadastro aberto não vira equipe e, com a 0027, não lê nada. Desligar o cadastro aberto continua recomendado, mas não bloqueia.

### 11/12/2026 — Fase 1.5 aplicada (1.5.02, 1.5.04) e decisões
- Rodrigo commitou (`e72dec5`, levou junto a exclusão de `Cronograma_Obra_Magari_Cucina.xlsx`, recuperável no histórico), enviou a branch ao GitHub e aplicou 0027 e 0028 no SQL Editor. `main` ainda em `f7b7e20`.
- Teste sem login (anon key): 14 tabelas e views → 401 (`42501`); PATCH em `profiles` → 401; RPC `fechar_venda` → 404 (sem EXECUTE); listagem do bucket `comprovantes` → vazia.
- Teste logado (sessão do Rodrigo, contagem via REST no navegador, branch em `next start`): 56 tabelas/views acessíveis com as mesmas contagens de antes (obras 8, etapas 84, diarios_obra 11, documentos 4, planilha_itens 536, profiles 6, servicos 35, insumos 198); `medicao_boletins` passou a 2 (antes bloqueada até para a equipe). Telas conferidas: obras, obra (custo planejado R$ 238.149,97; aba Custo Real), financeiro, bancos (4 contas), empréstimos, serviços, estoque, acervo, propostas, dashboard de licitações (4.894).
- Risco aberto: produção roda o código antigo, cujas páginas de propostas e acervo consultam o banco no servidor sem sessão → agora recebem 401. Resolve com o merge.
- Decisões do Rodrigo registradas na tabela. Exemplo do PainelPreview trocado para o modelo por medição (Contratado · Pago · Aditivos); styleguide ganhou comparação laranja × cobre (classe `.destaque-cobre`).

### 11/12/2026 — Fase 2 (2.01–2.03)
- Decisões do Rodrigo: bairro Barra Olímpica; laranja; valores dos cases como recomendado; ele mesmo faz commit/merge.
- Comparação laranja × cobre removida do styleguide e do CSS.
- Entregue: `src/app/(site)/` (layout + home), `src/components/site/` (SiteHeader, SiteFooter, BarraMobile, Pendente), `src/content/` (empresa, cases, navegacao, pendente), `scripts/check-placeholders.mjs` (no `npm run build`), proxy com chave do site, utilitários `titulo-h1/h2/h3`, logos em `public/brand/`.
- Adaptações da copy por causa do contrato por medição: risco 01 sem "ou nota lançada"; bloco do painel "Medições, pagamentos e aditivos" (sem "nota fiscal, se por administração"). Card do case com Aditivos % no lugar de valor. "Área do cliente" escondida (`PAINEL_NO_AR = false`). Depoimentos só aparecem se houver reais. Só o case Magari (sem cards de exemplo).
- Testes: `tsc` e lint limpos; build ok (19 pendências listadas, build segue com site desligado); `SITE_PUBLICO=1 node scripts/check-placeholders.mjs` → sai com erro e lista cada pendência. Sem login: `/` → `/admin`, `/como-funciona` e `/reformas` → 404, `/obras` e `/obras/<uuid>/custo` → admin, `/admin` → login. Logado: home renderiza em 375 px e 1366 px, 1 H1, `noindex`, JSON-LD com endereço e áreas, dropdown abre/fecha (Esc), sem rolagem horizontal; âncoras ficam abaixo do header (88 px).
- Pendência conhecida: o Next pré-carrega links para páginas ainda não feitas (404 no console da prévia) — some com 2.04–2.08.
- Comportamento novo para a equipe: abrir `/` logado mostra a prévia do site (faixa amarela com “Ir para o sistema”), não mais o admin direto.

### 11/12/2026 — Fase 2 (2.04 parcial) e dados do Rodrigo
- Aplicado: CNPJ, 23 obras, retorno em até 1 hora útil, painel desde dezembro de 2026, Ticiana Andrade (bio reescrita sem superlativos, a partir do Wix), foto do Rodrigo (recorte 640×800 da foto enviada), favicon.
- 2.04: formulário com os campos do brief 6.7, validação no servidor com mensagens por campo (`aria-invalid`/`aria-describedby`), isca para robô + tempo mínimo de 3 s, origem da visita/UTM guardadas no navegador durante a visita, ação no servidor → `registrar_lead` → e-mail via Resend em `after()` (não atrasa a resposta). Página de obrigado (noindex), privacidade, lista em `/admin/leads`.
- Erro encontrado e corrigido antes do teste: o React limpa o formulário após o envio, e a hora de abertura sumiria no reenvio após um erro de validação (o pedido verdadeiro seria descartado como robô). Agora volta junto com os erros.
- Testes: `tsc`, lint e build ok (12 pendências restantes). Formulário vazio → 7 mensagens por campo. Formulário válido → erro amigável na tela, campos preservados; log `PGRST202` (função ainda não existe: 0029 não aplicada). `/admin/leads` mostra o aviso de tabela inexistente. `/icon.png` e `/favicon.ico` 200. Sem login, `/contato` → 404 (site desligado).
- Não testado ainda: gravação real, rate limit e e-mail (dependem de 0029 + Resend).

### 11/12/2026 — Fase 2 (2.04 concluída, parceiros) e decisões
- Decisões: arquiteta fora; parceiros na home; retrato novo; favicon aprovado; 0029 aplicada; variáveis criadas; início em 2021; guarda “o suficiente” → 12 meses; Magari e depoimentos depois; CallMeBot com dados mínimos.
- Erros encontrados e corrigidos: (1) `.env.local` com `NOME:valor` → o Next ignorava as 3 variáveis; trocado para `NOME=valor`. (2) `RESEND_API_KEY` e `LEAD_AVISO_EMAIL` terminavam em `;` → Resend respondia “API key is invalid”; `;` removido. Conferir o mesmo na Vercel. (3) Otimizador de imagem servia o retrato antigo (cache pelo nome do arquivo) → arquivo renomeado. (4) `empresa.ts` com import sem uso → lint ok.
- Testes com o banco real: anon lê `leads` → 401; anon grava direto em `leads` → 401; `registrar_lead` 3× → 200, 4ª → `P0429` (limite); sem consentimento → `22023`; tipo inválido → `23514`. Formulário: envio → `/contato/obrigado` → pedido aparece em `/admin/leads` com todos os campos → log “aviso por e-mail enviado” (Resend aceitou). WhatsApp: “desligado” (faltam variáveis). 5 pedidos de teste apagados depois (0 restantes).
- Build, `tsc` e lint ok; 9 pendências (Magari 7, foto de obra 1, parceiros 1).

### 11/12/2026 — Fase 2 (2.04c, revisão visual)
- Pedido: amigos preferiram o site antigo por ser "mais sofisticado". Análise do antigo (Wix): foto escura em tela cheia, DIN Light fina em caixa alta espaçada, grafite + branco, muita foto, pouco texto. Falhas dele: sem preço/prazo/método, galeria sem contexto, nada de prova.
- Feito: tipografia fina (`titulo-display`, `titulo-h1/h2` peso 300, `sobrelinha`), cor `noite`, botões neutros, `LinhaDeCota` com rótulo espaçado, header transparente com logo branco sobre a foto (sólido ao rolar; menu completo só ≥ 1280 px para não quebrar linha), home reorganizada em blocos de foto + texto, rodapé em 3 colunas, `Revelar` (entrada suave, refeita a cada rota), formulário e contato no novo estilo. Copy e estrutura mantidas.
- Testes: `tsc`, lint, build ok; 1 H1; sem rolagem horizontal; 24 blocos com revelar; navegação home → contato sem bloco invisível; header transparente só na home.
- Pendente: 3 fotos de obra (sem elas o topo fica com fundo escuro liso e marcador de pendência).

### 11/12/2026 — Fase 2 (2.04d, 2ª revisão: "prender o cliente")
- Pedido: mais sofisticação, conceito minimalista, diferencial que dê curiosidade e prenda.
- Conceito: a página "abre a obra" aos poucos. Roteiro: abertura só com o título → manifesto que acende ao rolar → Obra Aberta em capítulos (cronograma, financeiro, diário, documentos) → três riscos riscados → projeto e obra → método (linha de cota) → obras → serviços → quem assina (23 contando) → "Conte sua obra."
- Erro meu corrigido: rodei o Prettier sem config do projeto e ele trocou aspas/ponto e vírgula em 8 arquivos do site e no `PainelPreview`; reformatado com o estilo do projeto (aspas simples, sem `;`, 120 colunas).
- Testes: `tsc`, lint e build ok. Capturas no Chrome headless (servidor local com `SITE_PUBLICO=1`, porta 3200, encerrado) em 1440×900 e 390×844: sem rolagem horizontal, 1 H1, capítulos trocam o destaque do painel, riscos riscados, linha do método desenhada, menu em tela cheia abre. Contador e menu: teclado (Esc, foco preso, volta ao botão) implementado, não testado com leitor de tela.
- Observação: na prévia, a faixa amarela empurra a abertura no celular; sem a faixa (site ligado) cabe.

### 11/12/2026 — Fase 2 (fotos da capa e do detalhe)
- Recebidas 2 fotos: living (2000×1126) → capa; porta ripada + travertino (1947×2000) → "Projeto e obra". Convertidas para JPEG q90 em `public/site/fotos/` (`capa-living.jpg`, `detalhe-porta-travertino.jpg`); o Next serve AVIF/WebP no tamanho de cada tela.
- Capa é clara no centro (sofá) → véu escuro reforçado na faixa do texto. Contraste medido na captura (pior caso, p95 do fundo): título 6,7:1, rótulo pequeno 4,6:1 (antes do ajuste: 4,2:1).
- Pendência aberta: origem/autorização das fotos (ver "Decisões pendentes" 2). Falta a foto do painel (obra em andamento).

### 11/12/2026 — Fase 2 (fotos são referência)
- Rodrigo confirmou: as 2 fotos são referências. Criado `REFERENCIA(motivo, foto)` em `fotos.ts`: na prévia aparece "[foto de referência · …]" sobre a foto; `check-placeholders` conta como pendência.
- Erro encontrado e corrigido no `check-placeholders`: componentes que só desenham o marcador (`FotoFundo`, a seção de parceiros e o card do case na home) tinham o texto do marcador no código e seriam contados para sempre — o site nunca poderia ser ligado. Marcadores movidos para `src/content` (`cases.ts` ganhou `foto`; `parceiros.ts` ganhou `AVISO_PARCEIROS`, que vira `null` ao preencher a lista; com lista vazia e `null`, a seção some). `FotoFundo` ignorado pelo script. `CASE_RECENTE` (sem uso desde a 2ª revisão) removido.
- Testes: `tsc`, lint, `npm run build` ok; `SITE_PUBLICO=1 check-placeholders` → sai com erro e lista 10 pendências, todas em `src/content` (Magari 6, fotos 3, parceiros 1). Prévia mostra os 2 marcadores de referência.

### 11/12/2026 — Fase 2 (2.05 `/como-funciona`)
- Fonte: brief 6.4 (método, demo, FAQ) e 8.2/8.4 (contrato, "Aguardando sua decisão"). Respostas do FAQ do brief adaptadas ao contrato por medição. "O que você recebe" só com itens já ditos no brief/home (nada inventado). Pergunta sobre a data do painel só aparece se a data não for pendente.
- `PainelPreview`: props `rotuloExemplo` e `decisao` (região `decisao` para o foco). Demo: "Troca do porcelanato da sala · +R$ 2.300 · +2 dias" — fictício e rotulado.
- Testes: `tsc`, lint do site e `npm run build` ok (rota estática). Capturas 1440×900 e 390×844: sem rolagem horizontal, 1 H1. Abas: seta ↓ → Cronograma, End → Aprovações, `aria-selected` correto, 5 partes esmaecidas e o bloco de decisão em destaque. JSON-LD `FAQPage` presente. Sem login, site desligado: `/como-funciona` → 404; com `SITE_PUBLICO=1` → 200.
- Nota de teste: no Chrome sem janela, os elementos com fade de entrada às vezes saem invisíveis na captura (foto antes de a animação terminar); na prévia real a opacidade é 1.

### 12/12/2026 — Fase 2 (2.06 `/obras` + case)
- `Case` ampliado (brief 6.5): `tipo` (filtro), `autorizacao`, `bairro`, `resumo`, `escopo`, `desafio`, `solucao`, `galeria {antes, durante, depois}`, `creditoFotos?`, `depoimento?`. Magari com 12 campos `PENDENTE` (eram 6). `areaM2` guarda só o número; "m²" vem da tela (home, cartão, ficha).
- `/obras`: título "Obra boa mostra *número.*", filtro com contagem e `aria-pressed` (tipos sem obra ficam desabilitados), cartão `CartaoCase` com ficha Prazo · Aditivos · Área; com nº ímpar de obras a primeira ocupa a largura toda.
- `/obras/[slug]`: `generateStaticParams` + `dynamicParams = false` (slug inexistente → 404). Header transparente sobre a capa, como na home. Responsável técnico na ficha vem de `EMPRESA.engenheiro`.
- Proxy: `/obras` no site. Site ligado: `/obras` 200, `/obras/magari-cucina` 200, `/obras/nao-existe` 404, `/obras/nova` e `/obras/<uuid>/editar` → 307 admin. Site desligado, sem login: `/obras` → 307 `/admin/obras` (como antes), case → 404. Reformatar o proxy com prettier mexia no arquivo todo; restaurado do HEAD e aplicadas só as 3 mudanças.
- Testes: `tsc`, lint do site e build ok. Capturas 1440×900 e 390×844 sem rolagem horizontal, 1 H1. Filtro: Residencial e Arquitetura desabilitados (00), Comercial filtra e anuncia "1 obra". Correção: no bloco "Em números" os valores grandes se sobrepunham → fonte menor e quebra dentro da coluna.
- `check-placeholders` com site ligado: 16 pendências (Magari 12, fotos 3, parceiros 1).

### 12/12/2026 — Fase 2 (2.07 páginas de serviço)
- Modelo único `PaginaServico` (abertura · o que está incluído · destaque · "Em toda obra da Tyron" · obras do tipo · outros serviços · CTA) + JSON-LD `Service`. Conteúdo só do brief (Apêndice A, 4.1–4.3, 7, 9). Destaques: arquitetura "um contrato, um cronograma, um painel"; reformas NBR 16280; construção "decisões com data"; comercial "prazo e inauguração" (com o case Magari).
- `/contato?tipo=arquitetura|construcao|comercial` já marca o tipo de obra (valor validado contra `TIPOS_OBRA`); `/contato` passou a ser dinâmica.
- **CAU:** quem vende arquitetura mostra o responsável com registro no CAU (brief 9). Com a arquiteta fora do site, ficou `ARQUITETO_RESPONSAVEL = PENDENTE(...)`, mostrado em `/arquitetura` e na linha "Arquitetura:" das demais. Isso bloqueia a publicação até o Rodrigo decidir.
- **Correção no `check-placeholders`:** ele lia linha a linha e não via `PENDENTE(` quebrado em duas linhas pelo formatador (o marcador do CAU passava). Agora lê o arquivo inteiro: 17 pendências.
- Testes: `tsc`, lint do site e build ok; 4 rotas com 200 (site ligado); preseleção do tipo conferida no HTML; capturas 1440×900 (comercial, arquitetura) e 390×844 (reformas) sem rolagem horizontal, 1 H1. Pendente: conferir o topo das 4 páginas na prévia real (na captura sem janela, a animação de entrada estava no meio).

### 12/12/2026 — Fase 2 (conferência da 2.07 e 2.08 `/sobre`)
- 2.07: topo das 4 páginas conferido no navegador real com o site ligado (porta 3200): título, rótulo e botões visíveis depois da animação; 1 H1, título e JSON-LD em cada página. (A prévia na 3100 passou a pedir login depois que o computador reiniciou; a conferência foi feita com `SITE_PUBLICO=1`.)
- 2.08 `/sobre` (brief 6.1: responsáveis técnicos e método). Só dados confirmados: 23 obras, desde 2021, Rio de Janeiro e Niterói, ART em toda obra; bio do engenheiro igual à da home; linha "Arquitetura" com `ARQUITETO_RESPONSAVEL` (pendente, já contado). Seção "O sistema" (o mesmo sistema que controla a obra fica aberto para o cliente, com a data do painel). Seis compromissos tirados do que o site já promete. Dados da empresa (nome, CNPJ, endereço, atendimento, telefone, e-mail, Instagram) iguais aos de `empresa.ts`, para bater com Google e Instagram (brief 6.8).
- Retirado da 1ª versão: "o responsável aparece no contrato" (não confirmado) → "aparece na ART, com nome e número do CREA".
- Testes: `tsc`, lint do site e build ok. Capturas 1440×900 e 390×844 sem rolagem horizontal, 1 H1. Correção: o rótulo "cidades: Rio de Janeiro e Niterói" quebrava em 2 linhas e desalinhava os números → "cidades atendidas". Site desligado, sem login: `/sobre` → 404.

### 12/12/2026 — Fase 2 (2.09 SEO técnico)
- Já existia (Fase 1/2): JSON-LD `GeneralContractor` no layout do site (nome, endereço único, telefone, CNPJ, área, Instagram, fundador), `metadataBase`, `noindex` no admin e no "obrigado", e `noindex` em todo o site enquanto `SITE_PUBLICO≠1`.
- Novo: `src/app/robots.ts` (site desligado: `Disallow: /`; ligado: libera tudo menos `/admin`, `/api`, `/login`, `/painel`, `/contato/obrigado`, e aponta o sitemap) e `src/app/sitemap.ts` (vazio com o site desligado; ligado: 11 URLs, com cases e serviços vindos de `src/content`; sem `lastModified` inventado).
- `src/lib/seo.ts`: `seo({ titulo, descricao, caminho })` dá título no padrão do brief, descrição, canônico e Open Graph (`og:title` completo, `og:url`, `pt_BR`, nome do site). Aplicado em todas as páginas do site, nos cases e no modelo de serviço. `twitter:card` = imagem grande.
- Imagens de compartilhamento: `src/lib/og.tsx` (1200×630, noite, logo branco, sobrelinha com traço laranja, título, rodapé com domínio e área) + `opengraph-image.tsx` em 11 rotas (case com `generateStaticParams`). Fonte Geist (vem com o Next): a Archivo só existe aqui em woff2, que o gerador não aceita; para usar a Archivo é preciso pôr o `.ttf` (licença OFL) no projeto, o que exige baixar o arquivo.
- `noindex` no login (`(auth)/layout.tsx`); `/home` → `/` permanente (308) em `next.config.ts`.
- Erros e correções: o gerador de imagem exige um único filho por bloco; o rodapé saía em 3 pedaços de texto → uma string só. Um build falhou por falha de rede temporária ao baixar as fontes do Google (repetido, passou).
- Testes: `tsc`, lint e build ok. Site desligado: robots `Disallow: /`, sitemap vazio, `/home` 308 → `/`, login e admin com `noindex`. Build de teste com `SITE_PUBLICO=1` (sem a trava de pendências, só local): robots e sitemap corretos, canônico e `og:*` certos em `/`, `/reformas` e no case, imagens PNG 200 conferidas visualmente. Depois, build normal de novo (site desligado).
- Fica para o lançamento (Fase 3): salvar o `sitemap.xml` antigo do Wix e redirecionar as URLs indexadas; enviar o sitemap ao Search Console; atualizar o Perfil da Empresa no Google.

### 12/12/2026 — Fase 2 (2.10 auditoria)
- Método: build local com `SITE_PUBLICO=1` (sem a trava de pendências, só para medir), Chrome sem janela via CDP, 12 páginas. Celular 390×844, rede limitada no estilo do Lighthouse móvel (150 ms, 1,6 Mbps, CPU 4×), cache vazio; depois axe-core (já no projeto), títulos, links, âncoras, imagens sem `alt`, alvos de toque, rolagem lateral. Lighthouse não está instalado (instalar = baixar pacote); a limitação aplicada é mais dura que a simulada do Lighthouse, então os números são pessimistas.
- Antes: LCP até 5,5 s, 510–560 KB por página. Causas: logo do cabeçalho baixado em 1200/3840 px para 56 px de altura; 6 fontes pré-carregadas (~270 KB), incluindo Inter (só do admin) e 3 pesos da Plex Mono; Archivo com eixo de largura; texto de abertura com fade atrasado 0,6 s.
- Correções: logos com o tamanho real (`width/height` 67×56 e 77×64 → 96/256 px); Inter e Plex Mono sem pré-carga (Inter continua no admin, carregada sob demanda); Archivo sem o eixo `wdth` (perde o `font-stretch` do styleguide do admin e do nome dos parceiros); fade do texto de abertura 0,2 s/1 s.
- Depois: 300–390 KB por página; LCP = primeira pintura em quase todas: 1,5–3,3 s (home 3,3 s com o servidor aquecido; o LCP da home hoje é o marcador da foto pendente). CLS 0 em todas.
- Acessibilidade corrigida: barra fixa do celular agora é `nav` "Contato rápido"; números decorativos grandes de 25–30% → 50% de opacidade (≥ 3:1); palavras ainda apagadas do texto que acende de 16% → 50% (≥ 3:1 no claro e no escuro; o efeito fica mais sutil); `h2` oculto na lista de obras (h1→h3); caixa "Outros contatos" deixou de ser `aside` aninhado; alvos de toque ≥ 24 px (links do rodapé, "Ver demonstração", indicador de rolagem da home).
- Textos e cores: nenhuma palavra proibida pelo brief; laranja só em linhas e barras (nunca texto sobre claro, nunca texto branco sobre laranja); toda menção ao painel vem com "para obras contratadas a partir de".
- Falhas no caminho: 2 builds falharam por erro passageiro ao baixar fontes do Google (repetidos, passaram); a 1ª medição da home saiu com caminho errado (o Git Bash converte `/`; usar `MSYS_NO_PATHCONV=1`) e a 2ª pegou o servidor frio (6,7 s).
- Melhoria opcional, não feita: o CSS é um só para site e admin (160 KB, 25 KB comprimido). Separar exigiria mudar como o admin carrega estilos (risco); ganho ~0,1 s.
- Medição definitiva: PageSpeed Insights no endereço de produção na Cloudflare (CDN, HTTP/2 e brotli reais).
- Build normal refeito no fim (site desligado).

### 12/12/2026 — Fase 3 (3.01 redirecionamentos do Wix)
- Lido o sitemap do Wix (índice → páginas, posts, categorias do blog). Cópias em `docs/migracao-wix/`. Para cada endereço: título, descrição e texto visível, para escolher o destino pelo assunto.
- Achados: o Wix serve em `www`; há páginas da arquiteta (`/about-3`, projetos e fotos), um "antes e depois" (`/services-1`), um rascunho (`/novo-site`), 2 posts de 2022, e dois assuntos fora da Tyron Engenharia: Chácara Macacu (6 endereços) e `/investimento`.
- Mapa em `src/content/redirecionamentos-wix.ts`, ligado em `next.config.ts` (substitui o `/home` → `/` da 2.09). Arquitetura → `/arquitetura`; contato da arquitetura → `/contato?tipo=arquitetura`; sobre da arquiteta → `/sobre`; antes/depois → `/obras`; posts → página do assunto; resto do blog → `/`.
- Erro e correção: os endereços com acento ("cópia-…") davam 404, porque o navegador manda `%C3%B3` e o Next compara na forma codificada. A origem agora é gravada com `encodeURI`.
- Teste (build normal, servidor local): os 20 endereços do sitemap + variações (`/blog/...`, `/post/qualquer`, barra no fim, `?lang=pt` mantido) dão 308 para o destino certo; os 7 da Chácara/investimento dão 404 (de propósito, até decisão); `/admin` e `/obras/nova` seguem para o admin como antes.
- Os redirecionamentos só passam a valer quando o domínio apontar para o site novo (3.03).
- Decisão do Rodrigo (mesmo dia): Chácara Macacu não existe mais → sem redirecionamento (404). `/investimento` 404 por ora, caminho reservado para a página nova de investidores (7.x). Nenhuma página do Wix vem para o site novo.
- Consulta pública do domínio: registrado no Wix, vence 22/01/2027; DNS no Wix; e-mail na Zoho. Registrada a ordem segura para sair do Wix em 3.02 (não cancelar o Wix antes de o domínio, o DNS e o e-mail estarem fora dele).
- Rodrigo decidiu transferir o domínio. Levantados os registros públicos de DNS (A e `www` do Wix; MX/SPF/DKIM/verificação da Zoho; verificação do Google; sem DMARC) e as regras do Wix e da Cloudflare (ajuda oficial). Guia em `docs/migracao-wix/transferencia-dominio.md`. Não confirmado: preço exato da Cloudflare para .com; se o Wix desbloqueia sozinho; o que foi a alteração de 09/11/2026.
- Rodrigo trocou o destino para a **Vercel** (já usa lá, com o GitHub). A documentação da Vercel diz que, sem zone file, a transferência aplica o DNS padrão: preparado `docs/migracao-wix/tyronengenharia.com.zone` (12 registros; DKIM com 234 caracteres, cabe num TXT só). Guia reescrito para a Vercel. Não confirmado na documentação: preço da transferência .com e se os servidores de nome mudam sozinhos para os da Vercel (o guia manda conferir a aba DNS ao fim). O conector da Vercel desta sessão é de outra conta (não usado).
- Rodrigo voltou para a **Cloudflare** (mais barata). Guia reescrito: a Cloudflare exige o DNS dela Active antes de aceitar o código EPP, então o código do Wix espera os passos de DNS. Zone file mantido (cabeçalho ajustado para a Cloudflare). Vercel continua só como hospedagem.

### 12/12/2026 — Fase 2 (ajustes do Rodrigo: arquitetura, fotos, parceiros)
- **Arquitetura saiu da venda.** Removidos: página `/arquitetura` (e OG), item do menu, serviço 01 da home, filtro "Arquitetura" do portfólio, opção "Projeto de arquitetura" do formulário (o valor `arquitetura` continua em `TIPOS_OBRA` só para o admin e os avisos nomearem pedidos antigos; o formulário e a validação usam `TIPOS_OBRA_FORMULARIO`), pendência do CAU. Serviços renumerados 01–03.
- **Texto novo (parceria):** seção da home "Arquitetura em parceria" (`#arquitetura`): "O arquiteto desenha. A Tyron constrói." + "Ainda não tem arquiteto? Indicamos escritórios parceiros." Mesma ideia nas páginas de serviço (nota "Projeto de arquitetura?"), em Sobre (linha Arquitetura), Como funciona (etapa 02 e pergunta "Vocês fazem o projeto de arquitetura?"), rodapé e descrições. Pedido do Rodrigo era "os melhores arquitetos": trocado por texto concreto com os nomes, pela regra do brief contra adjetivo vazio. Nome da empresa (Tyron Engenharia) mantido.
- **Redirecionamentos:** `/arquitetura` → `/#arquitetura`; páginas de fotos de arquitetura do Wix → `/obras`; contato da arquitetura → `/contato`.
- **Fotos reais (obra da Tyron, enviadas pelo Rodrigo):** capa = sala de estar do escritório com poltronas e sofá (`sala-estar-escritorio.jpg`, recorte `center 62%` no computador); seção de arquitetura = detalhe da mesa de mármore (`detalhe-mesa-marmore.jpg`). As 2 referências foram apagadas de `public/`. Campo novo `posicao` em `Foto`. Arquivos 1500×2000 (chegaram pelo chat; os originais da câmera dariam capa mais nítida em telas grandes).
- **Parceiros:** Balsa Arquitetura e Tici Andrade Arquitetura (categoria nova "Escritórios de arquitetura"), Artefacto e EletroMax Caxias (fornecedores). Sem logos: aparecem os nomes. Grade ajustada (2 grupos lado a lado, células ocupando a largura).
- Verificação: tsc e lint limpos; build com site ligado; rotas 200, `/arquitetura` 308 → `/#arquitetura`, sitemap com 10 URLs, formulário sem a opção; capturas 1440 e 390 sem rolagem lateral. Pendências: 17 → 13. Build normal refeito.

### 12/12/2026 — Fase 2 (case Magari preenchido)
- Dados do Rodrigo: 306,93 m², Icaraí (Niterói); retrofit completo de prédio antigo para restaurante com cozinha industrial; projeto da **Balsa Arquitetura**; obra de 01/05/2026 a 07/12/2026 com entrega prevista em 01/12/2026 → prazo previsto **214 dias**, realizado **220 dias** (6 dias de atraso, mostrado como está); **0% de aditivos**.
- Textos escritos a partir do que ele mandou (frase de abertura, escopo, desafio, solução), sem acrescentar fato. Campo novo `projetoArquitetura` no case (linha "Projeto de arquitetura" na ficha).
- Depoimento do Leonardo (sócio) no case e na home, com ajustes só de escrita ("obra" que faltava, crase, pontuação): **precisa da aprovação dele nesta versão**, junto com a autorização escrita do Magari.
- Layout: números de "Em números" alinhados pelo topo (`justify-end` na coluna invertida); depoimento único na home ocupa uma coluna larga em vez de meia grade.
- Fotos do Magari: o Rodrigo pediu as do fotógrafo profissional; as dele não entram. Seguem pendentes.
- Verificação: tsc e lint limpos; build com site ligado e capturas 1440 e 390 do case e da home, sem rolagem lateral. Pendências: 13 → 4. Build normal refeito.

### 12/12/2026 — Fase 2 (fotos do Magari)
- 72 fotos do celular do Rodrigo em `/MAGARI` (15/06 a 08/12/2026, todas verticais; as do restaurante pronto, 064–069, só 960×1280). Pasta posta no `.gitignore` (190 MB de originais).
- Escolhidas pela data e pelo conteúdo: capa = fachada pronta (070, recorte horizontal `center 60%`); antes = fachada antiga (022), demolição (003), parede de tijolos revelada (072); durante = cozinha revestida (038), forno de pizza (051, `center 75%`), pendentes no pé-direito duplo (061), forro em relevo (034), cobertura de vidro (058), piso (037); depois = salão (066), parede de tijolos mantida (067), pendentes (064), bar (068), mezanino (069). Pares contados: fachada 022→070 e tijolos 072→067. Evitadas fotos com rosto em destaque.
- Exportadas para `/public/site/obras/magari/` com sharp: girar pela orientação, lado maior 2000 px (capa 2400×3200), qualidade 78–80, **sem metadados** (o EXIF do iPhone pode ter localização). 4,9 MB no total.
- `Galeria` passou a respeitar `posicao` de cada foto. Removida a pendência `FOTOS.painel`: a foto não aparece em nenhuma página desde a revisão 2.04d e travava a publicação à toa.
- Provisórias: quando chegarem as do fotógrafo profissional, trocar capa e "depois" (e pôr `creditoFotos`).
- Verificação: tsc, lint e prettier; build com site ligado; capturas da capa (1440 e 390), galeria e bloco do case na home, sem rolagem lateral. Pendências: 4 → 1. Build normal refeito.

### 12/12/2026 — Fase 2 (autorização do Magari)
- Leonardo (sócio) autorizou por WhatsApp o uso total em marketing do nome e das fotos do Magari. O print fica guardado com o Rodrigo; a origem está anotada em `cases.ts`.
- O campo `autorizacao` saiu do tipo `Case` e da página do case (edição feita fora desta sessão); conferida e mantida. Removido o import de `PENDENTE` que ficou sem uso.
- Verificação: tsc, lint; check-placeholders **sem pendências**; build com `SITE_PUBLICO=1` passou; `/`, `/obras`, `/obras/magari-cucina`, `/sobre`, `/contato`, `/reformas` e `/sitemap.xml` respondem 200. Build normal refeito.
- Site pronto para ligar. Ligar `SITE_PUBLICO` só com o OK do Rodrigo, junto com o domínio (3.02/3.03).

### 13/12/2026 — Fase 3 (3.02, conferência do DNS)
- Cloudflare: zona Active (NS `aliza`/`eugene.ns.cloudflare.com`), código EPP enviado; transferência pendente até o Wix liberar (até 7 dias; aprovar a saída no Wix acelera).
- DNS público (1.1.1.1): MX Zoho 10/20/50, SPF, DKIM `zmail._domainkey` e verificações Zoho e Google respondendo. **E-mail preservado.**
- A raiz e `www` respondem com IPs da Cloudflare (proxy laranja, o guia pedia nuvem cinza). O site do Wix está fora do ar: 404 "ConnectYourDomain Error | Wix.com" nos dois endereços.
- Código: `origin/obra-aberta/fase-1` 13 commits à frente da `main`, nenhum atrás (fast-forward); migrações da branch até a 0039 aplicadas. `tyroneng.vercel.app` ainda não tem o site (fotos 404).
- Recomendado lançar já (3.03) em vez de religar o Wix.

### 13/12/2026 — Decisão: tudo na Cloudflare
- Rodrigo: "Não vai ter mais nada pela Vercel. Agora tudo é Cloudflare." Guia do domínio (passo 8), zone file, plano e `/privacidade` (hospedagem: Cloudflare) atualizados. Novo item 3.06 com a proposta de migração.
- Levantamento do que depende da Vercel: `vercel.json` (2 crons diários: `/api/monitoramento-pncp` às 10h UTC e `/api/coletas-complementares` às 11h UTC, com `CRON_SECRET`); `maxDuration = 300` em 3 rotas; `.vercel/` (só vínculo local). Sem pacotes `@vercel/*`. `after()` no formulário de contato; `node:crypto` em 2 arquivos (suportado com `nodejs_compat`). `src/services/propostaPDF.ts` chama Python, mas não é importado por nada.
- A Vercel antiga continua rodando o sistema e os crons até a virada: não apagar `vercel.json` antes.

### 13/12/2026 — Fase 3 (3.06, migração para a Cloudflare: código)
- OpenNext 1.21.0 exige Next ≥ 16.4.5: Next 16.2.1 → **16.4.6** (versão exata). `eslint-config-next` mantido em 16.2.1 e lockfile refeito a partir da base: só entram os pacotes novos; `eslint-plugin-react-hooks` em 7.0.1. A 7.1.1 transformava em erro 13 padrões antigos do admin (`set-state-in-effect`).
- Novos: `wrangler.jsonc` (Worker `tyron`, `nodejs_compat`, Images, crons `0 10`/`0 11` UTC, `cpu_ms` 300000, Smart Placement, logs), `worker.ts` (fetch do OpenNext + `scheduled` que chama `/api/monitoramento-pncp` e `/api/coletas-complementares` com `Bearer CRON_SECRET`), `open-next.config.ts` (cache estático: o app não usa revalidação), scripts `cf:*`, `.gitignore` e ESLint ignorando `.open-next`/`.wrangler`, `tsconfig` excluindo `worker.ts`. Guia do painel: `docs/cloudflare/publicacao.md`.
- Ambiente de teste: Node 24.17 no Ubuntu (WSL), cópia do projeto em `~/tyron` (branch local `cloudflare/migracao`). O OpenNext não garante build no Windows.
- Testes no Worker local (`wrangler dev`):
  - **`proxy.ts` funciona** (suporte experimental do OpenNext): `/admin` → login; site desligado → `/` vai para `/admin`, páginas 404; site ligado (`SITE_PUBLICO` lido em tempo de execução no proxy) → 13 páginas 200.
  - Redirecionamentos do Wix 308, inclusive o acentuado (codificado como o navegador envia); Chácara/investimento 404.
  - robots e sitemap; imagens de compartilhamento 200; `/_next/image` entrega WebP.
  - Formulário de contato: ação no servidor valida e marca os campos (enviado vazio, sem gravar nada).
  - `__scheduled`: `0 10` → rota do PNCP passa pelo segredo e para em 503 "credencial indisponível" (sem chave de serviço no teste, nada gravado); `0 11` → rota complementar passa e para em "supabaseKey is required"; outro horário → "Agendamento sem rota".
- Tamanho: 15,6 MB, **3,57 MB compactado**, acima dos 3 MB do plano gratuito: Workers Paid obrigatório.
- Windows: `tsc` e ESLint sem erros em `src`; `npm run build` com Next 16.4.6 passou.
- Não testado: admin logado (exige o login do Rodrigo), PDFs, envio real do formulário, coletas com a chave de serviço. Ficam para o teste no endereço `*.workers.dev`.
- Coletas: até desligar a Vercel, rodam nos dois lados; o executor abre uma execução por fonte e dia, então a segunda chamada não duplica.

### 13/12/2026 — Fase 3 (3.06, Worker publicado na Cloudflare)
- Rodrigo criou o Worker `tyron` (GitHub, Workers Paid, variáveis de build e do Worker, branch `obra-aberta/fase-1`). Os 2 builds anteriores falharam porque a `main` ainda não tem o OpenNext.
- Commit `20d8a8a`: `keep_vars: true` no `wrangler.jsonc` (sem isso, cada deploy apagaria as variáveis de texto do painel) e guia revisto. Build e deploy pelo GitHub: **sucesso** (o commit seguinte, `a9111b2`, também).
- Conferido no painel depois do deploy: as 10 variáveis continuam lá; ligações IMAGES e WORKER_SELF_REFERENCE criadas; crons 10:00 e 11:00 UTC; Smart Placement; logs ligados.
- No `workers.dev`: `/` → `/admin` → login (200, sem erro no console, URL do Supabase embutida no build); páginas do site 404 (`SITE_PUBLICO=0`); APIs das coletas 401 sem o segredo; arquivos e `/_next/image` 200.
- Pendente: Rodrigo acrescentar `https://tyron.tyronengenharia.workers.dev` no Supabase (Authentication → URL Configuration) e testar login, admin, PDFs e pedido; acompanhar a coleta de 14/12 nos logs do Worker. Cada envio para `obra-aberta/fase-1` agora publica o Worker.

### 14/12/2026 — Fase 4 (4.01–4.06, 4.07 parcial): painel do cliente
- **Feito:** migration `0048` (+ `.down`); entrada sem senha (`/painel/entrar`, código de 6 dígitos ou link, `/painel/auth/confirmar`, sair); `proxy.ts` protege `/painel/**`; aplicativo instalável (manifesto, 4 ícones em `public/painel/`, cor de tema, sugestão de instalação para Android e iPhone); telas Início, Cronograma, Diário, Financeiro, Documentos e Decisões (`src/app/painel/**`, `src/components/painel/**`, `src/lib/painel/**`); aba "Obra Aberta" no admin (`src/components/obras/obra-aberta/ObraAbertaTab.tsx`) com convite por e-mail (`/api/painel/convite`, Resend); guia `docs/painel/email-de-acesso.md`.
- **Decisões:** o cliente nunca lê tabela; tudo passa por funções `painel_*` (security definer) que devolvem só campos liberados. Motivo: `planilha_itens` guarda venda e custo na mesma tabela, e RLS filtra linha, não coluna. O cliente não vê custo, BDI, margem, fornecedor, compras, contas, empréstimos, riscos, observações e ocorrências do diário, nem nomes da equipe. Contratado = venda + aditivos fechados; Medido = boletins aprovados + pagos; Pago = boletins pagos. Decisão só muda de status por `painel_decidir` (trava no banco); decidida fica imutável e não pode ser apagada. Diário visível por padrão, documentos ocultos por padrão. 1.5.02b resolvido na 0048: as 6 RPCs de planilha/medição passam a exigir equipe.
- **Testes:** `scripts/testes-painel/teste-0048.mjs` (PGlite, Postgres embutido com esquema simulado): **50/50 OK**. Cobre idempotência, bloqueio das 6 RPCs para cliente, limite de pedidos de código, RLS, ausência de custo no retorno, totais, filtros de visibilidade, acesso cruzado entre obras, regras de decisão, painel desligado e down → up. `tsc` limpo; ESLint limpo nos arquivos novos; `npm run build` OK com todas as rotas `/painel`.
- **Navegador:** com uma obra de demonstração temporária (já removida), conferidas todas as telas no computador e no celular (375 px, sem rolagem lateral), galeria (setas, Esc), confirmação de decisão (fechada sem enviar), manifesto, tela de entrada (aviso de link vencido) e redirecionamento sem sessão (307 para `/painel/entrar?next=`). Sem a 0048, o painel mostra "em manutenção" e a aba do admin mostra o aviso para aplicar a migration.
- **Erros corrigidos:** pacote `server-only` ausente (import removido); função passada de componente de servidor para a galeria (trocada por texto pronto); avisos `set-state-in-effect`; ajustes visuais (linhas das medições, títulos de seção, rótulo "hoje" sobre os meses, rótulos longos no celular).
- **Pendências:** Rodrigo aplicar 0048 e configurar o e-mail (guia); depois 4.07 com um cliente de teste. Fase 5 (envio de fotos pelo sistema, avisos por e-mail, entrega, convites pelo titular, arquivos privados) só depois do uso real. Próximo ID: **4.07**.

### 14/12/2026 — Fase 4 (correção: documentos da obra, migration 0051)
- **Sintoma (Rodrigo):** depois de aplicar a 0048, a aba "Obra Aberta" continuava em "Painel do cliente ainda não instalado no banco".
- **Causa:** no banco real, `public.documentos` é a tabela dos documentos **gerais** da empresa (`id, nome, arquivo_url, descricao, status, user_id, created_at`, sem `obra_id`). Os documentos de cada obra ficam em `public.documentos_obras` (`obra_id, nome, tipo, url, descricao, tamanho_kb, data_upload, created_at`). A aba pedia `documentos.tipo` (42703) e eu tratava qualquer 42703 como "migration faltando". A `painel_obra` também falhava ao rodar (`d.obra_id` inexistente), então o painel do cliente ficaria "em manutenção". Conferido direto na API do banco (colunas sondadas com a chave pública, sem ler dados).
- **Achado antigo, corrigido junto:** a aba "Docs & Contratos" da obra (`src/services/equipeService.ts`) também usava `documentos`; nunca conseguiu gravar nem listar. Agora usa `documentos_obras`.
- **Correção:** `0051_obra_aberta_documentos.sql` (+ `.down`): cria `documentos_obras.visivel_cliente` (padrão não), remove `documentos.visivel_cliente` (criada por engano), recria `painel_obra` lendo `documentos_obras`. A aba só mostra o aviso de migration para as tabelas do painel e a coluna `visivel_cliente`, dizendo qual arquivo aplicar; outros erros viram mensagem de erro com o código.
- **Testes:** PGlite com o esquema real dos dois documentos: **55/55 OK** (inclui: só com a 0048, `painel_obra` falha com 42703; com a 0051, funciona; down e up). `tsc`, ESLint e build OK. No sistema local contra o banco real: a aba agora pede a 0051; "Docs & Contratos" abre sem erro.
- **Pendente:** Rodrigo aplicar a 0051. Próximo ID continua **4.07**.

### 14/12/2026 — Fase 4 (correção: primeiro acesso do cliente)
- **Sintoma (Rodrigo):** e-mail de teste cadastrado numa obra, tela "Não conseguimos enviar o código agora".
- **Causa:** reproduzido com a mesma chamada ao Supabase Auth: `422 signup_disabled` ("Signups not allowed for this instance"). O projeto tem o cadastro público desligado, e o primeiro pedido de código precisava criar o usuário. `painel_email_autorizado` respondeu `true`, então a 0048 e a 0051 estavam certas.
- **Decisão:** manter o cadastro público desligado. Ligar deixaria qualquer pessoa criar conta. A conta do cliente passa a ser criada pelo servidor (`src/lib/painel/contaCliente.ts`, chave de serviço) só depois de o e-mail ser autorizado; depois o envio é repetido com `shouldCreateUser: false`. Trava extra: se o banco criar o perfil da conta nova com papel de equipe, a conta é desfeita. Conferido: o `/admin` trata usuário sem perfil como "viewer" e o barra.
- **Testes:** `tsc`, ESLint e build OK. Não testado de ponta a ponta: o `.env.local` não tem `SUPABASE_SERVICE_ROLE_KEY`; o teste real é no Worker, que tem a chave. Guia atualizado (passo 0 e diagnóstico pelos logs do Worker).
- **Pendente:** publicar no Worker e repetir o pedido de código. Se o e-mail de teste não for membro da equipe no Supabase, o envio só funciona depois do SMTP próprio (passo 2 do guia). Próximo ID: **4.07**.

### 14/12/2026 — Fase 4 (4.07) e Fase 5 (5.01): fotos do diário pelo sistema
- **4.07:** Rodrigo entrou no painel como cliente. A equipe conferiu a obra real "Obra Projeto - Caxias": o contratado do painel (R$ 476.300) é a soma das 7 etapas da venda; medições, aditivos e decisões vazios, como no banco. A obra não tem etapas no cronograma, e o Início dizia "Nenhuma etapa em andamento" ao lado de "Todas as etapas já começaram", com o selo "No prazo". **Correção:** novo estado "Em planejamento" (nenhuma etapa com datas) e textos coerentes no Início e no Cronograma (`calculos.ts`, `ui.tsx`, páginas). Conferido no navegador.
- **5.01, decisões:** bucket **privado** novo `obra-fotos`, em vez do "diario de obra", que é público e não é usado pelo código: foto da casa do cliente não fica em URL pública. Caminho `<obra>/<diário>/<id>.jpg` mais a prévia `<id>-p.jpg`. O navegador reduz a foto para até 2048 px (JPEG 82%) e a prévia para 640 px (72%); regravar pelo canvas apaga os metadados, inclusive o GPS. As fotos são servidas por `/api/obra-foto/<caminho>`, que gera URL assinada com a sessão de quem pede; a policy do Storage decide (equipe vê tudo; cliente vê só foto de diário liberado da obra dele, com o painel ligado). As listas baixam só a prévia. O espaço usado e a limpeza de fotos soltas ficam na aba Obra Aberta (decisão de 14/12: guardar só o que foi pedido, com espaço visível e limpeza). Fotos antigas por link continuam valendo (só https).
- **Arquivos:** `0054_obra_fotos.sql` (+ `.down`, que não apaga arquivos), `src/lib/obraFotos.ts`, `src/app/api/obra-foto/[...caminho]/route.ts`, `DiarioTab.tsx` (enviar várias fotos com progresso, legenda por foto, "colar link" como alternativa; cancelar apaga o que foi enviado e não salvo; salvar apaga as removidas; excluir o diário apaga as fotos dele; o PDF do RDO usa a prévia), `ObraAbertaTab.tsx` (bloco "Fotos guardadas"), galeria do painel com a prévia.
- **Testes:** PGlite com o Storage simulado, **67/67 OK**. Cobre: cliente não envia nem altera arquivo; cliente lê só fotos do diário liberado da obra dele; e-mail sem acesso não lê nada; painel desligado bloqueia; `painel_obra` devolve `/api/obra-foto` com a prévia e descarta caminho de outra obra, de outro diário ou com `..`; uso e fotos soltas (fora a última hora); down e up. `tsc`, ESLint (só avisos antigos do `DiarioTab`) e build OK. Navegador, contra o banco real sem a 0054: a aba mostra o aviso da 0054 no bloco de fotos; o modal do RDO tem "+ Enviar fotos"; a rota responde 404 a caminho inexistente e a `../`.
- **Não testado:** envio real (depende da 0054) e o comportamento com foto HEIC de iPhone no Chrome do Windows (o código avisa "formato não suportado"; o iPhone costuma converter para JPEG ao enviar).
- **Pendente:** Rodrigo aplicar a 0054 e testar o envio. Próximo ID: **5.02**.

### 14/12/2026 — Fase 5 (5.02): avisos ao cliente por e-mail
- **Decisões:** fila no banco (`obra_avisos`) alimentada por gatilhos em `diarios_obra` (liberado), `medicao_boletins` (aprovado, pago) e `obra_decisoes` (nova). Gatilho no banco em vez de chamada na tela, para valer por qualquer caminho que grave. Só entra na fila com o painel ligado: ligar o painel não dispara o passado. Decisão é urgente (sai na hora seguinte); o resto vai num resumo às 19h, para não lotar a caixa do cliente. O conteúdo é relido na hora do envio: diário escondido e decisão já respondida saem. Recebe quem tem acesso ativo, não desligou e já foi convidado ou já entrou. O cliente desliga em "Avisos" (novo link no topo do painel, página `/painel/obra/<id>/conta`); o e-mail traz o link e o cabeçalho `List-Unsubscribe`. Se nenhum e-mail sair (Resend fora), os avisos ficam na fila para a próxima hora. Um erro nos gatilhos nunca impede salvar o diário, a medição ou a decisão.
- **Arquivos:** `0055_obra_avisos.sql` (+ `.down`), `src/lib/painel/avisos.ts` (modelo do e-mail, HTML + texto), `src/app/api/painel/avisos/route.ts` (GET do cron com `CRON_SECRET`; POST da equipe), `worker.ts` e `wrangler.jsonc` (cron `0 * * * *`), página e ação `conta`, link "Avisos" no cabeçalho, bloco "Avisos por e-mail" na aba Obra Aberta (fila, último envio, quem recebe, quem desligou, "Enviar agora"). Guia: passo 7.
- **Testes:** PGlite **87/87 OK**. Cobre: só entra na fila com o painel ligado; diário escondido não entra e entra quando é liberado; medição aprovada e paga; urgência só com decisão; resumo com serviços, fotos e valores; destinatários (só quem entrou ou foi convidado; quem desligou sai); decisão respondida sai do e-mail; marcar; cliente não lê a fila nem chama o envio; preferência (cliente liga e desliga; equipe recebe nulo; e-mail sem acesso não muda nada); down e up. `tsc`, ESLint e build OK. Prévia do e-mail (HTML e texto) gerada com dados de exemplo e conferida no navegador. Navegador, contra o banco real sem a 0055: a rota do cron responde 401 sem o segredo ou com segredo errado; a página "Avisos" e o link no topo aparecem, inclusive no celular (375 px, sem rolagem lateral; área de toque dos ícones aumentada para 44 px); a aba pede a 0055.
- **Não testado:** envio real pelo Resend (depende do domínio verificado e da 0055) e o cron no Worker (depende do deploy).
- **Numeração:** a Central de Licitações, em paralelo, também criou `0051_*` e `0054_*`. Os pares não se tocam e a aplicação é manual, então a repetição não quebra nada, mas é bom combinar a numeração entre os dois trabalhos.
- Próximo ID: **5.03**.

### 14/12/2026 — Fase 5 (5.03): entrega da obra no painel
- **O que o site promete:** "vistoria final com você, termo de entrega, garantias e manual de uso e manutenção" (`/como-funciona`, `servicos.ts`). Agora tudo isso existe no painel.
- **Decisões:**
  - Três tabelas na `0056_obra_entrega.sql`: `obra_entrega` (1 por obra: situação preparando/vistoria/entregue, datas, mensagem, termo e manual em PDF opcionais, publicação, recebimento), `obra_vistoria_pendencias` e `obra_entrega_sistemas` (por sistema da casa: cuidados de uso, garantias e manutenções em listas jsonb validadas por check).
  - O cliente lê só por `painel_entrega`. Em "preparando" o cliente não vê nada; a equipe vê tudo como prévia.
  - **Prazos de garantia:** a busca mostrou que o Anexo D da NBR 15575 foi substituído pela ABNT NBR 17170:2022, cuja tabela é paga e não foi conferida item a item. Por isso o "Modelo Tyron" (`src/lib/entregaModelo.ts`, 8 sistemas) traz prazos como **sugestão**, e garantias e manual só aparecem para o cliente depois que a equipe marca "Conferi os prazos com o contrato e a NBR 17170" e publica. A única regra fixa citada ao cliente é a do Código Civil, art. 618 (5 anos de solidez e segurança).
  - **Recebimento:** o titular (quem tem `pode_aprovar`) confirma no painel por `painel_entrega_receber`. Ficam gravados quem, quando, o comentário e as pendências abertas como ressalvas (cópia fixa). Uma trava no banco impede a equipe de gravar ou mudar o recebimento e impede mudar a situação ou a data depois dele; a linha não pode ser apagada.
  - **Termo:** gerado pelo painel (`/painel/obra/<id>/entrega/termo`) com contratada, responsável técnico, contratante, obra, contrato, datas, ressalvas, prazos e o registro do recebimento eletrônico (ou linhas de assinatura, antes dele). Botão "Imprimir ou salvar PDF"; na impressão, cabeçalho, navegação e rodapé do painel somem. O PDF assinado continua opcional (escolhido entre os documentos da obra).
  - **Painel:** página Entrega com recebimento, mensagem da equipe, pendências com barra de progresso, garantias com data de vencimento e prazo restante, calendário das 6 próximas manutenções (contadas da entrega) e o manual por sistema. Item "Entrega" na navegação: no computador entra no fim; no celular toma o lugar do Cronograma. Cartão na tela inicial ("Obra entregue: confirme o recebimento" ou "Vistoria final · N pendências abertas").
  - **Sistema:** aba nova **Entrega** na obra: situação e datas, mensagem, termo e manual em PDF (avisa se o documento está escondido do cliente), pendências (adicionar, resolver, reabrir, excluir), sistemas (modal com garantias e manutenções, "Usar modelo Tyron") e publicação. `/admin/obras/<id>?aba=entrega` abre direto na aba.
- **Testes:** PGlite **128/128 OK** (41 novos da 0056): sem linha ou em "preparando" o cliente recebe nulo e a equipe vê; intruso e anon barrados; cliente não lê nem grava as tabelas; "entregue" exige data; validação das listas (0 meses, meses quebrados, responsável inválido, lista que não é array); pendências na vistoria; garantias e manual só depois de publicados (equipe vê antes); termo escondido e documento de outra obra não aparecem; recebimento recusado antes da entrega e para quem não decide; comentário longo recusado; recebimento grava 1 ressalva; não confirma duas vezes; depois dele data, situação e recebimento não mudam e a linha não é apagada; mensagem ainda muda; ressalvas não mudam quando a pendência é resolvida; painel desligado barra; down e up. Cálculos de data **13/13 OK** (31/jan + 1 mês, ano bissexto, ciclos de manutenção, último dia da garantia). `tsc`, ESLint e build OK.
- **Navegador:** contra o banco real sem a 0056: a aba Entrega pede a migration; o painel mostra "A entrega ainda não começou" e o termo "fica pronto na entrega"; sem item Entrega na navegação. Com dados de exemplo (troca temporária na leitura, já desfeita e conferida no build): página completa no computador e no celular (375 px, sem rolagem lateral), navegação com Entrega, cartão da tela inicial, termo, diálogo de recebimento e a mensagem de erro quando o banco recusa. Ajustes feitos no teste: cartões do manual alinhados ao topo e seta para baixo, datas de garantia alinhadas no celular, concordância do texto de ressalvas.
- **Não testado:** a aba Entrega preenchida e o recebimento de ponta a ponta no banco real (dependem da 0056).
- **Ideias para depois:** aviso por e-mail quando a obra for entregue e lembrete de manutenção e de garantia perto do vencimento (reaproveitando a fila da 0055).
- Próximo ID: **5.04**.

### 14/12/2026 — Fase 5 (5.04): o titular convida e remove pessoas
- **Antes:** só a equipe incluía pessoas (aba Obra Aberta). Agora o titular faz isso sozinho pelo painel, em **Conta** (a página Avisos virou "Sua conta": avisos por e-mail e "Quem acompanha a obra"). O link no topo do painel passou de "Avisos" para "Conta"; na tela inicial o titular vê "Convidar" ao lado de "Quem acompanha esta obra".
- **Decisões:**
  - **Quem convida:** só o titular com acesso ativo e painel ligado (`painel_titular`, interna). A equipe vê a lista em prévia, sem botões, e continua gerenciando pela aba Obra Aberta.
  - **Quem o titular convida não decide.** Entra como Família, Arquitetura ou Convidado, sempre com `pode_aprovar = false`. Só a equipe dá o poder de decidir. Por isso o titular não pode remover outro titular nem quem decide (só a equipe).
  - **Remover não apaga:** marca `ativo = false`, `removido_em` e `removido_por`. Convidar de novo o mesmo e-mail reativa a linha (sem poder de decidir, com o titular como quem convidou).
  - **Limites contra abuso** (tabela `bastidores.painel_convites`, fora do alcance do cliente): até 12 pessoas além do titular; até 3 convites por pessoa e 15 por obra por dia.
  - **E-mail:** modelo único em `src/lib/painel/emailConvite.ts`, usado pela equipe (`/api/painel/convite`) e pelo titular. Quando o titular convida, o assunto é "Ana Souza convidou você para acompanhar Casa Joá". Se o e-mail não sai (Resend sem chave ou recusado), a pessoa já tem acesso e o titular vê como orientá-la a entrar.
  - **Sistema:** na aba Obra Aberta, cada pessoa mostra "convidado por …" e, se saiu, "removido pelo titular em …". A leitura desses campos é separada e tolera a falta da 0057.
- **Testes:** PGlite **166/166 OK** (38 novos da 0057): só o titular lista, convida, reenvia e remove; arquiteta, intruso e anon barrados; equipe só lista; e-mail normalizado; nome curto, papel inválido e e-mail repetido recusados; limite de 12; convidado entra sem decidir; remover titular ou quem decide recusado; remover duas vezes recusado; removido perde o painel na hora; reconvidar reativa; limite de envios por pessoa e por obra; dados do convite com o nome da obra e de quem convidou; down e up. E-mail de convite **5/5 OK** (assunto, nomes com `<` e aspas escapados no HTML, texto conforme quem convida, convite da equipe igual ao de antes, link). `tsc` e ESLint OK nos arquivos do painel.
- **Navegador** (servidor de desenvolvimento, porque o build de produção hoje para no erro de tipo do arquivo de licitações citado no ponto de retomada): sem a 0057, a equipe vê "depois da migration 0057, o titular convida…". Com dados de exemplo (troca temporária, já desfeita): lista com situação de cada pessoa (último acesso, convite enviado, ainda não enviado), "convidado por Ana", botões Reenviar ou Enviar e Remover só onde cabe; formulário de convite; o erro do banco aparece na linha ou no formulário, sem perder o que foi digitado (ajuste feito no teste); celular 375 px sem rolagem lateral.
- **Não testado:** convite e remoção de ponta a ponta no banco real e o e-mail chegando (dependem da 0057 e do Resend).
- Próximo ID: **5.05** (depende de 1.5.03) ou **5.06**.

### 15/12/2026 — Fase 5 (5.06): notificações no celular
- **O que mudou:** quem instalou o Obra Aberta recebe notificação no celular de decisão nova, registro no diário, medição aprovada e pagamento. Liga em **Conta → Avisos → Ligar notificações**; no app instalado aparece também um convite discreto ("Saiba na hora"), só depois da sugestão de instalar e só enquanto o navegador ainda não perguntou.
- **Decisões:**
  - **Sem biblioteca externa.** A `web-push` usa partes do Node que o Worker da Cloudflare não tem. A criptografia (RFC 8291, aes128gcm) e a assinatura do servidor (VAPID, RFC 8292, JWT ES256) foram escritas com Web Crypto em `src/lib/painel/webpush.ts`. A cifra sai **idêntica, byte a byte, ao exemplo do apêndice A da RFC 8291**.
  - **Mesma fila do e-mail, com controle próprio** (`push_enviado_em` em `obra_avisos`). O push sai de hora em hora, sem esperar o resumo das 19h, **só das 8h às 21h** de Brasília. Aplicar a 0060 não dispara o passado, e aviso com mais de 3 dias não vai.
  - **A notificação mostra só o assunto**, sem valores (a tela bloqueada pode ser vista por outros). Tocar abre a página certa. Cada lote tem etiqueta própria, então uma decisão não some quando chega um diário depois. Decisão fica 3 dias no serviço de push (para celular desligado); o resto, 1 dia.
  - **Aparelhos** (`painel_push`): um por endpoint, ligado ao e-mail de quem acompanha a obra, até 10 por pessoa. Só aceitamos endpoints dos serviços conhecidos (Google, Mozilla, Apple e Microsoft), para o servidor nunca postar num endereço qualquer. O aparelho que o serviço diz não existir é apagado, assim como o que falha 5 vezes seguidas. Quem perde o acesso deixa de receber na hora.
  - **iPhone:** o push só existe no app instalado (iOS 16.4+). Pelo Safari, o painel explica como instalar.
  - **Service worker** `public/painel/sw.js`, só para notificações (não guarda páginas no aparelho). Escopo `/painel/`; o proxy deixa buscar sem login.
  - **Sistema:** a aba Obra Aberta mostra "notificação em iPhone · app" (ou o aparelho) por pessoa. **Enviar agora** também manda as notificações, respeitando o horário.
  - **Chaves:** `scripts/gerar-chaves-push.mjs` gera o par VAPID. O `.env.local` já tem um par só para testes locais; produção precisa de um par próprio gravado como segredo no Worker (guia, seção 8).
- **Testes:**
  - PGlite **205/205 OK** (39 novos da 0060). Cobrem:
    - acesso: intruso e anon barrados; endpoint fora dos serviços, sem https ou com chave inválida recusado; cliente não lê nem altera a tabela;
    - aparelhos: Google, Apple, Mozilla e Microsoft aceitos; reinscrever não duplica; limite de 10; aparelho que troca de dono; teste limitado a um a cada 30 s; só o dono desliga;
    - fila: aplicar não dispara o passado; avisos depois entram; texto sem aviso velho nem decisão já respondida; quem perdeu o acesso não recebe; marcar não mexe na fila do e-mail;
    - resultado do envio: entregue, aparelho que sumiu, 5 falhas;
    - painel desligado barra; down e up.
  - Web Push **24/24 OK** (`scripts/testes-painel/teste-webpush.ts`):
    - exemplo da RFC 8291 idêntico;
    - ida e volta aberta por `node:crypto`, implementação independente;
    - sal e chave novos a cada envio;
    - JWT VAPID conferido com a chave pública;
    - cabeçalhos do envio; 404/410 = apagar; 500/429/rede = falha;
    - textos (sem valores em reais, título longo cortado);
    - horário 8h–21h.
  - `tsc`, ESLint e build OK.
- **Navegador:** `/painel/sw.js` e o ícone da barra abrem sem login; a rota pede login (401), e sem a 0060 responde "ainda não disponível" (501); o cron sem segredo dá 401. O service worker instala, ativa e controla `/painel/` (foi removido depois do teste). Conta mostra a prévia da equipe; na visão do cliente (troca temporária, desfeita e recompilada), o estado "bloqueadas" com a explicação, porque o navegador interno bloqueia notificações.
- **Não testado:** a entrega real num celular (o navegador interno não tem serviço de push). Depende da 0060 e das chaves no Worker; o teste é ligar em Conta e esperar a notificação "Tudo certo…".
- Próximo ID: **5.05** (depende de 1.5.03).

### 15/12/2026 — Fase 1.5 (1.5.03): arquivos sensíveis em bucket privado
- **Antes:** `comprovantes`, `documentos`, `acervo` e `receipts` eram buckets públicos. Quem tivesse o link de um comprovante de pagamento ou de um documento (e-mail encaminhado, print, histórico) abria para sempre, sem login. Escrever já era só da equipe desde a 0028.
- **Decisões:**
  - **Rota em vez de URL pública:** o banco passa a guardar `/api/arquivo/<bucket>/<caminho>`. A rota confere a sessão e redireciona para uma URL assinada de 5 minutos; a policy do Storage decide quem lê (hoje, só a equipe, `equipe_arquivos` da 0028). Sem sessão, sem permissão ou arquivo inexistente → 404, sem dizer qual. `?baixar=1` força o download. É o mesmo desenho das fotos do diário (5.01).
  - **As telas não mudam:** a migration converte os links já gravados, e os uploads novos (`bancoService`, `custoRealPagamentoService`, `emprestimoService`, `medicaoService`, `acervoService`, `upload.ts`) gravam o link da rota (`src/lib/arquivos.ts`). Comprovantes, anexos, acervo e avatares continuam abrindo pelo mesmo campo.
  - **Conversão genérica e segura:** a 0061 percorre todas as colunas de texto e JSON das tabelas do schema public, porque o banco real tem colunas de link que o repositório não descreve todas. Em texto, só converte quando o campo inteiro é o link; em JSON, cada link. Links de fora (Google Drive) e textos que só citam um link ficam como estão. Durante a troca, os gatilhos da tabela ficam desligados (uma trava de auditoria barraria mudar uma linha fechada; o arquivo é o mesmo), e depois são religados só os que estavam ligados. A migration lista, por coluna, quantos links mudaram.
  - **"diario de obra"** (sem uso no código) só fica privado se estiver vazio; com arquivos, continua público com aviso, porque foto antiga pode estar no painel do cliente.
  - **Ordem:** publicar o código antes de aplicar a 0061 (com o código antigo, o link convertido daria 404). Com o código novo e a 0061 ainda não aplicada, tudo funciona: a rota também serve bucket público.
  - **Reverter:** a down devolve os buckets a públicos; os links continuam pela rota (funcionam igual).
  - Documento da obra que tenha sido colado como link público do bucket `documentos` vira link da rota, só da equipe: o cliente deixa de abrir até a 5.05. Se a 0061 listar `documentos_obras.url`, é esse caso.
- **Testes:**
  - PGlite **21/21 OK** (`scripts/testes-painel/teste-0061.mjs`), cobrindo:
    - linha travada (paga) convertida, com a trava religada e barrando depois;
    - gatilho que já estava desligado continua desligado e não roda;
    - caminho com espaço; link de fora, vazio, já convertido e de outro bucket intactos; texto que cita link intacto;
    - varchar, jsonb e json; a view lê o link novo;
    - os quatro buckets privados; buckets já privados mantidos; "diario de obra" com arquivo público e vazio privado;
    - idempotente; down.
  - `tsc`, ESLint e build OK.
- **Navegador, sem login:** `/api/arquivo/...` → 404 com `no-store` para arquivo de comprovante, bucket fora da lista (obra-fotos, inventado) e caminho com `..`.
- **Não testado:** abrir um comprovante real logado como equipe (o navegador de teste estava sem sessão, e a senha não é digitada por mim). Testar depois do deploy, antes e depois da 0061.
- Próximo ID: **5.05**.

### 15/12/2026 — Fase 5 (5.05): documentos da obra enviados pelo sistema
- **Conferência da 1.5.03 com a sessão do Rodrigo:** um PDF real do acervo (89 KB) abriu pela rota nova (302 → URL assinada → 200 `application/pdf`); `?baixar=1` força o download. **Erro achado e corrigido:** o redirecionamento ficava 2 min no cache do navegador, e um pedido sem sessão logo depois ainda era redirecionado. Agora a resposta é `private, no-store`: cada abertura confere a sessão (sem sessão → 404, conferido na mesma URL logo depois).
- **Decisões:**
  - **Comprovantes** já ficaram privados na 1.5.03 (só equipe). A 5.05 cuida dos **documentos da obra**, os que o cliente vê.
  - **Bucket próprio `obra-documentos`**, privado: PDF, imagem, Word e Excel, até 20 MB. Caminho `<obra>/<documento>/<nome>` (nome sem acento nem espaço). O documento guarda o link da mesma rota `/api/arquivo` da 1.5.03, então não há rota nova.
  - **Quem lê:** a equipe lê tudo. O cliente lê só o arquivo **exato** para o qual aponta um documento liberado, de obra com painel ligado e acesso ativo. Esconder o documento ou desligar o painel corta na hora. Se o link de um documento for forjado para outro arquivo da mesma pasta, ou de outra obra, o cliente não abre.
  - **Envio:** registra o documento, envia o arquivo e grava o link; se algo falha no meio, desfaz tudo. Excluir o documento apaga o arquivo; se a remoção falhar, o arquivo aparece como "sem documento" para a limpeza.
  - **Espaço visível e limpeza** (decisão de 14/12): a aba Docs & Contratos mostra quanto a obra ocupa e um botão para liberar os arquivos sem documento (ignora a última hora, para não pegar envio em andamento).
  - **Painel do cliente:** `painel_obra` e `painel_entrega` aceitam também o arquivo da própria obra (regra única em `painel_link_documento_ok`), e a lista mostra "PDF · 812 KB". Link de outro bucket (ex.: comprovante convertido pela 0061) continua fora, e a aba Obra Aberta avisa "arquivo só da equipe: reenvie pela aba Docs & Contratos".
  - Os corpos de `painel_obra` (0054) e `painel_entrega` (0056) foram copiados por script, mudando só o filtro e o tamanho. A down devolve as versões anteriores.
  - Link colado passa a exigir `https://` (antes aceitava qualquer texto).
- **1.5.02b:** a caixa estava aberta, mas o trabalho já tinha sido feito na 0048; marcada com a explicação.
- **Testes:**
  - PGlite **228/228 OK** (`scripts/testes-painel/teste-0048.mjs`, agora com a 0062), 23 checagens novas:
    - quem envia e quem lê: a equipe envia; o cliente não envia nem apaga, e lê só o arquivo do documento liberado (não o escondido, o solto, outro arquivo da mesma pasta, nem um de outra obra); o intruso não lê nada;
    - o painel mostra o arquivo com tamanho e deixa fora o escondido, o link só da equipe, o de outra obra e o caminho com `..`; o link https continua aparecendo;
    - o termo da entrega pode ser arquivo, mas não link só da equipe;
    - esconder o documento corta o acesso na hora, e com o painel desligado o cliente não lê;
    - o uso soma só a obra, os soltos ignoram a última hora, e o cliente não consulta;
    - a regra do link recusa `javascript:`, vazio e `.`/`..`;
    - down e up de novo.
  - Funções de nome e de link: **14/14 OK** (acento, `..`, extensão maiúscula, links de outra obra e de outro bucket).
  - `tsc`, ESLint e build OK.
- **Navegador (sessão da equipe, sem gravar no banco):**
  - a aba Docs & Contratos mostra o aviso para aplicar a 0062;
  - no formulário (abas "Enviar arquivo" e "Colar link"), soltar `Contrato Assinado – Casa Joá (v2).pdf` preencheu o nome e o tipo Contrato;
  - `.exe` e um PDF de 21 MB foram recusados, mantendo o arquivo já escolhido;
  - a página Documentos do painel abre sem erro.
- **Não testado:** envio real (o bucket só existe depois da 0062) e a abertura pelo cliente. Testar depois de aplicar.
- Próximo: testes reais do Rodrigo; 4.08 com o OK dele; depois Fase 3 ou 7.x.

### 15/12/2026 — Fase 4 (4.08): "Área do cliente" ligada no site
- OK do Rodrigo ("Ligar 4.08"). `PAINEL_NO_AR = true` em `src/content/navegacao.ts`.
- **Decisão:** o link fica no menu (como já estava previsto) e também no rodapé, ao lado de Privacidade, onde o cliente procura o acesso. Não entrou no cabeçalho do computador, que segue só com "Pedir orçamento" e Menu: o site é para quem ainda não é cliente.
- O painel segue fora dos buscadores (`robots`: Disallow `/painel`).
- **Testes:**
  - build OK;
  - no navegador, o link aparece no menu e no rodapé;
  - `/painel` sem sessão leva a `/painel/entrar` (200).
- **Vale no ar** com o próximo deploy do Worker, e o site público continua atrás de `SITE_PUBLICO` (3.03).
- Próximo: testes reais do Rodrigo; depois Fase 3 (3.06 → 3.02/3.03) ou 7.x.

### 15/12/2026 — Fase 3: conferência do site no ar
- **Estado encontrado** (consultas públicas, sem login):
  - **domínio transferido**: RDAP com registrador Cloudflare, Inc., vencimento 22/01/2028 (a transferência soma 1 ano) e última mudança em 13/12;
  - NS `aliza`/`eugene.ns.cloudflare.com`; MX, SPF e as verificações Zoho e Google respondendo;
  - **site público já no ar** em `tyronengenharia.com`, `www` e `workers.dev`, servido pelo Worker (`x-opennext-cache`), com robots liberando o site e o sitemap do domínio. O plano ainda não registrava isso: 3.02 e 3.03 marcadas.
  - `check-placeholders`: nenhum dado pendente no site.
- **Novo:** `scripts/conferir-producao.mjs`. Faz só pedidos públicos e confere:
  - a raiz; o `www` levando à raiz; `http` → `https`; o HSTS;
  - robots e cada página do sitemap;
  - os 15 endereços do Wix (308 e destino exato), os 404 decididos e a página inexistente;
  - `/admin` e `/painel` pedindo login; `/api/arquivo` e a coleta fechados;
  - o MX da Zoho.
- **Resultado no domínio:** tudo OK, menos:
  - **o `www` servia o site duplicado (200)**. Corrigido no `next.config.ts`: 308 para `https://tyronengenharia.com/<caminho>` mantendo os parâmetros;
  - **`http://` abre sem ir para `https`**. É ajuste do painel: Rodrigo liga "Always Use HTTPS";
  - aviso: sem HSTS. Agora sai na raiz (1 ano, sem subdomínios, para não mexer no e-mail).
- **Também:** o `workers.dev` servia uma cópia indexável do site; agora leva `X-Robots-Tag: noindex, nofollow`.
- **Erro meu, corrigido:** a primeira versão do script acusou falha em `/arquitetura → /#arquitetura` porque descartava o `#`; o site estava certo.
- **Testes:** build OK. As regras estão no `routes-manifest`. No `next start` local, com o cabeçalho Host trocado:
  - `www` → 308 para a raiz, com caminho e `?x=1`;
  - HSTS só na raiz;
  - noindex só no `workers.dev`;
  - localhost sem os dois cabeçalhos;
  - os redirecionamentos do Wix intactos.
- **Pendente (Rodrigo):**
  - deploy (envio da branch);
  - Always Use HTTPS;
  - rodar o script de novo (meta: 0 falha) e o PageSpeed;
  - 3.04 Search Console: já existe um TXT `google-site-verification` no DNS; ver se a propriedade antiga serve e enviar `https://tyronengenharia.com/sitemap.xml`;
  - 3.05 Perfil da Empresa;
  - conferir as coletas nos logs do Worker antes de desligar a Vercel;
  - cancelar o plano do Wix.

### 15/12/2026 — 7.x (investidores): pesquisa antes de escrever
- **Página antiga:** o Wix está fora do ar e `/investimento` dá 404; o arquivo da Wayback Machine não pôde ser lido daqui. Não há texto antigo para aproveitar.
- **Regras (pesquisa pública; não é parecer jurídico):**
  - **Oferta pública:** a Resolução CVM 160/2022 trata como oferta pública o material publicitário dirigido ao público investidor em geral, por qualquer meio. Uma página aberta no site conta.
  - **Cotas de empreendimento:** a CVM trata a captação por cotas (inclusive de SCP) ligadas a empreendimentos imobiliários como **contrato de investimento coletivo**, que é valor mobiliário. Há processos sancionadores recentes de anúncios em sites (2024).
  - **Exige registro na CVM** ou uso de plataforma de crowdfunding autorizada (Resolução CVM 88; limites em revisão desde a Consulta SDM 05/2025). Sem isso, a oferta é irregular e pode configurar crime (Lei 7.492/1986, segundo artigo citado).
  - **Comprar imóvel para investir**, sozinho, não é contrato de investimento coletivo (voto do diretor Daniel Maeda, 2024).
- **Consequência:** a página **não pode** oferecer cotas, rentabilidade nem captar recursos do público. Formato a decidir com o Rodrigo antes de escrever.

### 15/12/2026 — 7.01 e 7.02: investidores
- **Decisão do Rodrigo:** quer captar capital (opção 2), quer também a página para quem constrói para investir, e quer construir com o caixa que a Tyron gerar.
- **7.01, página `/construcao-para-investidores`:**
  - é o 4º serviço (`src/content/servicos.ts`, mesmo modelo `PaginaServico`);
  - "Seu capital na obra, à vista o tempo todo." Inclui custo e prazo antes de decidir, orçamento por etapa, pagamento por medição, Obra Aberta e entrega documentada; destaque "Prazo é dinheiro"; cases residenciais e comerciais;
  - nota "Para deixar claro": a Tyron presta o serviço de construção; não capta recursos nem oferece participação em empreendimentos;
  - entrou no menu ("Para investidores"), na lista de serviços da home (04), no sitemap e nas rotas do site (`proxy.ts`), com imagem de compartilhamento própria;
  - o formulário não mudou: sem tipo novo, para não precisar de migration em `leads`.
- **7.02, estudo:** `docs/investimento/caminho-captacao.md`. Cobre:
  - o que nunca fazer (oferta pública irregular);
  - **motor A, caixa próprio:** SPE, patrimônio de afetação, RET, registro de incorporação;
  - **motor B, terceiros:** sócios conhecidos sem oferta pública → crowdfunding por plataforma autorizada (Resolução CVM 88: até R$ 20 mil por ano por investidor comum; teto de R$ 15 milhões em 180 dias segundo a maioria das fontes, com divergência e reforma em consulta) → CRI ou fundo;
  - o que o site pode ter; próximos passos com advogado, contador e plataformas;
  - fontes.
- **`/investimento`** continua 404 até haver oferta numa plataforma autorizada.
- **Testes:**
  - `tsc`, ESLint, `check-placeholders` (0 pendência) e build OK (`/construcao-para-investidores` e a imagem de compartilhamento estáticas);
  - navegador (prévia da equipe): título, H1, seções e nota OK; no celular, 375 px sem rolagem lateral; menu com "06 Para investidores".
- **Próximo:** 7.03 (módulo Empreendimentos próprios), com OK do Rodrigo.

### 2026-12-15 — 7.03 Empreendimentos próprios (estudo de viabilidade)

- **Pedido:** "Sim, seguir 7.03". Construir com o caixa da Tyron exige saber, antes de comprar o terreno, quanto do caixa fica preso, por quanto tempo e quanto sobra.
- **Motor de cálculo** `src/lib/viabilidade.ts` (puro, roda na tela e nos testes):
  - entradas: terreno + ITBI/registro, projetos e aprovação, custo da obra (por m² × área, valor total ou o Custo Planejado da obra ligada), início e prazo, VGV, venda depois de pronto ou parte na planta (% vendido e % pago durante a obra), corretagem, impostos sobre a receita (RET 4% como padrão, a confirmar com o contador), outras despesas e custo do dinheiro;
  - saídas: fluxo mês a mês, lucro, margem sobre o VGV e sobre o gasto, **caixa preso no pico** e o mês, lucro/pico, mês em que o caixa volta, TIR (bissecção, mensal e anual) e VPL;
  - curva da obra: com obra ligada e o mesmo prazo, segue o cronograma (valor de cada etapa espalhado pelos dias de cada mês); senão, por igual;
  - cenários: preço −10%, obra +10%, obra +3 meses, venda +6 meses e tudo junto.
- **Banco** `0065_empreendimentos.sql` (+ `.down.sql`):
  - tabela `empreendimentos` (nome, local, tipo, unidades, situação, obra ligada, premissas em jsonb, aprovação congelada com premissas e resultado);
  - `is_admin_tyron()`: só o papel admin lê e grava; gestor e funcionário não veem (decisão de onde pôr o caixa da empresa);
  - gatilho carimba criação, alteração e aprovação pelo banco (quem e quando), sem confiar na tela;
  - apagar a obra solta o vínculo e mantém o estudo.
- **Telas:**
  - `/admin/empreendimentos`: cartões com VGV, lucro, margem, TIR e caixa no pico; somatório do caixa preso dos aprovados e em andamento;
  - `/admin/empreendimentos/[id]`: premissas editáveis com recálculo na hora, gráfico de caixa (pico em destaque), "para onde vai o dinheiro", "E se der errado?", "Aprovado × atual", caixa da obra ligada (pago e a pagar contra o custo do estudo) e tabela mês a mês;
  - item "Empreendimentos" no menu, só para admin;
  - sem a 0065 aplicada, a tela avisa qual arquivo aplicar.
- **Testes:**
  - motor: 25/25 (`scripts/testes-empreendimentos/teste-viabilidade.ts`), com casos feitos à mão (lucro, pico, payback, TIR que zera o VPL, na planta, curva do cronograma, entradas ruins, cenários);
  - banco (PGlite): todas OK (`scripts/testes-empreendimentos/teste-0065.mjs`): aplica duas vezes; admin cria, aprova e apaga; gestor, funcionário e cliente não leem nem gravam; carimbos do banco; aprovação congelada ao editar; down e up de novo;
  - `tsc`, ESLint e build OK;
  - navegador (sessão do Rodrigo, tabela simulada só na aba, porque a 0065 ainda não está aplicada):
    - lista e estudo conferidos com a conta à mão (4 casas, VGV R$ 5,2 mi → lucro R$ 1,244 mi, margem 23,9%, pico R$ 3,45 mi);
    - mudar o VGV recalcula na hora (R$ 770,8 mil); salvar e aprovar gravam o esperado (sem o fluxo mensal no congelado);
    - ligar obras reais trouxe o orçamento de cada uma; na MAGARI CUCINA, "Usar prazo do cronograma" fez a curva seguir as etapas (3 meses, somando os R$ 98.117,31);
    - venda na planta baixou o pico de R$ 3,45 mi para R$ 2,83 mi; o quadro "Aprovado × atual" destacou o que mudou;
    - apagar volta para a lista; no celular, cartões um por linha.
- **Erro e correção:** o rótulo do eixo do gráfico quebrava em duas linhas (tirado o "R$" do eixo). Os cartões apertavam no celular (um por linha em tela estreita). Um recarregamento da página no teste vinha do script de simulação, não do sistema.
- **Fora do cálculo, de propósito:** financiamento à produção e correção pelo INCC. Usar valores de hoje e uma taxa real. Aviso na tela.
- **Falta o Rodrigo:** aplicar `0065_empreendimentos.sql` no SQL Editor (independe das outras e do deploy) e cadastrar o primeiro estudo de verdade.
- **Próximo:** testes reais do Rodrigo; 3.04/3.05; 7.04 só depois do advogado e da plataforma.

### 2026-12-15 — 3.04 e 3.05 preparados; produção sem falhas

- **Pedido:** "seguir". Os itens abertos dependem de contas do Rodrigo (Google, Supabase) ou do advogado (7.04). Adiantei o que dava sem acesso às contas.
- **Produção** (`node scripts/conferir-producao.mjs`): **0 falhas, 0 avisos**. O deploy novo resolveu o `www` → raiz (308 mantendo caminho e query) e o HSTS. O `http` → `https` (301) também passa, então o Always Use HTTPS foi ligado. O sitemap tem 11 páginas, todas 200, incluindo `/construcao-para-investidores`. O JSON-LD da home declara `GeneralContractor` com endereço, pessoa e as duas cidades.
- **DNS:** o TXT `google-site-verification` do Wix continua na Cloudflare, ao lado do SPF e da verificação da Zoho. Os sitemaps antigos do Wix dão 404.
- **Guia** `docs/google/search-console-e-perfil.md`:
  - 3.04: propriedade de Domínio, verificação, envio do sitemap, remoção dos sitemaps do Wix, pedidos de indexação e tabela do que é 404 ou redirecionamento normal nas 4 semanas;
  - 3.05: dados idênticos ao site, categoria igual ao JSON-LD, endereço oculto se o escritório não recebe visitas, descrição pronta (565 caracteres, sem "investimento", "cotas" ou "rentabilidade"), serviços, fotos reais de `public/site/`, verificação e avaliações sem incentivo.
- **PageSpeed:** a API pública do Google respondeu "cota diária esgotada". O Lighthouse local precisa de permissão para rodar. Ficou como passo 5 do guia (pagespeed.web.dev).
- **Decisão pendente:** horário de atendimento para o Perfil da Empresa. O "7h–22h" não entra; sugestão no guia: seg a sex 8h–18h, sáb 8h–12h.
- **Próximo:** Rodrigo executa o guia e aplica a 0061, a 0062 e a 0065. Depois, testes reais (avisos, entrega, convites, push, documento, primeiro estudo de empreendimento).

### 2026-12-15 — PageSpeed: logo e cache dos estáticos

- **Medição** (Lighthouse 12 rodado localmente contra `https://tyronengenharia.com/`, com autorização do Rodrigo; a API pública do Google estava sem cota):
  - computador: desempenho 93, acessibilidade 100, boas práticas 100, SEO 100 (LCP 1,3 s);
  - celular: desempenho **75**, acessibilidade 100, boas práticas 100, SEO 100 (FCP 3,0 s, LCP 4,8 s, CLS 0, TBT 30 ms).
- **Causas no celular:**
  - o LCP era o **logo do topo**, um PNG de 1104×923 px e 59 KB exibido com 67×56 px. Ele passava pelo `/_next/image`, que na Cloudflare devolvia o PNG original sem cache. Somava 1,6 s de espera e 2,1 s de carga;
  - todos os estáticos (até `/_next/static`, cujo nome muda a cada build) saíam com `max-age=0, must-revalidate`;
  - resposta do servidor entre 0,2 e 1 s (Worker; o HTML é pré-gerado). CSS de 29 KB bloqueando a renderização (normal do Tailwind). Ficam como estão.
- **Correções:**
  - `public/brand/tyron-logo-{branco,preto}-240.png` (240 px, paleta reduzida, 3,6 KB e 3,2 KB, sem diferença visível) no cabeçalho, no menu, no rodapé e no painel do cliente, com `unoptimized`. No cabeçalho, `loading="eager"` e `fetchPriority="high"` no lugar do `priority`, descontinuado no Next 16. Os originais continuam para a imagem de compartilhamento e o JSON-LD;
  - `public/_headers` (padrão do OpenNext): `/_next/static/*` com cache de 1 ano e imutável; `/brand/*` e `/site/*` com 7 dias e revalidação em segundo plano.
- **Testes:** `tsc`, ESLint e build OK. No navegador (produção local), o logo do topo vem direto do arquivo de 240 px, pré-carregado, com prioridade alta e 67 px na tela, nítido. O `_headers` só vale na Cloudflare: conferir depois do deploy com `curl -sI https://tyronengenharia.com/_next/static/...` (deve mostrar `max-age=31536000, immutable`) e medir de novo (meta: celular ≥ 90).

### 2026-12-15 — Conferência do deploy do logo e do cache; medição local não confiável

- **Pedido:** "seguir". O deploy com o logo de 240 px e o `public/_headers` já estava no ar:
  - `/brand/tyron-logo-branco-240.png` responde 200 e a home o usa;
  - `/_next/static/...css` sai com `public,max-age=31536000,immutable`.
- **Lighthouse local contra a produção:**
  - computador 93/100/100/100 (LCP 1,2 s);
  - celular em 3 rodadas: **44, 79 e 56**, com o índice de desempenho da máquina variando de 946 a 3232. O logo agora carrega em cerca de 0,16 s; o que sobra é "espera para pintar" (2 a 5 s), quase toda sem script responsável. É sinal de máquina ocupada (outras sessões e servidores rodando), não do site. Os scripts da página somam cerca de 1,2 s.
- **Comparação controlada** (build com o site público em `localhost:3102`, nova configuração `tyron-start-publico` no `.claude/launch.json`):
  - base: celular 90, 92 e 92 (FCP 1,2 s, LCP 3,3 a 3,6 s, TBT 30 a 40 ms);
  - **experimento** (textura de grão `.grao::after` desligada): 93, 84 e 88, mas com a máquina 2 a 3 vezes mais lenta durante as rodadas. **Inconclusivo**.
  - **Revertido:** `globals.css` igual ao anterior, sem a imagem de teste. O visual do site não mudou.
  - Medido no caminho: a textura altera em média 2 níveis de cor sobre a foto do topo e é invisível nas faixas escuras lisas.
- **Decisão:** não mexer no visual sem prova. A referência passa a ser o pagespeed.web.dev, que mede nos servidores do Google. Se o celular ficar abaixo de 90 lá, as candidatas, nesta ordem, são:
  1. a animação de entrada do hero (`aparecer`, `linha-hero`), que atrasa a pintura do maior elemento;
  2. o zoom de 16 s na foto do topo sob a textura com `mix-blend-mode`;
  3. a resposta do Worker (0,07 a 1,2 s).
- **Próximo:** o Rodrigo roda o pagespeed.web.dev (passo 5 do guia) e manda as notas. Seguem pendentes com ele: migrations 0061, 0062 e 0065, guia do Google e decisão do horário.

### 2026-12-15 — PageSpeed oficial: celular 97; horário no Perfil

- **Rodrigo mandou** o pagespeed.web.dev (Moto G Power emulado, Lighthouse 13.8):
  - **celular:** desempenho **97**, acessibilidade 100, boas práticas 100, SEO 100, "Navegação agêntica" 2/2;
  - FCP 1,7 s, LCP 1,8 s, TBT 20 ms, CLS 0, Speed Index 3,8 s.
- **Leitura:**
  - o logo leve e o cache resolveram o LCP (4,8 s → 1,8 s; nota 75 → 97). A meta de ≥ 90 está batida, então **3.03 concluída**;
  - a medição local de 44 a 79 era a máquina ocupada, como suspeitado. Com isso, a textura e as animações ficam como estão;
  - o Speed Index de 3,8 s (laranja) vem das animações de entrada do hero, que são parte do design;
  - o aviso de "67 KiB de cache" é a foto do hero servida pelo `/_next/image` sem cache. Ganho pequeno, fica para quando houver motivo.
- **3.05:** Rodrigo colocou o horário de atendimento no Perfil da Empresa.
- **Próximo:** resto do guia do Google (3.04 e as demais partes do 3.05); migrations 0061, 0062 e 0065.

### 2026-12-15 — 5.07 Briefing do cliente no painel

- **Pedido do Rodrigo:** um briefing padrão da empresa, que o cliente responde on-line no sistema e que fica gravado dentro da obra. Nos projetos e documentos, a pergunta não é "tem ou não tem": é em que pé está cada um e se há interesse em fazer. Origem: cliente nova (casa de 146,51 m², só com o projeto aprovado na prefeitura) quer orçamento detalhado, cronograma e físico-financeiro.
- **Decisões:**
  - **Perguntas no código** (`src/lib/briefing.ts`), respostas num jsonb por obra (`obra_briefing`). Assim o texto melhora sem migration. Ao mudar o sentido de uma pergunta, usar um id novo; ids antigos aparecem no admin como "Perguntas antigas".
  - **Situações de projeto e documento:** Já tenho · Em elaboração/Em andamento · Vou contratar/Vou providenciar · Quero apoio da Tyron · Não sei (se preciso) · Não se aplica. "Quero apoio" e "Não sei" contam como oportunidade no diagnóstico.
  - O cliente lê e grava só por `painel_briefing` e `painel_briefing_salvar` (security definer), como no resto do painel. Qualquer pessoa com acesso ativo pode responder; a equipe também (preenche junto, na reunião), registrada como "Equipe Tyron".
  - **Arquivos dos projetos:** pede-se um link (Drive, Dropbox, WeTransfer). Não há upload, seguindo a regra de armazenamento só sob pedido.
  - O primeiro envio fica gravado e não muda; ajustes posteriores aparecem como "Ajustado depois do envio". Cada envio do cliente manda e-mail à equipe pelo mesmo Resend do aviso de pedidos (`LEAD_AVISO_EMAIL`), só com obra, quem enviou, progresso e link.
- **Feito:**
  - 7 etapas: você e a obra; prioridades; investimento; terreno e documentos; projetos (15 itens com "por que importa"); o que a obra vai ter; como a Tyron pode ajudar. Mais a revisão e o envio.
  - Perguntas condicionais: condomínio; banco, se houver financiamento; terreno, sondagem e topografia só em construção, ampliação ou reforma de casa.
  - Grava sozinho 2,5 s depois da última alteração e ao trocar de etapa; avisa ao sair com alteração não gravada.
  - Painel: aba **Briefing** no computador. No celular, cartão na tela inicial (em destaque até o envio, discreto depois).
  - Admin: aba **Briefing** na obra: liberar, situação, progresso, diagnóstico em colunas (já tem, em andamento, cliente vai providenciar, quer apoio/não sabe, não se aplica, sem resposta), todas as respostas e remover. Avisa se o painel está desligado ou sem e-mail do cliente.
- **Teste (dev do outro chat em :3101, mesma pasta; resposta do banco simulada temporariamente porque a 0066 não está aplicada; simulação removida):**
  - condicional do condomínio aparece e some;
  - salvamento automático ("Salvo às 17:14");
  - o campo "quem fez" só aparece em "Já tenho" e "Em elaboração" (ajustado no teste);
  - revisão com as respostas legíveis; envio mostra "Recebemos o seu briefing";
  - cartão da tela inicial muda para "Briefing enviado";
  - celular 375 px sem rolagem lateral;
  - admin com diagnóstico e "Ajustado depois do envio".
  - Sem a 0066, o admin mostra "falta aplicar a 0066" e o painel não mostra o briefing.
  - `tsc` e `eslint` limpos.
- **Achados fora do escopo:**
  - um `painel_obra` deu *statement timeout* (57014) enquanto a Central de Licitações fazia leituras pesadas no mesmo banco ("painel em manutenção" por alguns segundos);
  - a página da obra no admin já tinha rolagem lateral em 1280 px (igual no Dashboard).
- **Falta o Rodrigo:** aplicar `0066_obra_briefing.sql`. Para a cliente nova: criar a obra, ligar o painel e cadastrar o e-mail dela (aba Obra Aberta), liberar o briefing (aba Briefing) e mandar o convite.
- **Próximo:** briefing real com a cliente; depois, se fizer sentido, situação "Em orçamento" para obras que ainda não fecharam (hoje a obra nasce como "Em andamento").

### 2026-12-15 — Google feito; horário no site; conferência das migrations

- **Rodrigo:** "já fiz tudo isso que você pediu" e mandou o horário do Perfil. **3.04 e 3.05 concluídas**; as conferências de 404 do 3.04 continuam nas datas do guia.
- **Horário** (seg a sex 9h–18h, sáb 10h–12h, dom fechado):
  - `EMPRESA.horario` e `EMPRESA.horarioTexto` em `src/content/empresa.ts`;
  - JSON-LD `openingHoursSpecification` no layout do site;
  - linha no rodapé (todas as páginas) e no bloco "Atendimento" de `/contato`.
  - Conferido no HTML gerado: Saturday 10:00–12:00 e o texto "Seg a sex, 9h às 18h · sáb, 10h às 12h".
- **Migrations, conferidas pelo sistema com a sessão do Rodrigo** (sem MCP):
  - **0065 aplicada:** `/admin/empreendimentos` abre vazio, pronto para o primeiro estudo;
  - **0055, 0056, 0057 e 0060:** as abas Obra Aberta e Entrega funcionam sem aviso de migration;
  - **0062 NÃO aplicada:** a aba Docs & Contratos pede `0062_obra_documentos.sql`; o bucket `obra-documentos` não existe ("Bucket not found");
  - **0061 NÃO aplicada:** os buckets `comprovantes`, `documentos`, `acervo` e `receipts` ainda respondem pelo endereço público ("Object not found" em vez de "Bucket not found"). Nada quebrado: o código novo já grava os links pela rota `/api/arquivo`.
- **Correção:** "0 decisãoões aguardando o cliente" na aba Obra Aberta virou "decisão aguardando" / "decisões aguardando".
- **Ocorrência:** por alguns minutos, por volta das 17h, o Supabase respondeu em 7 a 32 s por consulta; até uma recusa sem login (401) levou 7 a 15 s. Depois voltou a 0,05–0,3 s. O status público da Supabase mostrava só manutenção de pooler em outras regiões. Foi passageiro; se repetir, olhar Reports → Database no painel da Supabase.
- **Outra sessão** está criando o "briefing" do painel (`0066_obra_briefing.sql`, `src/app/painel/obra/[id]/briefing/`, `src/lib/briefing.ts`). Não mexi. **Próxima migration livre: 0067.**
- **Testes:** `tsc`, ESLint e build OK (o erro de tipo do briefing já tinha sido corrigido pela outra sessão).
- **Próximo:** Rodrigo aplica a 0061 e a 0062 (nessa ordem) e testa um envio de documento. O plano Obra Aberta fica sem itens abertos além do 3.06 (desligar a Vercel antiga) e do 7.04 (advogado e plataforma).

### 2026-12-15 — 3.06 (desligar a Vercel) e 7.04 (página de investimento trancada)

- **Rodrigo:** "feito" (0061 e 0062 aplicadas; o teste de documento fica para depois). Pediu 3.06 e 7.04.
- **3.06:**
  - **Conferido:** as coletas gravaram sem erro em 14/12 e 15/12 (PNCP 10h UTC; Compras.gov.br e TCE-RJ 11h UTC), lendo `licitacao_coletas` com a sessão da equipe.
  - **Em aberto:** a Vercel ainda tem os mesmos crons (`vercel.json`), então os dados não provam quem rodou.
    - Tentei ler o histórico de agendamentos do Worker pela API da Cloudflare, com o login do `wrangler`. Ficou bloqueado pela checagem de permissão e aguarda o OK do Rodrigo.
    - Alternativa manual: Worker → Logs.
  - **Roteiro escrito** (`docs/cloudflare/publicacao.md`, passo 8): Logs do Worker → teste logado → Vercel (desconectar o Git, desligar os crons ou apagar o projeto, tirar o domínio) → Supabase (tirar o `*.vercel.app` das Redirect URLs) → DNS sem resto da Vercel → apagar `vercel.json` e `.vercel/`.
- **7.04:**
  - **`src/content/oferta.ts`:** tipo `Oferta`, `OFERTA = null` e a trava `problemasDaOferta`/`ofertaAberta`.
    - Exige todos os dados: CNPJ no formato certo, links https, autorização num endereço gov.br, avisos, advogado com OAB e data.
    - Fecha no dia seguinte ao `encerraEm`.
    - Barra no texto da Tyron: rentabilidade, retorno, rendimento, lucro, garantido, sem risco, invista, "% ao mês/ano" e qualquer percentual.
  - **`src/app/(site)/investimento/page.tsx`:**
    - dinâmica (`connection()`), dá `notFound()` sem oferta aberta;
    - mostra o nome, o local, o resumo, o botão para a plataforma, o link da autorização na CVM, os avisos da plataforma, o alerta contra golpe e quem constrói;
    - sem formulário, sem número e fora do menu;
    - `noindex`, salvo `indexar: true`.
  - **Sitemap:** inclui `/investimento` só com oferta aberta e `indexar`.
  - **Documentação:** `docs/investimento/caminho-captacao.md` atualizado.
- **Testes:**
  - `teste-oferta.ts`: 19/19;
  - `tsc`, ESLint e build OK;
  - **navegador:** com uma oferta de exemplo temporária (build local, desfeito em seguida), a página renderizou com `noindex` e sem formulário; de volta ao `null`, `/investimento` = 404 e sem o exemplo no HTML;
  - `conferir-producao.mjs` continua exigindo 404.
- **Consulta liberada pelo Rodrigo** (histórico de agendamentos do Worker `tyron`, 13 a 15/12, API GraphQL da Cloudflare, só leitura):
  - avisos do painel (`0 * * * *`): 18 de 18 com sucesso;
  - **coletas: 3 de 4 terminaram em exceção** (`scriptThrewException`): 14/12 às 11h, 15/12 às 10h e 15/12 às 11h UTC. Só a de 14/12 às 10h deu certo.
  - **Hipótese, não confirmada:** a rota devolveu 502, porque alguma fonte falhou, e o `worker.ts` lança erro quando a resposta não é OK; ou a coleta passou do tempo de um agendamento. Os dados do dia terminaram certos, provavelmente graças às retomadas, inclusive as da Vercel, que ainda roda os mesmos crons.
  - **Decisão: NÃO desligar a Vercel** até as coletas rodarem limpas na Cloudflare. A causa está nas rotas e no executor da Central de Licitações, que é da outra frente (`PLANO.central-licitacoes.md`). Não mexi.
  - Mensagem exata: Worker `tyron` → Logs, em 15/12 às 10h00 e 11h00 UTC.
- **Próximo:**
  - corrigir as coletas na Cloudflare, na frente da Central;
  - depois, desligar a Vercel pelo roteiro e apagar `vercel.json` e `.vercel/`.
  - 7.04 aguarda o advogado e a plataforma.

### 2026-12-15 — 5.07 v2 (briefing de construtora) e 5.08 (cadastro de obra leve)

- **Pedido do Rodrigo:** o briefing serve para tirar dúvidas da construção, não para fazer projeto. Também pediu para tirar do cadastro da obra o que só existe depois do orçamento.
- **Briefing, o que saiu:**
  - perguntas de arquitetura e de escolha do cliente: prioridade (prazo, custo ou acabamento), padrão de acabamento, referências de estilo, uso do imóvel, quem vai morar, "o que deseja" (piscina, automação…) e acabamentos já escolhidos (são do arquiteto e do memorial);
  - perguntas invasivas ou desnecessárias: origem do dinheiro e banco, faixa de investimento, limite de desembolso por mês e "quem está respondendo" (a pessoa já está logada);
  - "quem vai executar a obra" (é sempre a Tyron).
- **Briefing, o que entrou:**
  - "Outro" no tipo de obra, com campo de texto;
  - "Vai ter alguém no imóvel durante a obra?" (vazio, morando, trabalhando, só em parte);
  - acesso de caminhão, espaço para material e caçamba, e construções encostadas nas divisas (só em construção, ampliação ou reforma de casa);
  - **Materiais e mão de obra:** tudo, ou mão de obra e material básico com os acabamentos por conta do cliente, ou só mão de obra, ou "quero conversar". Se o cliente compra algo, ele marca o quê. Mais "já comprou algum material?";
  - **Com a Tyron:** o que mais a Tyron cuida além de construir (orçamento, físico-financeiro, padrão do banco, projetistas parceiros, compatibilização, alvará/habite-se/averbação, cotação de acabamentos); melhor período para a visita técnica; experiência anterior; contato.
  - **Investimento** deixou de ser pergunta: virou um aviso "Você sabia?" com o custo médio por m² e o botão "Estou ciente", que fica registrado. Os valores ficam em `src/content/custosReferencia.ts`: construção R$ 4.000/m² (base do Rodrigo); reforma ainda sem valor, então a linha não aparece.
  - Versão do catálogo: 2. Respostas de perguntas removidas aparecem no admin como "Perguntas antigas".
- **Cadastro de obra (5.08):**
  - obrigatórios só nome e cliente; bairro/cidade e observações opcionais;
  - valor e prazo opcionais, num bloco fechado;
  - situação com descrição, e "Em orçamento" como padrão. Nesse caso o briefing já fica liberado e a obra abre na aba Briefing;
  - edição: valor vazio = sem orçamento; as datas podem ser apagadas;
  - lista: KPI "Em orçamento" e filtros por situação; cabeçalho e lista mostram "—" e "Sem data de início".
  - **Migration `0067_obra_cadastro_flexivel.sql`:** tira o "not null" de `budget` e `start_date` e troca a regra de `status`. A tabela veio do esquema antigo (fora das migrations) e o conector não lê o banco da Tyron, então a migration trata os três casos: status com check, enum ou texto livre.
- **Teste no banco real (MAGARI CUCINA, painel desligado, então o cliente não viu nada; briefing removido no fim):** liberar, preencher como equipe, salvar, enviar, aba do admin com as respostas e remover.
  - O teste achou e corrigiu 2 falhas do formulário:
    - (1) cliques seguidos numa múltipla escolha perdiam o primeiro;
    - (2) uma alteração feita durante um salvamento em andamento podia ficar sem salvar. Agora cada gravação leva a versão mais recente e só marca "salvo" se nada mudou no meio.
  - Nova Obra: validação (só nome e cliente) e bloco de valor e prazo conferidos. Não foi criada obra de teste, porque o banco é o de produção e a 0067 ainda não está aplicada.
  - `tsc` limpo; `eslint` só com 3 avisos que já existiam.
- **Falta o Rodrigo:**
  - aplicar `0067_obra_cadastro_flexivel.sql`;
  - ~~custo médio~~ definido pelo Rodrigo: construção R$ 3.000/m², reforma R$ 3.500/m² (já em `src/content/custosReferencia.ts`).
- **Próximo ID:** 5.09. Próxima migration livre: 0068.

### 16/12/2026 — Fase 5 (5.09): chamados do cliente

- **Pedido do Rodrigo:** o cliente não tinha onde registrar nada no painel; falava pelo WhatsApp e a informação saía do sistema.
- **Decisão:** chamado com conversa (não formulário solto), no mesmo padrão das decisões: o cliente só grava por funções `painel_*`; ninguém edita nem apaga (sem grant de update/delete; só a exclusão da obra leva junto). A equipe aparece para o cliente como "Equipe Tyron" (nomes da equipe não aparecem no painel); o e-mail de quem respondeu fica gravado. Todos que acompanham a obra veem os chamados dela. Sem anexo de foto nesta versão.
- **Migration `0071_obra_chamados.sql`** (+ `.down.sql`): `obra_chamados` (nº sequencial por obra, tipo, assunto, situação aberto → respondido → resolvido) e `obra_chamado_mensagens`; funções `painel_chamados`, `painel_chamado_abrir`, `painel_chamado_responder` (resposta do cliente reabre) e `chamado_equipe_responder` (só equipe; devolve quem avisar, respeitando `avisos_email` da 0055). Limite de 30 mensagens por pessoa por hora.
- **Painel:** `/painel/obra/<id>/chamados` (abrir, conversa, responder, resolvidos); aba "Chamados" no computador com contagem de respostas novas; no celular, ícone no topo (a barra de baixo já tem 6 itens); cartão na tela inicial ("Precisa de algo?" ou "A equipe respondeu…"); "Falar com a equipe da obra" do rodapé leva aos chamados. Sem a 0071, nada aparece.
- **Admin:** aba **Chamados** na obra (`?aba=chamados`): conversa, Responder, Responder e resolver, Marcar resolvido, Reabrir. Sem a 0071, aviso para aplicar.
- **Avisos:** chamado aberto ou mensagem do cliente → e-mail à equipe (`LEAD_AVISO_EMAIL`, como o briefing) com o texto e o link da aba. Resposta da equipe → e-mail a quem abriu (`PAINEL_EMAIL_DE`) com a resposta e notificação no celular dele (8h às 21h, sem o texto da resposta).
- **Testes:** `node scripts/testes-painel/teste-0071.mjs` (Postgres embutido): 38/38 (acesso por obra, painel desligado, intruso, equipe não abre pelo painel, cliente não grava direto nem se passa pela equipe, equipe não edita nem apaga, reabertura, aviso respeita preferência e acesso, limite, numeração, cascade, down/up). `tsc` limpo; `eslint` sem erro novo. Navegador (localhost:3101, equipe): sem a 0071 o painel não mostra chamados e a aba do admin pede a migration; com dados de exemplo (troca temporária, já desfeita) conferidos aba com contagem, cartão da tela inicial, conversa, resolvidos, formulário e erro sem perder o texto, celular 375 px sem rolagem lateral.
- **Atenção:** o commit `32c141c` foi feito durante a troca temporária e levou os dados de exemplo em `src/lib/painel/dados.ts` (`lerChamados`) e `podeEscrever = true` em `chamados/page.tsx`. A correção está na pasta de trabalho; precisa entrar no próximo commit.
- **Falta o Rodrigo:** commitar a correção acima; aplicar `0071_obra_chamados.sql`; entrar como cliente, abrir um chamado, responder pela aba Chamados e conferir o e-mail e a notificação.
- **Próximo ID:** 5.10. Próxima migration livre: 0072.

### 16/12/2026 — 6.01 Obras do site pelo admin
- **Pedido do Rodrigo (15/12):** cadastrar e editar as obras do portfólio pelo admin, sem mexer em código (antes, só a Magari, em `src/content/cases.ts`).
- **Decisões:**
  - O site continua estático. O build lê as obras publicadas no banco com a chave anon e falha se o banco falhar (o site no ar fica como estava). Publicar = botão que chama o Deploy Hook da Cloudflare (`src/app/admin/site/obras/acoes.ts`); o segredo fica só no servidor.
  - Foto guarda o caminho no bucket público `site-obras` (`<obra>/<id>.jpg`), não o endereço inteiro. As fotos antigas da Magari continuam em `public/site/obras/magari/`.
  - O navegador reduz cada foto (lado maior até 2400 px, JPEG 82%) e regrava pelo canvas, o que apaga a localização (GPS).
  - Obra publicada exige todos os campos, capa e a autorização do cliente (interna, nunca vai ao site). Rascunho nunca vai ao site; a prévia (`/obras/previa/<id>`, só admin, fora do Google) mostra os campos vazios marcados.
  - A home mostra os depoimentos das 2 primeiras obras publicadas que têm depoimento.
  - Fotos soltas (que nenhuma obra usa) só podem ser apagadas com o site em dia e 15 minutos depois da última publicação, para o site no ar nunca perder uma foto que ainda mostra.
  - Endereços `nova`, `previa` e no formato de id são reservados (redirecionamentos do proxy e a prévia).
- **Arquivos:** `supabase/migrations/0069_site_obras.sql` (+ `.down.sql`); `src/lib/siteObras.ts` (regras), `src/lib/siteObrasDados.ts` (leitura no build), `src/lib/siteFotos.ts`, `src/services/siteObrasService.ts`; telas em `src/app/admin/site/obras/` e `src/components/obras-do-site/`; `src/components/site/PaginaCase.tsx`; home, `/obras`, página da obra, páginas de serviço e sitemap passaram a ler do banco; `next.config.ts` libera as fotos do bucket no `next/image`; item "Obras do site" no menu.
- **Testes:**
  - `scripts/testes-site/teste-0069.mjs` (Postgres embutido): ~105 verificações, tudo certo.
  - `scripts/testes-site/teste-siteObras.ts` (regras): 10 grupos, tudo certo.
  - `tsc` e lint sem erros nos arquivos da entrega.
  - `npm run build` com `SITE_PUBLICO=1`: Magari gerada a partir do banco; home, `/obras`, serviços e sitemap estáticos; só a prévia é montada a cada visita.
  - Banco real com a chave anon: lê só obra publicada e só as colunas do site; não lê a autorização nem o estado; não grava; não envia foto.
  - Navegador, `next start` com os dados reais e logado como admin:
    - criar um rascunho de teste e ver a publicação bloqueada com a lista do que falta;
    - números corrigidos ao sair do campo ("2.5" → "2,5%", "120.5 m2" → "120,5", "90" → "90 dias");
    - enviar uma capa com um bloco EXIF falso de GPS: chegou com 2400×1600 px, 62 KB, sem EXIF e sem a marca;
    - enviar 2 fotos ao grupo "Antes", uma pequena com o aviso de baixa resolução;
    - ajustar o enquadramento pelo teclado, com os 3 cortes;
    - salvar com o ano inválido (bloqueia e lista o problema) e com o ano corrigido;
    - abrir a prévia com os marcadores e `noindex`; sem login, a prévia leva ao login; a página pública do rascunho dá 404; o rascunho não aparece na lista nem no sitemap;
    - apagar a obra (o site seguiu "em dia") e apagar do bucket a pasta da obra de teste.
- **Erros achados e corrigidos:**
  - 4 erros de lint (relógio lido durante a montagem da tela; entrada de arquivo passada por função; carregamento no efeito da lista);
  - a caixa do enquadramento era mais alta que a foto (a marca ficava abaixo do ponto real);
  - ano colado com letras era cortado antes de limpar;
  - concordância no aviso de baixa resolução;
  - sem aviso quando o navegador bloqueava a aba da prévia.
  Tudo conferido de novo no navegador.
- **Limitação conhecida:** subir um rascunho acima de uma obra publicada muda o número de ordem da publicada e o painel acusa "alterações que não estão no site", mesmo sem mudança visível. Publicar de novo resolve. Corrigir exige uma migration nova; só se incomodar.
- **Envio de 16/12 às 00:26 (commits `32c141c` e `6d21367`):** levou esta entrega inteira, mas o build da Cloudflare falhou pelo exemplo temporário dos chamados (ver 5.09). O site no ar continua o anterior e respondeu 200. A cópia atual passa no build.
- **Falta o Rodrigo:** criar o Deploy Hook e o segredo (passo 9 do guia); commitar e enviar de novo; depois do deploy, publicar uma obra real pelo botão e conferir o site em uns 5 minutos.
- **Próximo ID:** 6.02 (sem pedido ainda). Próxima migration livre: 0072.
