# Plano de trabalho — Obra Aberta (site público + painel do cliente + rebrand)

Fonte: brief “Obra Aberta” v1 (09/12/2026), entregue pelo Rodrigo na sessão de 11/12/2026. Este plano é separado do `PLANO.central-licitacoes.md`; não misturar os dois.

## Ponto de retomada — 11/12/2026

**Fase 1 commitada (`7fba1a1`). Fase 1.5: migrations 0027/0028 escritas e NÃO aplicadas; código de servidor já usa a sessão.** Pré-checagem ok. Próximo passo: publicar a branch (preview → main) → aplicar 0027 e 0028 → 1.5.04.
**Próxima ação depois da Fase 1: 1.5 — fechar o banco (RLS + buckets), antes de qualquer login de cliente.**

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

## Decisões pendentes (perguntar antes da parte afetada)

1. Modelo de contrato: administração, empreitada ou por obra? (o repo tem `Contrato_Reforma_Tyron_Administracao.docx`) — antes da Fase 5.
2. Bairros atendidos e se Niterói entra — antes da Fase 2.
3. Endereço exibido (rua × só área de atendimento) — antes da Fase 2.
4. Valores dos cases: só % de desvio ou R$ — antes do case Magari.
5. Nome do painel (“Obra Aberta”?) — antes da Fase 4.
6. Favicon: logo atual em 32 px ou ícone simplificado — quando chegarem os arquivos do logo.
7. Laranja `#FF5A1F` ou cobre `#B5562F` — antes do lançamento do site.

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
- [ ] **1.5.02** (escrita, falta aplicar) `is_staff()` + policies “staff faz tudo” no lugar de `anon_all`; views com `security_invoker`. Arquivos `0027_fechar_banco_rls.sql` e `0028_storage_so_equipe_grava.sql`, com `.down.sql`.
- [x] **1.5.02a** Código de servidor que usava o cliente do navegador (acessa como anon): `/admin/propostas`, `/admin/propostas/[id]`, `/admin/acervotecnico` e `/api/propostas*` passam a usar a sessão (`createSupabaseServer` / `exigirEquipe`).
- [ ] **1.5.02b** Antes da Fase 4: as RPCs `security definer` (aprovar_custo_planejado, criar_aditivo, fechar_aditivo, fechar_venda, reabrir_custo_planejado, criar_boletim_medicao, transferir_entre_contas) precisam checar `is_staff()`, senão um cliente logado poderia chamá-las.
- [ ] **1.5.03** Buckets sensíveis privados + URL assinada.
- [ ] **1.5.04** Script de reversão pronto; teste módulo a módulo; teste de que a anon key sem login não lê nada.

- [x] **1.5.05** `/api/propostas` e `/api/propostas/[id]` exigem admin logado (401 sem login).

### Achados fora do escopo (não corrigidos)

- O código consulta tabelas que não existem no banco: `membros` (aba Equipe da obra), `veiculos`, `maquinarios`, `equipamentos`, `licitacao` (singular, no dashboard). Essas telas devem estar vazias ou com erro hoje.
- `materiais`, `medicao_boletins` e `medicao_itens` estavam com RLS ligada e sem policy: nem a equipe acessava pelo app (estoque e boletins de medição). A 0027 libera para a equipe.
- `src/app/api/propostas/route.ts` tem CREA padrão `CREA/RJ 2019103029` — confirmar com o Rodrigo se é o número a usar no site (placeholder `[Nº]` do brief).

- Dashboard (`/admin`) mostra 0 obras ativas: a consulta pede `nome, progresso, cidade`, mas a tabela usa `name` e não tem as outras duas. Já acontecia antes da Fase 1.
- Com a janela estreita, o layout do admin rola na horizontal (sidebar fixa + conteúdo). Já acontecia antes.

### Fase 2 — lembrete

- Ao criar o `/obras` público, restringir o redirect de `/obras` no `src/proxy.ts` aos caminhos com UUID; trocar o redirect de `/` pela home do site.
- No layout do site: `body:has([data-area="site"])` (ou equivalente) para trocar o fundo escuro global do `body` pelo papel.

### Fases 2 a 7

Conforme seção 13 do brief (site público, domínio, painel v1, painel v2, admin + portfólio, depois).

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
