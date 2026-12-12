# Plano de trabalho — Obra Aberta (site público + painel do cliente + rebrand)

Fonte: brief “Obra Aberta” v1 (09/12/2026), entregue pelo Rodrigo na sessão de 11/12/2026. Este plano é separado do `PLANO.central-licitacoes.md`; não misturar os dois.

## Ponto de retomada — 11/12/2026

**Fases 1 e 1.5 (exceto 1.5.02b/1.5.03) prontas; 0027/0028 aplicadas.** O Rodrigo vai commitar e juntar a branch na `main` por conta própria. Até isso, produção (`main` em `f7b7e20`) segue com `/propostas` e `/acervotecnico` quebrados (código antigo × banco fechado).
**Fase 2 em andamento:** layout, home, `/contato`, `/privacidade`, `/admin/leads` e parceiros prontos, atrás da chave `SITE_PUBLICO`. Formulário testado ponta a ponta (grava + e-mail). **Falta o Rodrigo:** aplicar `0030_leads_guarda.sql`; ativar o CallMeBot e pôr `CALLMEBOT_TELEFONE`/`CALLMEBOT_APIKEY`; conferir na Vercel as mesmas variáveis do `.env.local` (formato `NOME=valor`, sem `;`). `0030` aplicada. **Direção visual revisada (2.04c)** a pedido do Rodrigo ("site antigo é mais sofisticado"): home, header, rodapé, contato no novo estilo; aguarda OK dele e 3 fotos de obra (`src/content/fotos.ts`). **2ª revisão (2.04d)**: home "editorial" que se revela ao rolar. Versões anteriores fora do git: `scratchpad/versao-A` e `versao-B`. 2.05 `/como-funciona` e 2.06 `/obras` + case pronto. 2.07 páginas de serviço prontas (falta só conferir o topo na prévia). **Próximo ID: 2.08** (`/sobre`). **Decisão pendente do Rodrigo:** arquiteto(a) responsável com CAU (e registro da Tyron no CAU) para vender arquitetura.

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
- [ ] **1.5.02b** Antes da Fase 4: as RPCs `security definer` (aprovar_custo_planejado, criar_aditivo, fechar_aditivo, fechar_venda, reabrir_custo_planejado, criar_boletim_medicao, transferir_entre_contas) precisam checar `is_staff()`, senão um cliente logado poderia chamá-las.
- [ ] **1.5.03** Buckets sensíveis privados + URL assinada.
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
- [ ] **2.08** `/sobre` (`/privacidade` já feita em 2.04).
- [ ] **2.09** SEO: `sitemap.ts`, `robots.ts`, OG por página (`next/og`), redirect `/home` → `/`, favicon.
- [ ] **2.10** Auditoria: Lighthouse mobile (LCP < 2,5 s, CLS < 0,1), teclado, contraste, zero pendências → ligar `SITE_PUBLICO` só com OK do Rodrigo.

**Conteúdo que só o Rodrigo tem (bloqueia ligar o site):** 3 fotos profissionais de obra entregue para a home, substituindo as 2 referências atuais (topo horizontal ≥ 2400 px; vertical de detalhe/acabamento; obra em andamento organizada); Magari Cucina (lista abaixo); lista de parceiros com logos; vetores oficiais do logo (os PNGs atuais vêm do JPG). Depoimentos: opcionais.

**Magari Cucina — o que mandar:**
1. Autorização por escrito do dono (nome do restaurante, fotos, números; e depoimento, se houver). Campo `autorizacao` em `src/content/cases.ts`: enquanto for `PENDENTE`, o site não liga.
   - Também: bairro do restaurante e uma frase de abertura do case (ex.: "restaurante de 180 m² em Icaraí, entregue para a inauguração").
2. Números: área (m²); escopo (o que foi feito, em 1–2 linhas); data de início e de entrega; prazo previsto e realizado (semanas); aditivos em % do contratado (ou “sem aditivos”).
3. Fotos: 8–15 da obra pronta (mínimo 2000 px no lado maior, horizontal e vertical, de dia, ambiente arrumado; salão, cozinha, fachada, detalhes de acabamento); 3–6 de antes/durante, de preferência do mesmo ângulo das finais. Fotos originais da câmera, não enviadas pelo WhatsApp (ele comprime). Por link do Google Drive ou WeTransfer.
4. Texto (pode ser tópico solto, eu escrevo): o desafio (prazo da inauguração? obra com vizinho? instalação de cozinha industrial?), 2–3 decisões técnicas, o que saiu do plano e como foi resolvido.
5. Vídeo: opcional (até 60 s, horizontal, para o case; não é obrigatório para lançar).

**Depoimentos — o que mandar (opcional, só reais):** texto de 2–4 frases escrito ou aprovado pelo cliente; nome como pode aparecer (ex.: “Ana S.”) e bairro ou nome do estabelecimento; autorização por escrito (mensagem de WhatsApp com “autorizo a Tyron a publicar” basta); foto do cliente opcional. Vídeo-depoimento: opcional.

### Fases 3 a 7

Conforme seção 13 do brief (domínio, painel v1, painel v2, admin + portfólio, depois).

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
