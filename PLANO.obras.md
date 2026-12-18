# Plano de trabalho — Obras (estudo de melhoria e plano de ataque)

Fonte: pedido do Rodrigo em 15/12/2026: estudo da área de Obras, seção por seção, com foco em (1) achar as coisas mais rápido (menu e abas longos demais), (2) um Dashboard mais completo e "premium", (3) um checklist dentro de cada obra e (4) orçamento montado só com insumos e serviços cadastrados, mostrando custo de material, mão de obra e equipamento, com cadastro fácil e rápido. Em 17/12, o Rodrigo trouxe mais cinco ideias (seções E e F; fases OB9 e OB10): gerador de orçamento com IA a partir do histórico, prazo de entrega por insumo (mínimo de 1 semana), previsão de compras e gastos por semana, quinzena e mês, alerta de compra que conta o prazo de entrega e o tempo de cotação, e compra em embalagem fechada (sempre para cima).

Este plano é separado do `PLANO.central-licitacoes.md` e do `PLANO.obra-aberta.md`; não misturar. Onde um item daqui encosta no painel do cliente (Obra Aberta), vale a regra de lá: **o cliente nunca vê custo, margem, BDI ou preço de fornecedor**.

## Ponto de retomada — 17/12/2026 (OB1.07 feita; as ideias de 17/12 viraram as fases OB9 e OB10; próximo: OB1.08)

**Estado:** fase OB0 completa: OB0.01 a OB0.10 no código e conferidas com dados reais (Diário de 15/12 e de 16/12). O Rodrigo commita: a OB1.05 está nos commits `02d996a` (código) e `1665b28` (plano), de 17/12; a aprovação da OB1.01, a OB1.06 e a OB1.07 ainda não foram commitadas. O Rodrigo respondeu as decisões D1 a D11 em 16/12 (tabela "Decisões tomadas"); da D8 nasceu a D12, que só pesa na OB8. A OB0.10 (D11, total = soma das linhas como aparecem) tem a migration 0073, **aplicada** (conferido no banco pela API em 16/12; ver a OB0.10). **OB1.01 a OB1.03:** menu novo em grupos, com um item só, o Catálogo (`/admin/catalogo`, com abas), no lugar de Insumos, Serviços e Referências. O Rodrigo aprovou em 17/12 ("aprovado, gostei"), e o menu novo virou o **padrão para todos**, sem nada no build; `NEXT_PUBLIC_NAV_V2=0` no build devolve todo mundo ao menu antigo (chave de emergência). O admin ainda troca no próprio navegador, pelo pé do menu. Falta a troca definitiva (**OB1.11**): depois de uns dias de uso, apagar o menu antigo e a chave, e redirecionar `/admin/insumos`, `/admin/servicos` e `/admin/referencias` para o Catálogo. **OB1.04 (16/12):** a busca rápida mora no menu novo: Ctrl+K, "/" ou o botão Buscar; acha obra, aba de obra ("magari custo" abre o Custo Real da MAGARI), insumo, serviço, página e ações, sem ligar para acento. **OB1.05 (17/12):** com o menu novo, a obra tem 6 áreas com subabas (Resumo, Orçamento, Planejamento, Execução, Financeiro, Cliente). O endereço guarda a subaba, "voltar" volta à anterior e a obra abre na última subaba usada nela (lembrada no navegador). Com o menu antigo, a barra de 18 abas continua, agora sem fazer a página rolar para o lado. **OB1.06 (17/12):** com o menu novo, o topo da obra é uma linha só (nome, situação, cliente e local, prazo em dias, avanço, PDF e Editar) e fica fixo no alto junto com as áreas ao rolar, a partir de 1024 px. Contratado, Custo planejado e Custo real foram para o Painel (cartão "Financeiro da Obra"). **OB1.07 (17/12):** no topo da obra, o botão laranja "+ Novo" abre Diário de hoje, Pagamento, Medição e Decisão para o cliente, cada uma no formulário que já existia, sem trocar de subaba; depois de gravar, a subaba aberta relê. Pagamento, Medição e Decisão só aparecem para o admin. A busca rápida ganhou "Diário de hoje — <obra>" ("magari hoje"). **Próximo:** a **OB1.08** (o que cada papel vê dentro da obra, D3). **Ideias de 17/12:** as cinco ideias que o Rodrigo teve no carro entraram no estudo como seções E e F e fases **OB9** (compras planejadas, que levou junto a OB7.05) e **OB10** (orçamento com IA). As decisões novas, D13 a D16, só pesam quando chegar a vez delas. A OB1.11 (troca definitiva do menu) espera uns dias de uso. Próxima migration livre: **0075** (em 16/12 a Central usou a 0072 e a 0074, e esta frente a 0073; conferir de novo com `ls supabase/migrations` na hora). Contagem: **17 de 93** itens feitos (a OB1.11 saiu de dentro da OB1.01 em 17/12; também em 17/12 entraram a OB9 e a OB10, com 14 itens, e a OB7.05 foi para dentro da OB9).

## Como usar este plano

- Cada item tem ID (`OB<fase>.<nº>`), caixa, **O que muda**, **Como**, **Pronto quando** e **Teste**. Esforço: **P** (parte de uma sessão), **M** (uma sessão), **G** (duas ou mais).
- Migration: o número só se define na hora de criar. Conferir o próximo livre com `ls supabase/migrations` (outras frentes criam migrations em paralelo: em 15/12 a Central usou a 0068 e a 0070, e o site a 0069; em 16/12 o Obra Aberta usou a 0071, a Central a 0072 e a 0074, e a OB0.10 a 0073; o próximo livre é 0075). Toda migration tem `.down.sql`, teste no PGlite (padrão `scripts/testes-empreendimentos/teste-0065.mjs`) e é aplicada pelo Rodrigo no SQL Editor do projeto TyronGestão. **Nunca** pelo conector MCP da sessão (ele aponta para outro projeto).
- Contas novas ficam em funções puras em `src/lib/` com teste em `scripts/testes-obras/` (padrão `scripts/testes-empreendimentos/teste-viabilidade.ts`).
- Conferir telas com dados reais: o Rodrigo entra uma vez no navegador do app (a sessão fica guardada). O Claude não digita senha.
- Depois de cada entrega: marcar a caixa, escrever no Diário (o que mudou, testes, erros, pendências), atualizar a contagem e o ponto de retomada. `tsc --noEmit` e `eslint` limpos antes de dar como pronto.

## Resumo para o Rodrigo

**O que encontrei**

1. **Muita coisa para procurar.** O menu lateral tem 18 itens soltos. A obra tem 17 abas numa barra que rola para o lado. Não existe busca. A aba aberta não fica no endereço: ao voltar de outra tela, a obra reabre no Dashboard.
2. **O Dashboard da obra mostra pouco, e parte está errada.** O "Progresso físico" do topo fica sempre em 0% (o número nunca chega ao cabeçalho). O avanço é a média simples das etapas: uma etapa de R$ 5 mil pesa igual a uma de R$ 200 mil. A "margem" é saldo de caixa ÷ recebido, não a margem da obra. Não há gráfico, prazo, alerta nem planejado × real.
3. **Três coisas quebradas.** A aba Equipe grava numa tabela que não existe no banco (`membros`). O Início consulta nomes de tabela e de coluna que não existem e mostra quadros vazios (0 obras ativas). O botão "Relatório PDF" da obra não faz nada.
4. **Digitação dupla e dados soltos.** Equipe, funcionários e serviços do Diário são texto livre: não vêm da Gestão de Pessoas nem do cronograma. Valor e % de cada etapa são digitados à mão, sem ligação com a planilha. "Atrasada" é marcada à mão. O valor do contrato existe em dois lugares (campo da obra e total da Venda).
5. **Orçamento.** A regra "só item do catálogo" existe e funciona, mas o custo de cada serviço sai como um número só: a conta do banco soma tudo e não separa material, mão de obra e equipamento (a Lista de Compras já sabe fazer essa conta). O item entra um por vez, com quantidade zero. O catálogo pede código inventado à mão, e se o serviço não existe é preciso sair da obra para cadastrar. Item escolhido da aba Insumos entra sem origem e fica com código e descrição editáveis: é uma brecha na regra "sem digitação livre".
6. **Permissões.** Quem tem papel "funcionário" vê custo, margem e pagamentos de todas as obras, na tela e no banco.
7. **Compras** (visto em 17/12). A Lista de Compras já calcula o "comprar até" (início da etapa menos a antecedência), mas a antecedência é um número só para a obra toda (zero dias na Pavimentação) e não reserva tempo para a cotação. A quantidade sai quebrada (por exemplo, 7,3 sacos) até na solicitação de compra, e não existe previsão do que comprar e gastar por semana ou mês. Na Pavimentação e na MAGARI, nenhum item do Custo Planejado tem composição, então a lista não tem o que abrir em insumos.

**O que proponho** (desenho nas seções A a F; tarefas no checklist)

- **Navegação:** menu em 5 grupos recolhíveis, busca rápida (Ctrl+K) e "obras recentes". Insumos, Serviços e Referências viram um só **Catálogo**. A obra passa de 17 abas para **6 áreas** (Resumo, Orçamento, Planejamento, Execução, Financeiro, Cliente) com subabas. A aba fica no endereço. O topo da obra ganha ações rápidas: **+ Diário de hoje**, **+ Pagamento**, **+ Medição**, **+ Decisão**.
- **Painel da obra:** faixa de saúde (Prazo, Custo, Margem, Caixa, Cliente) com semáforo; números do contrato; curva S (planejado × executado × medido); fluxo de caixa mês a mês; desvio por categoria; alertas com link para resolver; próximos 14 dias; checklist da fase.
- **Checklist da obra:** 5 fases (Comercial → Pré-obra → Execução → Entrega → Pós-obra). Parte dos itens o sistema confere sozinho (ex.: Venda fechada, ART anexada, diário em dia). A outra parte vem de um modelo Tyron editável (ex.: alvará, seguro, reunião de início). Cada item tem responsável, prazo, evidência e um botão que leva à tela onde se resolve.
- **Orçamento:** colunas de Material, Mão de obra e Equipamento em cada item e no total; nova janela de adicionar itens com busca, quantidade e vários itens de uma vez; criar insumo ou serviço sem sair da planilha; código automático; grupos (Alvenaria, Pintura…); aviso de preço desatualizado; começar copiando de outra obra.
- **Compras planejadas** (ideias de 17/12): cada insumo com prazo de entrega (mínimo de 7 dias) e forma de compra (saco de 50 kg, lata de 18 L, barra de 6 m). A lista mostra o que comprar de verdade, em embalagens inteiras e sempre para cima, com a sobra à vista. Cada compra ganha duas datas, "pedir cotação até" e "comprar até", com alerta quando atrasam. E uma previsão de compras e gastos por semana, quinzena e mês, da obra e de todas as obras.
- **Orçamento com IA** (ideia de 17/12): contar a obra em palavras ("reforma do banheiro de 6 m², piso e azulejo até o teto, louças novas") e receber um rascunho do Custo Planejado, só com itens do catálogo e com a conta de cada quantidade, para ajustar e gravar. Feito para quem não monta orçamento detalhado.

**Ordem sugerida:** OB0 correções → OB1 navegação → OB2 painel → OB3 checklist → OB4 orçamento → OB5 ligações → OB6 carteira de obras e Início → OB7 refinos por aba → OB8 permissões no banco. Se o orçamento for a dor mais urgente do dia a dia, a OB4 pode vir logo depois da OB1: ela não depende do painel nem do checklist. As fases novas, OB9 (compras planejadas) e OB10 (orçamento com IA), dependem da OB4 e não da OB5 à OB8: a D16 decide se vêm logo depois da OB4 ou no fim.

## Decisões pendentes (perguntar antes da parte afetada)

| # | Pergunta | Recomendação | Afeta |
| --- | --- | --- | --- |
| D12 | Hierarquia de papéis (pergunta nascida da D8): quando alguém voltar a usar o papel "gestor", o que ele vê nas obras? Hoje não vê nada (nem o menu Obras). | Manter fora das obras até haver alguém nesse papel; aí decidir com o caso real (ex.: tudo menos custo, margem e BDI). Uma tela de papéis em Configurações fica no backlog. | OB8.01, OB1.08 |
| D13 | Orçamento com IA (OB10): pode mandar para a Anthropic, a empresa do Claude, o catálogo e os orçamentos antigos (serviços, quantidades e custos; sem nome, endereço ou telefone de cliente) para gerar o rascunho? E quem vai gerar os rascunhos, com qual papel? (Pela D3, só quem vê custo monta orçamento.) | Sim, só para o admin, com teto mensal (sugestão: US$ 20, de 40 a 100 rascunhos) e registro de cada uso. A conta e a chave na Anthropic ficam com o Rodrigo; o Claude não mexe em chave. | OB10 |
| D14 | Tempo de cotação (OB9): quantos dias reservar para cotar antes do "comprar até"? Um número só para a empresa ou um por insumo? | 3 dias, um número só para a empresa, que dá para mudar em Configurações. Um por insumo só se aparecer um caso real. | OB9.01, OB9.02, OB9.08 |
| D15 | Previsão de gastos (OB9.05): em que data conta cada gasto? | Material na data do "comprar até", pelo custo das embalagens inteiras (com a sobra); se já tem pedido, na data do pagamento combinado (à vista, 7, 14, 30 ou 60 dias). Mão de obra e equipamento divididos por igual nos dias da etapa. | OB9.05, OB9.06 |
| D16 | Ordem: onde entram as fases novas, OB9 (compras planejadas) e OB10 (orçamento com IA)? | Logo depois da OB4, nessa ordem: as duas dependem do catálogo arrumado e da janela "Adicionar itens" da OB4, e não dependem da OB5 à OB8. Pela D7 (ordem OB0 → OB8), ficariam no fim. | Ordem das fases |

## Decisões tomadas

| Data | Decisão |
| --- | --- |
| 15/12/2026 | Estudo e plano em `PLANO.obras.md`, separado dos planos da Central e do Obra Aberta. |
| 15/12/2026 | Avanço físico com **uma regra só**, em `src/lib/indicadoresObra.ts`: média ponderada pela duração das etapas (sem duração, as datas; sem nada, média simples com aviso). É a regra que o app do cliente e o PDF já usavam; o app do cliente passou a chamar a mesma função, e o resultado é igual ao de antes (teste com 2000 casos). O peso pelo valor ficou para a D10, porque mudar só no sistema deixaria o cliente vendo outro número. |
| 15/12/2026 | Topo da obra: "Contratado" só com a Venda fechada (Venda + aditivos fechados, a mesma soma da aba Medições). Venda com itens e ainda aberta aparece como "Venda em aberto"; sem Venda, vale o valor do cadastro, marcado "Valor estimado". |
| 16/12/2026 | **D1:** a obra passa a ter 6 áreas com subabas (proposta A3). |
| 16/12/2026 | **D2:** o checklist só avisa; "Avançar mesmo assim" fica registrado (quem, quando, o que faltava). |
| 16/12/2026 | **D3:** o funcionário não vê custo, margem, BDI, pagamentos nem medições: escondido na tela (OB1.08) e travado no banco (OB8.01). |
| 16/12/2026 | **D4:** código automático sequencial (`INS-00001`, `SRV-00001`); o grupo vira campo próprio. Os códigos que já existem ficam como estão. |
| 16/12/2026 | **D5:** itens do SINAPI/EMOP entram "sem detalhamento", com opção de informar os % na importação; o relatório analítico fica no backlog (OB4.15). |
| 16/12/2026 | **D6:** linha de base do cronograma por botão "Aprovar cronograma" (e "Refazer linha de base", com confirmação e registro). |
| 16/12/2026 | **D7:** mantida a ordem OB0 → OB8. |
| 16/12/2026 | **D8:** o gestor sem Obras no menu é de propósito: o papel foi criado para um analista de licitações, que só via documentação. Hoje está pouco usado, mas o Rodrigo quer manter níveis de acesso no sistema. A OB1.02 não muda o que o gestor vê; o que ele veria nas obras virou a D12. |
| 16/12/2026 | **D9:** as peças novas (menu, painel) usam a cara da marca (laranja `#FF5A1F` e as fontes do site), com o contraste AA do `PLANO.obra-aberta.md`. |
| 16/12/2026 | **D10:** **avanço físico** ponderado só pela duração das etapas, como hoje (o mesmo no sistema, no app do cliente e no PDF; sem migration). **Avanço físico-financeiro** ponderado pelo valor das etapas, como indicador à parte no painel (OB2.01). |
| 16/12/2026 | **D11:** total de planilha = **soma das linhas como aparecem** (cada linha arredondada a 2 casas), em todas as telas, PDFs, medições e no app do cliente (OB0.10). |
| 16/12/2026 | Chave `NAV_V2` (OB1.01): a escolha menu novo ou antigo fica no navegador de cada pessoa (`localStorage`), e o padrão para todos vem de uma variável do build. Com cookie, o servidor já desenharia o menu certo na primeira carga, mas todas as telas do admin passariam a ser montadas a cada pedido. Na fase de teste, um instante do menu antigo ao recarregar a página vale menos que isso. |
| 16/12/2026 | Catálogo (OB1.03): enquanto o menu novo está em teste, `/admin/insumos`, `/admin/servicos` e `/admin/referencias` continuam abrindo as telas de sempre, sem redirecionar. O menu antigo depende delas, e redirecionar agora mudaria a tela de quem não pediu o teste (D1: mostrar antes de trocar). O redirecionamento para a aba certa entra na troca definitiva. |
| 16/12/2026 | Busca rápida (OB1.04), catálogo **na memória**, não no servidor como dizia o "Como": ao abrir, a caixa lê obras, insumos e serviços (só os campos da lista: 198 insumos e 35 serviços hoje) e guarda a leitura; na vez seguinte abre na hora com ela e relê por trás. O `ilike` do banco não ignora acento ("abracadeira" não acharia "Abraçadeira"), e ignorar acento no banco pede migration (`unaccent`). Se o catálogo passar de uns 5.000 itens, volta para o servidor com `unaccent`. |
| 16/12/2026 | Busca rápida (OB1.04) **no menu novo**, não no layout do admin: fica atrás da `NAV_V2` junto com ele (D1) e vai junto na troca definitiva. Feita à mão, sem `cmdk`: o `<dialog>` nativo já cuida do foco, do Esc e de ficar por cima de tudo. |
| 16/12/2026 | Leituras de lista em páginas por um ajudante só, `src/lib/lerTudo.ts`: pede a contagem junto com a 1ª página e busca o resto em paralelo, com a ordem sempre terminada em `id`. Se uma página falha, a leitura inteira volta vazia com o erro, **nunca um total pela metade**: um "—" ou uma lista vazia avisam que algo deu errado; um total menor passaria por certo. |
| 17/12/2026 | Obra em áreas (OB1.05): no menu novo, trocar de subaba muda o endereço pelo histórico do navegador (`pushState`), não pelo `router.replace` do "Como". A A3 pede que "voltar" volte à subaba anterior, e o `replace` não cria esse passo. O histórico do navegador troca na hora, sem pedir a página ao servidor, e o Next acompanha. A barra antiga e o Catálogo continuam sem criar passo. Quando a própria página corrige o endereço (sem aba, ou `?aba=dashboard`), usa `replaceState`, só depois que o Next passa a acompanhar o histórico. |
| 17/12/2026 | Lembrança da subaba (OB1.05) no navegador (`localStorage`, chave `tyron:obra-abas`), como as outras preferências de tela: é hábito de quem usa, não dado da empresa. Guarda até 30 obras; sai a usada há mais tempo. Só o menu novo grava e usa. |
| 17/12/2026 | Menu novo aprovado (OB1.01): virou o padrão no próprio código, não pela variável no build da Cloudflare. Assim vale em todo build sem mexer no painel da Cloudflare; a variável fica só como chave de emergência (`NEXT_PUBLIC_NAV_V2=0`) até a troca definitiva (OB1.11). |
| 17/12/2026 | Topo compacto (OB1.06): Contratado, Custo planejado e Custo real saem do topo e ficam no Painel (cartão "Financeiro da Obra", onde Contratado já estava). A A4 pede uma linha só, e os três valores não cabem nela; no Painel ficam ao lado do medido e do pago. |
| 17/12/2026 | Prazo em dias (OB1.06): dias corridos até o prazo do cadastro, no fuso do Rio. Obra pausada continua contando, porque o prazo do contrato corre; em orçamento, só o início previsto; concluída e cancelada, nada. Amarelo a partir de 7 dias, vermelho no atraso. |
| 17/12/2026 | Topo fixo só a partir de 1024 px (OB1.06): numa tela menor, os 160 a 200 px do bloco tomariam um quarto da altura. |
| 17/12/2026 | Ações rápidas (OB1.07) num botão "+ Novo" que abre a lista, e não 4 botões: a linha do topo já estava cheia em 1280 px (nota da OB1.06). Para o nome longo da Pavimentação continuar inteiro em 1280 px e o topo caber numa linha em 1024 px, o "+ Novo" não tem setinha e, abaixo de 1280 px, mostra só o "+"; o Editar ficou só com o ícone abaixo de 1536 px, como o PDF. |
| 17/12/2026 | No "+ Novo" (OB1.07), Pagamento, Medição e Decisão para o cliente só aparecem para o admin, adiantando a D3 (funcionário não vê pagamento nem medição, e a decisão fala com o cliente). O Diário de hoje é para todos; enquanto o papel carrega, só ele aparece. A OB1.08 faz o mesmo no resto da obra. |
| 17/12/2026 | "Diário de hoje" (OB1.07): se a obra já tem RDO com a data de hoje, abre esse para editar; senão, um novo com o número seguinte ao maior. Um RDO por dia, sem criar outro por engano. |
| 17/12/2026 | Depois de gravar pelo "+ Novo" (OB1.07), a subaba aberta é montada de novo e relê tudo, ao fechar o formulário e só se ela mostra o que foi gravado (`ABAS_AFETADAS`, em `acoesRapidas.ts`). Fazer cada subaba reler sem montar de novo seria mais fino, mas mexeria em 6 telas, entre elas a Obra Aberta, que é de outra frente. |
| 17/12/2026 | Prazo de entrega por insumo com **mínimo de 7 dias**, até para o item de R$ 2 da loja ao lado: o planejamento nunca conta com compra no mesmo dia (ideia do Rodrigo; OB9). |
| 17/12/2026 | Compra em **embalagem fechada**: a lista mostra o que comprar de verdade (sacos, latas, barras inteiras), sempre arredondando para cima, com a sobra à vista; nunca para menos (ideia do Rodrigo; OB9). O orçamento continua na unidade em que se planeja (ex.: kg). O arredondamento vem depois de somar os serviços da mesma compra: 3 × 380 kg = 1.140 kg = 23 sacos de 50 kg, e não 3 × 8 = 24. |
| 17/12/2026 | Gerador de orçamento com IA entra no plano (ideia do Rodrigo; OB10). O resultado é um **rascunho** para ajustar, nunca gravado sem revisão, e só com itens do catálogo (Regra 4); o que faltar no catálogo aparece como sugestão de cadastro. |
| 17/12/2026 | A OB7.05 (situação das solicitações e alerta do "comprar até") foi para a fase OB9 (OB9.07 e OB9.08), junto das outras partes de compra: o alerta precisa saber o que já foi pedido. |
| 15/12/2026 | Princípios do plano: (1) nada digitado duas vezes: o dado nasce num lugar e os outros leem; (2) todo número do painel diz de onde vem e leva até lá com um clique; (3) as 4 regras das planilhas continuam valendo (Custo Real travado até aprovar o Custo Planejado; aditivo só depois da Venda fechada; serviço só de insumos; planilha sem digitação livre); (4) o cliente nunca vê custo, margem ou BDI. |

## Diagnóstico geral

| O que | Hoje |
| --- | --- |
| Itens no menu lateral | 18, numa lista só, sem grupos e sem busca (`src/components/layout/Sidebar.tsx:13`) |
| Abas dentro da obra | 17, numa barra que rola para o lado (`src/components/obras/ObraTabs.tsx:24`) |
| Abas que abrem por link | 3: Obra Aberta, Entrega e Briefing (`src/app/admin/obras/[id]/page.tsx:50`) |
| Telas quebradas | 3: Equipe, quadros do Início, botão Relatório PDF |
| Arquivos mortos em `src/components/obras` | 14 (lista na OB0.06) |
| Dados digitados duas vezes | equipe e funcionários do Diário; serviços do Diário × etapas; valor da etapa × planilha; valor do contrato (obra × Venda) |
| Situações marcadas à mão que o sistema poderia calcular | etapa atrasada, obra atrasada, % financeiro da etapa |

Problemas que atravessam várias telas:

- **T1 — Navegação plana.** Menu e abas sem hierarquia. Sem busca, sem atalho para as obras do dia a dia, sem ações rápidas. A aba não vai para o endereço (não dá para mandar o link de "Custo Real da obra X" nem usar o voltar do navegador).
- **T2 — Indicadores pobres ou errados.** Progresso do topo sempre 0%, média simples de etapas, "margem" de caixa. Nenhum indicador de prazo, nenhuma projeção, nenhum alerta.
- **T3 — Dados soltos.** Diário, Equipe e Cronograma não conversam entre si nem com a planilha. O avanço físico depende de alguém lembrar de atualizar a etapa.
- **T4 — Duas fontes para o mesmo número.** Valor do contrato no campo da obra × Venda + aditivos. O cabeçalho mostra o campo; as medições usam a Venda.
- **T5 — Catálogo lento de alimentar.** Código manual, unidade em texto livre ("m2", "m²" e "M2" viram unidades diferentes), sem grupo, sem data do preço, sem importação em lote, sem criar insumo de dentro do serviço, sem prazo de entrega e sem forma de compra (embalagem).
- **T6 — Permissões.** A regra de acesso do banco (migration 0027) libera planilhas, pagamentos, medições e BDI para `is_staff()` = admin, gestor e funcionário. A tela também não esconde nada da obra por papel.
- **T7 — Visual.** Ícones emoji no menu, cartões todos iguais, spinner em vez de esqueleto de carregamento, estados vazios sem indicar o próximo passo. O admin rola para o lado em janela estreita (achado da Fase 0 do `PLANO.obra-aberta.md`).

## Estudo seção por seção

### 1. Menu lateral (`src/components/layout/Sidebar.tsx`)

- **Hoje:** 18 links numa lista, ícones emoji, botão para recolher (não lembra o estado), visibilidade por papel item a item.
- **Problemas:** lista longa sem agrupamento; Insumos, Serviços e Referências são o mesmo assunto em 3 links; sem busca; sem atalho para as obras em andamento; o gestor não vê Obras (D8).
- **Proposta:** A1, A2 → OB1.02, OB1.03, OB1.04, OB1.10.

### 2. Início (`src/app/admin/page.tsx`)

- **Hoje:** agenda da semana, obras ativas com progresso, contas a pagar da semana, licitações com prazo, documentos vencendo, compras pendentes, contratos ativos.
- **Problemas:** a consulta de obras pede `nome, progresso, cidade` (`:167`), mas a tabela usa `name` e `location`, e `progresso` não existe: o quadro fica vazio e o "progresso médio" é 0%. Consulta `licitacao` (`:185`; o certo é `licitacoes`), `acervotecnico` (`:194`) e `compras` (`:203`), nomes que nenhuma outra parte do sistema usa (o acervo lê `acervo_documentos`; Compras grava em `solicitacoes_compra`). Por isso o Início parece "básico": metade dos quadros não carrega.
- **Proposta:** OB0.02 (corrigir agora) e OB6.03 ("Hoje na Tyron", com alertas de todas as obras).

### 3. Lista de obras (`src/app/admin/obras/page.tsx`)

- **Hoje:** 5 contadores, 8 botões de filtro por situação, tabela (obra, cliente, local, orçamento, prazo, situação).
- **Problemas:** sem busca por nome ou cliente; sem ordenar; não mostra avanço, saúde, fase, próximo marco nem margem; "Atrasadas" só conta o que alguém marcou à mão; nenhum total da carteira (contratado, a medir, a receber).
- **Proposta:** OB6.01, OB6.02.

### 4. Nova obra e Editar obra (`src/app/admin/obras/nova`, `[id]/editar`)

- **Hoje:** cadastro leve (nome e cliente obrigatórios; valor, datas e situação opcionais; depende da `0067`).
- **Problemas:** depois de criar, a obra abre sem dizer o próximo passo; não há "tipo de obra" (reforma de apartamento, construção, comercial), então não dá para aplicar modelos de checklist, de cronograma e de riscos; o valor contratado digitado aqui pode divergir da Venda.
- **Proposta:** tipo de obra e modelos (OB3.01, OB3.04, OB5.06); abrir no Checklist com os próximos passos (OB3.09); valor com uma fonte só (OB5.05).

### 5. Cabeçalho da obra e barra de abas (`ObraHeader.tsx`, `ObraTabs.tsx`, `[id]/page.tsx`)

- **Hoje:** cartão grande com selo, `#id`, nome, cliente, local, início e prazo; botões Editar e Relatório PDF; 4 números (Orçamento Venda, Custo Planejado, Custo Real, Progresso Físico); 17 abas.
- **Problemas:** `progressoFisico` nunca é passado (`[id]/page.tsx:126`), então fica sempre 0%. "Relatório PDF" não tem ação (`ObraHeader.tsx:49`). O `#id` (`:21`) não serve para quem usa. Não diz quantos dias faltam nem quanto atrasou. "Orçamento Venda" mostra o campo da obra, não Venda + aditivos. Os totais de custo são consultados de novo a cada troca de aba e ignoram aditivos.
- **Proposta:** OB0.01, OB0.03, OB0.04, OB1.05 a OB1.07.

### 6. Dashboard da obra (`dashboard/DashboardTab.tsx`)

- **Hoje:** 4 números (Receitas, Despesas, Saldo, Medido), progresso por etapa (6 primeiras), quadro financeiro e as 5 últimas movimentações.
- **Problemas:** "margem" = saldo ÷ receitas (`:40`), que é sobra de caixa e não margem da obra; avanço = média simples (`:48`); nenhum gráfico, prazo, projeção, alerta ou próximo passo; nada clicável; riscos críticos, decisões do cliente pendentes e diário atrasado não aparecem.
- **Proposta:** seção B → OB2.

### 7. Financeiro da obra (`financeiro/FinanceiroTab.tsx`)

- **Hoje:** só leitura. 5 números (recebido, pago, saldo, a receber, a pagar) e a lista de movimentações com comprovante. Fonte única: parcelas do Custo Real, boletins de Medição e rateio de empréstimos. **Bem resolvido** (sem digitação dupla).
- **Problemas:** sem visão no tempo (mês a mês) e sem projeção ("quanto de caixa vou precisar e quando"); sem filtro por período ou situação; vencidos sem destaque.
- **Proposta:** OB2.07 (gráfico no painel) e OB7.04 (fluxo, projeção, filtros).

### 8. Planejamento — cronograma (`planejamento/PlanejamentoTab.tsx`)

- **Hoje:** etapas com datas, % físico, % financeiro, valor, situação, ordem e predecessora; Gantt; contadores; PDF premium do cronograma.
- **Problemas:** situação escolhida à mão (etapa vencida continua "Em andamento"); % físico digitado sem ligação com o Diário; valor digitado sem ligação com a planilha (a Lista de Compras já liga item → etapa); % financeiro digitado, embora as Medições saibam o medido; sem linha de base; sem histórico do avanço (não dá para desenhar a curva executada no tempo); sem modelo de etapas por tipo de obra; ordem digitada à mão.
- **Proposta:** OB2.02 (linha de base e histórico), OB5.03, OB5.04, OB5.06, OB5.07, OB7.10.

### 9. Medições (`medicao/MedicoesTab.tsx`)

- **Hoje:** boletins sobre a Venda + aditivos fechados; espelho por item (contratado, medido, saldo); rascunho → aprovado → pago com conta e comprovante.
- **Problemas:** o boletim é preenchido item a item, do zero; não sugere o que medir pelo avanço físico; não existe PDF do boletim para o cliente; o painel não mostra quando cabe a próxima medição.
- **Proposta:** OB7.02; alerta "medição do mês" (OB2.09).

### 10. Planilha de Venda e BDI (`planilhas/PlanilhaTab.tsx`, `BdiModal.tsx`)

- **Hoje:** categorias e itens só do catálogo (Serviços, Insumos, SINAPI, EMOP); BDI pela fórmula do TCU aplicado sobre o Custo Planejado; Fechar Venda trava a planilha; PDF resumo e completo.
- **Problemas:** custo sem divisão material/mão de obra/equipamento; adicionar é um item por vez, com quantidade 0 (`:281`), e a janela fecha a cada item (`:297`); item da aba Insumos entra com `origem` vazia e fica com código e descrição editáveis (o banco aceita `origem` vazia por causa de linhas antigas); excluir item não pede confirmação (`:333`); campos numéricos em formato americano (`type=number`, `:75`), sem "salvando/salvo"; sem busca dentro da planilha; sem margem por item (venda × custo).
- **Proposta:** seção D → OB4.

### 11. Custo Planejado

- **Hoje:** mesma planilha, com Aprovar (trava e libera o Custo Real) e Reabrir (com dupla confirmação se o Custo Real já tem dados).
- **Problemas:** os mesmos da Venda; e nenhuma visão "para onde vai o dinheiro" (material × mão de obra × equipamento, curva ABC dos itens mais caros).
- **Proposta:** OB4.

### 12. Custo Real e pagamentos (`planilhas/CustoRealTab.tsx`, `PagamentosModal.tsx`)

- **Hoje:** planilha + coluna "Pago / Total" + parcelas com conta e comprovante obrigatórios para "pago"; aviso quando a soma das parcelas não bate com o item.
- **Problemas:** não mostra o planejado ao lado, embora o vínculo exista (`origem_custo_item_id`, migration 0002); sem desvio por item e categoria; sem filtro "pendentes / vencendo"; para lançar um pagamento é preciso achar o item na planilha.
- **Proposta:** OB7.01 e a ação rápida "+ Pagamento" (OB1.07).

### 13. Lista de Compras (`compras-obra/ListaComprasTab.tsx`)

- **Hoje:** explode os serviços do Custo Planejado em insumos (consolidada, por serviço, por cronograma), já separa material, mão de obra e equipamento, gera solicitação de compra (depósito ou obra → Custo Real), PDF e CSV.
- **Problemas:** não mostra a situação das solicitações geradas; "comprar até" vencendo não vira alerta.
- **Visto em 17/12:**
  - A antecedência de compra é um número só para a obra toda (`obras.compra_lead_dias`, da migration 0015, que está aplicada). Na Pavimentação está em zero.
  - Não há tempo reservado para a cotação.
  - A quantidade sai quebrada (ex.: 7,3 sacos), e a solicitação de compra leva o número quebrado.
  - Não há previsão por semana, quinzena ou mês.
  - Na Pavimentação, o Custo Planejado inteiro (R$ 371.474,38) está "sem detalhamento": nenhum item tem composição, e a lista abre 0 serviços. Na MAGARI também (Diário de 16/12).
- **Proposta:** fase OB9 (compras planejadas, seção E), que levou junto a OB7.05; alertas pelo motor da OB2.09.

### 14. Aditivos (`planilhas/AditivosTab.tsx`)

- **Hoje:** cria aditivo depois da Venda fechada; cada aditivo é uma planilha própria; Fechar Aditivo.
- **Problemas:** sem motivo e sem prazo (dias) do aditivo; a aprovação pelo cliente já existe no Obra Aberta (decisão ligada ao aditivo, `obra_decisoes.aditivo_planilha_id`), mas não aparece aqui: é preciso ir a outra aba para mandar e para ver a resposta; não mostra o impacto no contrato (% do contratado).
- **Proposta:** OB7.03.

### 15. Memória de Cálculo (`memoria/MemoriaCalculoTab.tsx`)

- **Hoje:** escolhe a planilha; cada item tem linhas com fórmula; compara a soma com a quantidade da planilha; "Aplicar à planilha"; PDF.
- **Problemas:** fica longe da planilha (outra aba); sem fórmulas prontas (parede descontando vãos, piso, rodapé, volume).
- **Proposta:** abrir pela linha da planilha (OB4.12) e modelos de fórmula (OB7.08).

### 16. Equipe (`equipe/EquipeTab.tsx`, `services/equipeService.ts`)

- **Hoje:** cadastro de membros por obra (nome, cargo, CREA/CAU, especialidade, telefone, e-mail) na tabela `membros` (`equipeService.ts:18`).
- **Problemas:** a tabela `membros` não existe no banco (achado da Fase 0 do `PLANO.obra-aberta.md`; nenhuma migration a cria), então a aba não lista nem grava. Mesmo funcionando, seria digitação dupla de quem já está na Gestão de Pessoas e de empreiteiros que já estão em Fornecedores.
- **Proposta:** OB0.05 (esconder até refazer) e OB5.01 (equipe ligada a Pessoas e Fornecedores, alimentando o Diário).

### 17. Docs & Contratos (`documentos/DocumentosTab.tsx`)

- **Hoje:** envio de arquivo (armazenamento privado) ou link; tipos contrato, projeto, ART/RRT, foto, planilha, outro; marcar visível ao cliente.
- **Problemas:** não diz quais documentos obrigatórios faltam; sem validade (seguro, alvará) nem aviso de vencimento; faltam tipos (alvará, autorização do condomínio, seguro, laudo de vizinhança, as built, nota fiscal).
- **Proposta:** OB7.06 e itens automáticos no Checklist (OB3.02).

### 18. Diário de Obra — RDO (`diario/DiarioTab.tsx`)

- **Hoje:** RDO numerado com responsável, clima de manhã e de tarde, temperatura, efetivo, horas, funcionários (texto), serviços executados (texto + %), ocorrências, observações, fotos com legenda (o cliente vê), impressão em PDF.
- **Problemas:** tudo digitado do zero a cada dia; funcionários não vêm da equipe; serviços não vêm do cronograma, então o % do diário não atualiza a etapa; sem "copiar do dia anterior"; formulário longo para o celular; sem aviso de diário atrasado.
- **Proposta:** OB5.02.

### 19. Riscos (`riscos/RiscosTab.tsx`)

- **Hoje:** matriz probabilidade × impacto (1 a 25), categorias, situação, plano de mitigação, responsável, prazo, custo estimado, filtros. **Bem feita.**
- **Problemas:** isolada: riscos críticos não aparecem no Dashboard; ocorrência do Diário não vira risco; sem riscos-modelo por tipo de obra.
- **Proposta:** alertas no painel (OB2.09), "virar risco" (OB5.02), modelos (OB7.07).

### 20. Briefing (`briefing/BriefingTab.tsx`)

- **Hoje:** libera o briefing ao cliente, mostra as respostas e o diagnóstico de projetos e documentos (tenho / em elaboração / vou contratar / quero apoio Tyron…).
- **Problemas:** o diagnóstico não vira tarefa: "vou contratar projeto elétrico" fica só como resposta.
- **Proposta:** OB3.03.

### 21. Obra Aberta (`obra-aberta/ObraAbertaTab.tsx`)

- **Hoje:** capa e mensagem, pessoas com acesso, decisões, diário no painel, documentos no painel, avisos por e-mail, fotos guardadas.
- **Problemas:** página longa sem índice; decisões pendentes e acessos não aparecem no Dashboard da obra; não há prévia "como o cliente vê".
- **Proposta:** OB7.09; decisões no painel (OB2.05, OB2.09).

### 22. Entrega (`entrega/EntregaTab.tsx`)

- **Hoje:** situação, vistoria final, data da entrega, termo assinado, manual, sistemas com garantias e manutenções (modelo Tyron), pendências da vistoria, publicar para o cliente. **Bem resolvida.**
- **Problemas:** pendências, termo e recebimento não alimentam um "o que falta para entregar".
- **Proposta:** fase Entrega do Checklist (OB3.02).

### 23. Catálogo — Insumos (`app/admin/insumos`, `components/insumos/InsumoModal.tsx`)

- **Hoje:** lista com filtro por tipo e busca; cadastro com código digitado (`InsumoModal.tsx:91`), tipo, descrição, unidade (texto livre), valor e situação. Compras atualiza o preço quando a entrega é confirmada (migration 0011).
- **Problemas:** código inventado à mão; unidade livre; sem grupo; sem data do último preço nem histórico; sem importação em lote; sem aviso de duplicado; sem prazo de entrega e sem forma de compra (embalagem).
- **Visto em 17/12:** 198 insumos (179 materiais, 12 de mão de obra e 7 equipamentos) e 35 serviços.
  - O cimento está cadastrado por saco ("Cimento CPIII - 50kg", unidade UN, R$ 35,00).
  - Unidades misturadas: "kg" e "KG", "M" e "m".
  - O tijolo cerâmico 9x19x29 cm aparece duas vezes: ALV-0002 a R$ 1,70 e ALV-0005 a R$ 1,10.
- **Proposta:** OB4.01, OB4.05, OB4.07, OB4.08, OB4.10, OB4.11; prazo e embalagem na OB9.01 e na OB9.03.

### 24. Catálogo — Serviços (`app/admin/servicos`, `components/servicos/ServicoModal.tsx`)

- **Hoje:** composição de insumos e de outros serviços (subserviço, migration 0017), custo derivado pela view `servicos_custo`.
- **Problemas:** o custo sai como um número só (a view soma tudo: `0017_servico_dentro_de_servico.sql:81`); código digitado (`ServicoModal.tsx:162`); para usar um insumo que não existe é preciso sair, cadastrar e voltar; sem duplicar serviço; sem grupo; sem "usado em N obras".
- **Proposta:** OB4.01, OB4.05, OB4.06, OB4.09.

### 25. Catálogo — Referências SINAPI/EMOP (`app/admin/referencias`)

- **Hoje:** importação colando do Excel/CSV (código, descrição, unidade, valor), por mês, ano, UF e rótulo.
- **Problemas:** só o valor total, sem divisão material/mão de obra/equipamento; a janela de escolha carrega a versão inteira no navegador para buscar.
- **Proposta:** D5; busca no servidor dentro da OB4.04.

## A. Navegação: menos procura

### A1. Menu lateral em grupos

| Grupo | Itens | Antes |
| --- | --- | --- |
| (topo) | Início · Buscar (Ctrl+K) · Obras recentes (as 3 últimas abertas) | Início |
| Obras | Obras · Empreendimentos · Catálogo (Insumos, Serviços, Referências) | 5 links |
| Suprimentos | Compras · Estoque | 2 |
| Financeiro | Financeiro · Bancos · Empréstimos | 3 |
| Comercial | Pedidos do site · Propostas e Contratos · Licitações | 3 |
| Empresa | Agenda · Gestão de Pessoas · Documentos Gerais · Configurações | 4 |

18 links viram 15, em 5 grupos recolhíveis. Só o grupo da página atual fica aberto. Ícones da biblioteca `lucide-react` (já instalada) no lugar dos emojis. O menu lembra se estava recolhido.

### A2. Busca rápida (Ctrl+K ou "/")

Uma caixa no meio da tela que acha:

- obra pelo nome ou pelo cliente;
- aba de uma obra ("joá custo real" abre o Custo Real da Casa Joá);
- insumo ou serviço pelo código ou pela descrição;
- ações: "nova obra", "novo insumo", "diário de hoje — Casa Joá".

Setas ↑ ↓, Enter abre, Esc fecha.

### A3. A obra em 6 áreas

| Área | Subabas | Para quê | Funcionário vê (D3) |
| --- | --- | --- | --- |
| **Resumo** | Painel · Checklist | onde estou, o que falta | Painel sem valores · Checklist |
| **Orçamento** | Venda · Custo Planejado · Memória de Cálculo | montar e travar o orçamento | não |
| **Planejamento** | Cronograma · Lista de Compras | quando fazer e o que comprar | Cronograma · Lista sem preços |
| **Execução** | Diário · Equipe · Riscos · Documentos | o dia a dia no canteiro | sim |
| **Financeiro** | Resumo · Custo Real · Medições · Aditivos | dinheiro que entra e que sai | não |
| **Cliente** | Briefing · Obra Aberta · Entrega | o que o cliente vê e responde | não |

Regras:

- O endereço guarda a subaba: `/admin/obras/<id>?aba=custo-real`. Os ids de hoje continuam (só `dashboard` vira `painel`, com o antigo redirecionando). Assim os links que já existem (`?aba=obra-aberta`, `?aba=briefing` dos e-mails, `?aba=entrega`) seguem funcionando.
- Voltar do navegador volta para a subaba anterior. F5 mantém a aba.
- Ao abrir a obra: a última subaba usada naquela obra; na primeira vez, o Painel.
- A área que importa na fase atual ganha um ponto de destaque (Em orçamento → Orçamento; A iniciar → Planejamento; Em andamento → Execução; Concluída → Cliente).
- Cabeçalho compacto e barra de áreas fixos no topo ao rolar.

*Na OB1.05 (17/12):* a área Cliente ganhou a subaba Chamados, que chegou depois do estudo. O Checklist entra no Resumo com a OB3; até lá, o Resumo tem só o Painel.

### A4. Cabeçalho compacto e ações rápidas

Uma linha: nome · situação · fase do checklist · cliente · local · "faltam 42 dias" ou "atrasada 9 dias" · avanço físico real. Botões: **+ Diário de hoje**, **+ Pagamento**, **+ Medição**, **+ Decisão para o cliente**, **Relatório PDF**, **Editar**. Cada ação abre o formulário que já existe, sem trocar de aba (ex.: "+ Pagamento" pede o item do Custo Real numa busca e abre o `PagamentosModal`).

## B. Painel da obra (Dashboard premium)

### B1. Desenho

```
┌ SAÚDE ────────────────────────────────────────────────────────────────────────────────┐
│ PRAZO ● −6 p.p.     CUSTO ● +4,2%      MARGEM ● 18% → 15%   CAIXA ● −R$ 38 mil   CLIENTE ● 2 decisões │
└───────────────────────────────────────────────────────────────────────────────────────┘
┌ Contratado ─────┐ ┌ Medido ─────────┐ ┌ Recebido ───────┐ ┌ Custo pago ──────┐ ┌ Comprometido ─┐
│ R$ 1.240.000    │ │ 46% · R$ 570 mil │ │ R$ 498 mil       │ │ R$ 402 mil        │ │ R$ 61 mil      │
│ venda + 2 adit. │ │ falta R$ 670 mil │ │ a receber 72 mil │ │ de 1,02 mi plan.  │ │ vence em 30 d  │
└─────────────────┘ └──────────────────┘ └──────────────────┘ └───────────────────┘ └────────────────┘
┌ Curva S ──────────────────────────────────────────┐ ┌ Fase e checklist ──────────────┐
│ planejado (linha de base) · executado · medido      │ │ Execução · 14 de 19 feitos     │
│ · custo pago, com a linha de "hoje"                 │ │ faltam: medição de dezembro…   │
└─────────────────────────────────────────────────────┘ └────────────────────────────────┘
┌ Fluxo de caixa mês a mês ─────────────────────────┐ ┌ Custo por categoria ───────────┐
│ entradas × saídas + saldo acumulado;               │ │ planejado × real, maior        │
│ previsto em tracejado                              │ │ estouro primeiro               │
└─────────────────────────────────────────────────────┘ └────────────────────────────────┘
┌ Alertas ───────────────────┐ ┌ Próximos 14 dias ──────────┐ ┌ Atividade recente ─────────┐
│ ● Revestimento 6 dias       │ │ 18/12 começa Pintura        │ │ ontem: RDO nº 41            │
│   atrasada        [ver →]   │ │ 20/12 comprar porcelanato   │ │ 12/12: pagamento R$ 8 mil   │
└─────────────────────────────┘ └─────────────────────────────┘ └─────────────────────────────┘
```

Tudo é clicável e leva à tela de origem. Para o funcionário (D3), o painel mostra só prazo, avanço, alertas de campo, próximos 14 dias e checklist, sem valores.

### B2. Indicadores: conta e fonte

| Indicador | Conta | De onde vem | Já existe? |
| --- | --- | --- | --- |
| Contratado | Venda fechada + aditivos fechados. Sem Venda: valor da obra, marcado "estimado" | `getContratoMedicao` | sim |
| Medido / a medir | Σ boletins aprovados e pagos; % do contratado | `getMedicaoResumo` | sim |
| Recebido / a receber | boletins pagos / aprovados + rateio de empréstimos | `getResumoFinanceiroObra` | sim |
| Custo orçado | total do Custo Planejado aprovado | planilha | sim |
| Custo pago / comprometido | parcelas pagas / pendentes e atrasadas | `getResumoFinanceiroObra` | sim |
| Avanço físico executado | Σ(valor da etapa × % físico) ÷ Σ valor. Sem valores nas etapas: média simples, com aviso | etapas | conta nova |
| Avanço planejado para hoje | Σ(valor × parte do prazo da etapa já decorrida, pela linha de base) ÷ Σ valor | etapas + linha de base | conta nova |
| Desvio de prazo | executado − planejado (pontos percentuais) e término projetado no ritmo atual | idem | conta nova |
| Projeção do custo final | "no ritmo atual a obra custa R$ X": custo orçado ÷ índice de custo, com índice = (avanço × custo orçado) ÷ (pago + comprometido). Só aparece depois de 10% de avanço | idem | conta nova |
| Margem prevista × projetada | (contratado − custo orçado) ÷ contratado; e o mesmo com a projeção | idem | conta nova |
| Caixa da obra | recebido − pago; pior ponto do saldo acumulado (necessidade de caixa) | movimentações com data | conta nova |
| Cliente | decisões pendentes e vencidas, último aviso enviado, briefing respondido | `obra_decisoes`, `obra_avisos`, `obra_briefing` | dados sim |
| Diário | dias desde o último RDO | `diarios_obra` | dados sim |

### B3. Semáforos (ajustáveis depois em Configurações)

| Sinal | Verde | Amarelo | Vermelho |
| --- | --- | --- | --- |
| Prazo | desvio ≥ −5 p.p. | −5 a −15 p.p. | < −15 p.p. ou prazo vencido |
| Custo | projeção ≤ orçado | até +5% | acima de +5% |
| Margem | projetada ≥ prevista − 2 p.p. | até −5 p.p. | abaixo disso |
| Caixa | saldo ≥ 0 e o que entra em 30 dias cobre o que sai | não cobre | saldo < 0 sem recebimento previsto |
| Cliente | nenhuma decisão vencida | decisões pendentes | decisões vencidas |

### B4. Alertas (um motor só, usado pelo Painel, pelo Início e pelo Checklist)

Etapa atrasada (fim passou e % < 100) · etapa que já devia ter começado · item do Custo Real 10% acima do planejado · parcela vencida · boletim aprovado e não pago há mais de 30 dias · compra com "comprar até" em 7 dias e sem solicitação (com a OB9: "pedir cotação até" em 3 dias sem solicitação, ou "comprar até" vencido sem pedido; regras da E5) · decisão do cliente vencida · risco crítico sem plano · último RDO há mais de 3 dias úteis (obra em andamento) · documento obrigatório da fase faltando · obra em andamento com Venda aberta ou Custo Planejado não aprovado · valor da obra ≠ total da Venda.

### B5. Direção visual

Coerente com o admin escuro de hoje, ou com a marca (D9). Números grandes em fonte mono. Uma cor por significado: verde = bom/entrada, vermelho = ruim/saída, âmbar = atenção, azul = medido/neutro. Gráficos com `recharts` (já instalado), seguindo o guia de visualização (skill `dataviz`): eixos limpos, valores em R$ no formato brasileiro, contraste AA. Esqueleto de carregamento no lugar do spinner. Estados vazios com o próximo passo ("Sem etapas ainda — montar cronograma →"). Antes de codar os gráficos: protótipo com os dados de uma obra real para o OK do Rodrigo (OB2.04).

## C. Checklist da obra

### C1. Fases

| Fase | Situação da obra | Objetivo |
| --- | --- | --- |
| 1. Comercial | Em orçamento | sair com contrato assinado e orçamento travado |
| 2. Pré-obra | A iniciar | começar sem susto: documentos, compras, equipe, cliente com acesso |
| 3. Execução | Em andamento, Atrasada, Paralisada | rotina sob controle: diário, medição, pagamentos, decisões |
| 4. Entrega | Em andamento → Concluída | entregar sem pendência, com termo e garantias |
| 5. Pós-obra | Concluída | contas fechadas, garantias acompanhadas, reputação |

### C2. Tipos de item

- **Automático:** o sistema confere sozinho. Não dá para marcar à mão; só "não se aplica", com motivo.
- **Modelo Tyron:** vem do modelo do tipo de obra; marca-se feito, com evidência opcional.
- **Avulso:** criado só nesta obra (ex.: vindo do briefing).

Cada item tem: título, fase, obrigatório (sim/não), responsável, prazo (data ou "X dias antes do início"), situação (pendente / feito / não se aplica), evidência (documento da obra ou foto), observação, quem marcou e quando, e o botão **Resolver →**.

### C3. Itens automáticos (primeira versão)

| Fase | Item | Como o sistema confere | Resolver em |
| --- | --- | --- | --- |
| Comercial | Briefing liberado ao cliente | existe linha em `obra_briefing` | Cliente › Briefing |
| Comercial | Briefing respondido | `obra_briefing.enviado_em` preenchido | Cliente › Briefing |
| Comercial | Custo Planejado montado | Custo Planejado com itens e total > 0 | Orçamento › Custo Planejado |
| Comercial | BDI definido | existe `venda_bdi` da obra | Orçamento › Venda |
| Comercial | Venda fechada | planilha `venda` com situação `fechada` | Orçamento › Venda |
| Comercial | Contrato anexado | documento tipo `contrato` em `documentos_obras` | Execução › Documentos |
| Comercial | Valor da obra igual à Venda | diferença menor que 1% | Editar obra |
| Pré-obra | Custo Planejado aprovado | planilha `custo_planejado` com situação `aprovada` | Orçamento › Custo Planejado |
| Pré-obra | Cronograma montado | etapas com datas e valor | Planejamento › Cronograma |
| Pré-obra | Cronograma aprovado | linha de base gravada (OB2.02) | Planejamento › Cronograma |
| Pré-obra | Etapas somam o contratado | diferença menor que 1% | Planejamento › Cronograma |
| Pré-obra | ART anexada | documento tipo `art` | Execução › Documentos |
| Pré-obra | Custo Real espelhado | `obras.custo_real_espelho` preenchido ou Custo Real com itens | Financeiro › Custo Real |
| Pré-obra | Serviços ligados às etapas | itens do Custo Planejado com `etapa_id` | Planejamento › Lista de Compras |
| Pré-obra | Primeiras compras geradas | solicitação de compra gerada pela lista | Planejamento › Lista de Compras |
| Pré-obra | Equipe definida | pessoas na Equipe (depois da OB5.01) | Execução › Equipe |
| Pré-obra | Cliente com acesso ao painel | `obra_acessos` ativo com `convite_enviado_em` | Cliente › Obra Aberta |
| Pré-obra | Painel do cliente ligado | `obra_painel.ativo` | Cliente › Obra Aberta |
| Execução | Diário em dia | último RDO há no máximo 3 dias úteis | Execução › Diário |
| Execução | Nenhuma etapa atrasada | regra de etapa atrasada | Planejamento › Cronograma |
| Execução | Medição do mês emitida | boletim no mês corrente (a partir do 2º mês) | Financeiro › Medições |
| Execução | Nenhuma parcela vencida | parcelas `atrasado` = 0 | Financeiro › Custo Real |
| Execução | Recebimentos em dia | boletim aprovado não pago há mais de 30 dias = 0 | Financeiro › Medições |
| Execução | Decisões do cliente em dia | decisões vencidas = 0 | Cliente › Obra Aberta |
| Execução | Riscos críticos com plano | nível ≥ 15 com plano de mitigação | Execução › Riscos |
| Execução | Custo dentro do plano | desvio ≤ 5% | Financeiro › Custo Real |
| Entrega | Entrega iniciada | existe `obra_entrega` | Cliente › Entrega |
| Entrega | Vistoria final marcada | `obra_entrega.vistoria_em` | Cliente › Entrega |
| Entrega | Pendências resolvidas | `obra_vistoria_pendencias` todas com `resolvida_em` | Cliente › Entrega |
| Entrega | Manual e garantias publicados | `obra_entrega.manual_publicado_em` | Cliente › Entrega |
| Entrega | Termo assinado anexado | `obra_entrega.termo_documento_id` | Cliente › Entrega |
| Entrega | Cliente confirmou o recebimento | `obra_entrega.recebido_em` | Cliente › Entrega |
| Entrega | Todas as etapas a 100% | % físico de todas = 100 | Planejamento › Cronograma |
| Entrega | Última medição emitida | medido = contratado | Financeiro › Medições |
| Pós-obra | Tudo recebido | a receber = 0 | Financeiro › Resumo |
| Pós-obra | Tudo pago | a pagar = 0 | Financeiro › Custo Real |

### C4. Modelo Tyron (itens manuais sugeridos; o Rodrigo revisa antes de semear)

- **Comercial:** visita técnica feita · levantamento/medidas do local · proposta enviada · reunião de apresentação da proposta · contrato assinado pelas duas partes · sinal recebido.
- **Pré-obra:** autorização do condomínio e plano de reforma entregue ao síndico (reforma em apartamento; NBR 16280 — conferir) · alvará/licença da prefeitura (construção) · seguro da obra · vistoria cautelar dos vizinhos · reunião de início com o cliente · proteção de áreas comuns e elevador · ligações provisórias de água e luz · empreiteiros contratados · placa da obra (construção).
- **Execução:** testes antes de fechar (estanqueidade da impermeabilização, pressão da hidráulica, elétrica e quadro) · conferência de projetos atualizados com o cliente.
- **Entrega:** limpeza fina · projetos atualizados (as built) · baixa da ART · devolução de chaves e controles · encerramento com o condomínio.
- **Pós-obra:** pesquisa de satisfação · depoimento e fotos para o site (com autorização) · lições aprendidas (custo final × planejado, prazo) · arquivo dos documentos.

### C5. Banco (migration nova)

- `obras.tipo_obra` (reforma de apartamento, reforma de casa, construção, comercial, outro).
- `checklist_modelos` (nome, tipo de obra, ativo) e `checklist_modelo_itens` (fase, título, descrição, obrigatório, regra automática ou vazio, prazo relativo, papel responsável, ordem).
- `obra_checklist_itens` (obra, fase, título, descrição, obrigatório, regra, situação, motivo, responsável, prazo, feito em/por, documento de evidência, observação, origem modelo/avulso, ordem).
- Situação dos automáticos é **calculada na leitura**; só "não se aplica" e o motivo ficam gravados. Acesso: equipe (`is_staff`). Nenhuma função `painel_*` expõe o checklist ao cliente.

### C6. Tela (Resumo › Checklist)

Linha de fases no topo (Comercial ✓ → **Pré-obra 7/12** → Execução → Entrega → Pós-obra). Fase atual aberta, as outras recolhidas. Filtros: pendentes, obrigatórios, meus, atrasados. Cada linha: ícone (automático ⚙ / manual ☐), título, responsável, prazo, 📎 evidência, **Resolver →**. Botão "Avançar para Execução" muda a situação da obra, com aviso se faltar obrigatório (D2).

## D. Orçamento: custo por material, mão de obra e equipamento, e cadastro rápido

### D1. Banco (migration nova)

1. `servicos_custo` ganha 3 colunas no fim: `custo_material`, `custo_mao_de_obra`, `custo_equipamento`. É a mesma explosão recursiva de hoje, somando por `insumos.tipo`. `custo_unitario` continua (= soma dos três). O Postgres aceita `create or replace view` com colunas novas no fim, então as telas atuais não mudam.
2. `planilha_itens` ganha `custo_material`, `custo_mao_de_obra` e `custo_equipamento`: valores unitários congelados na hora da escolha, como o `valor_unitario` de hoje. Insumo direto: 100% no seu tipo. SINAPI/EMOP: vazio ("sem detalhamento") até a D5.
3. Se alguém muda o valor unitário na planilha (margem, negociação), as 3 partes são reescaladas na mesma proporção: material + mão de obra + equipamento = valor unitário, sempre.
4. Fecha a brecha da aba Insumos: `planilha_itens.insumo_id` + origem `insumo` no CHECK. Assim o item de insumo também fica com código e descrição travados. Os itens já gravados sem origem continuam como estão.
5. `insumos.grupo`, `insumos.preco_atualizado_em` (gatilho: muda quando o preço muda), `servicos.grupo`.
6. Código automático (D4): sequência por tabela e valor padrão no `codigo`, começando acima do maior código numérico atual. Continua editável para quem quiser.
7. Itens antigos: sem preenchimento retroativo nas planilhas travadas. A tela mostra a divisão "pelo catálogo atual" (marcada assim) para itens com `servico_id`, usando a explosão de `src/lib/listaCompras.ts`.

### D2. Planilha (Venda, Custo Planejado, Custo Real, Aditivo)

- Botão **Detalhar custo**: 3 colunas por item (total da linha) e por categoria, com % no rodapé. Faixa no topo: Total · Material x% · Mão de obra y% · Equipamento z% (mesmo visual da Lista de Compras).
- Ícone "preço mudou" quando o catálogo mudou desde a escolha. Botão **Atualizar preços do catálogo** (só em rascunho), com prévia antes/depois.
- Campos numéricos no formato brasileiro (1.234,56); Enter e Tab descem para a próxima linha; indicação "salvando… / salvo".
- Excluir item com "Desfazer" em vez de sumir na hora.
- Busca dentro da planilha; recolher e expandir todas as categorias.
- Arrastar para reordenar e mudar de categoria (`@dnd-kit/core` já instalado).
- Na Venda (só admin): coluna Margem (preço de venda × custo do item de origem).
- Ícone **ƒ** na linha abre a Memória de Cálculo daquele item ao lado.

### D3. Nova janela "Adicionar itens"

- Abre com a busca focada. Sem busca, mostra "Usados nesta obra" e "Mais usados".
- Filtros: Serviços · Insumos · SINAPI · EMOP · Grupo.
- Cada resultado: código, descrição, unidade, custo unitário e uma barrinha material/mão de obra/equipamento.
- Clique ou Enter põe o item numa **cesta** à direita, com campo de quantidade. ↑ ↓ navegam. "Adicionar 6 itens" grava todos de uma vez (inserção em lote).
- Não achou? **+ Criar serviço "texto buscado"** ou **+ Criar insumo** abre o cadastro rápido ao lado, já com o texto. Ao salvar, o item novo cai na cesta.
- A Regra 4 continua: a planilha só recebe item de catálogo. O cadastro rápido grava no catálogo (com código) antes de ir para a planilha.

### D4. Cadastro rápido

- **Insumo:** descrição, tipo (3 botões), unidade (lista padrão com busca), preço, grupo. Código automático. Enter salva.
- **Serviço:** descrição, unidade, grupo. Composição digitando o nome do insumo (busca), ou criando o insumo na mesma linha ("+ criar 'Argamassa AC-III' como material"). Custo por material, mão de obra e equipamento ao vivo. **Salvar e usar.**
- **Duplicar serviço** (ex.: "Porcelanato 60×60" → "Porcelanato 90×90", trocando um insumo).
- **Importar colando do Excel:** insumos (código opcional, descrição, tipo, unidade, preço, grupo) e composições (código do serviço, código do insumo, coeficiente), com prévia e aviso de duplicados. Mesmo padrão do importador de Referências (`src/lib/parseReferencia.ts`).
- **Aviso de parecido** ao cadastrar: "Já existe 'Cimento CP II 50 kg' — usar esse?" (ignora acentos, espaços, caixa e escrita da unidade).
- **Página Catálogo** única com abas Insumos | Serviços | Referências; colunas de material, mão de obra e equipamento nos serviços; "preço de X dias" (âmbar acima de 90); "usado em N obras"; inativar em vez de excluir quando usado.

### D5. Começar rápido

Planilha vazia oferece **Copiar de outra obra** (Custo Planejado de uma obra anterior, com ou sem quantidades; preços do catálogo de hoje ou os da obra de origem). Depois, **Modelos de orçamento** ("Banheiro completo", "Cozinha") salvos a partir de uma planilha.

## E. Compras planejadas: prazo, embalagem, previsão e alerta (ideias de 17/12)

Hoje a Lista de Compras abre o Custo Planejado em insumos e dá uma data por etapa: "comprar até" = início da etapa − antecedência da obra. As ideias de 17/12 levam a conta para cada insumo e para o caixa.

### E1. Prazo de entrega por insumo

- Cada insumo diz quantos dias leva da compra até chegar na obra. **Mínimo de 7 dias**, até para o item de R$ 2 da loja ao lado (regra do Rodrigo): assim toda compra entra no planejamento.
- Insumo novo nasce com 7 dias. A antecedência de hoje, que é uma só por obra, vira uma folga extra daquela obra (ex.: obra longe), somada ao prazo do insumo; zero na maioria.
- Compras já guarda o prazo prometido na cotação (`cotacoes_fornecedor.prazo_dias`) e a data real da entrega (`entregas.data_real`). Com algumas entregas, o insumo mostra o prazo real médio ao lado do cadastrado (OB9.09).

### E2. Compra em embalagem fechada

- Cada material diz como se compra: a embalagem ("saco de 50 kg", "lata de 18 L", "barra de 6 m", "caixa de 2,5 m²") e quanto vem nela, na unidade do orçamento.
- O orçamento continua na unidade em que se planeja (kg, L, m, m²). A lista mostra as duas: **precisa** 1.130 kg · **comprar** 23 sacos de 50 kg (1.150 kg) · **sobra** 20 kg.
- Sempre para cima, nunca para menos. A conta arredonda **depois** de somar os serviços da mesma compra: 3 serviços de 380 kg dão 1.140 kg = 23 sacos (arredondar cada um daria 24).
- O que se compra por unidade (tijolo, placa, saco cadastrado como "UN") arredonda para o número inteiro. Material vendido a granel ou a metro, sem embalagem cadastrada, continua com a quantidade exata e aparece numa lista "sem forma de compra" para alguém preencher.
- O cimento de hoje está cadastrado por saco (UN, R$ 35,00) e continua valendo assim. A embalagem só diz como se compra; não obriga a mudar a unidade do catálogo.
- A solicitação de compra pede em embalagens ("23 sacos"). O pedido guarda quanto vem em cada uma, para a entrega dar entrada certa: 1.150 kg no estoque e o preço por kg (preço do saco ÷ 50) no catálogo. Hoje o gatilho da entrega (migration 0011) copia a quantidade e o preço do pedido como vieram.
- O custo da compra (com a sobra) aparece ao lado do custo pelo orçamento: é o dinheiro que sai de verdade.

### E3. Duas datas por compra

- **Comprar até** = início da etapa − prazo de entrega do insumo − folga da obra.
- **Pedir cotação até** = comprar até − tempo de cotação (D14; proposta: 3 dias, um número para a empresa).
- Na mesma etapa, cada insumo tem as suas datas: o cimento (7 dias) e a esquadria sob medida (30 dias) não vencem juntos.

### E4. Previsão de compras e gastos

- Para a semana, a quinzena e o mês: o que comprar (em embalagens), de qual obra, até quando, e quanto vai sair do caixa.
- Material pela data do "comprar até", com o custo da compra; mão de obra e equipamento espalhados pelos dias da etapa (D15). O que já tem pedido entra pela data de pagamento combinada e sai do "falta comprar".
- Por obra (nova visão da Lista de Compras) e de todas as obras juntas (Suprimentos › Compras), com o mesmo insumo de obras diferentes lado a lado, para comprar de uma vez. Sai em PDF e planilha, para mandar pedir cotação.
- Pronta, a previsão alimenta o "previsto" do fluxo de caixa do painel (OB2.07) e a projeção do Financeiro (OB7.04).
- Ela só enxerga o que tem composição. Item "sem detalhamento" (SINAPI/EMOP ou texto livre) não abre em insumos: aparece numa linha à parte, só com o valor.

### E5. Alertas

- Amarelo: faltam 3 dias para o "pedir cotação até" e ainda não há solicitação.
- Vermelho: o "pedir cotação até" passou sem solicitação (a entrega pode não chegar antes do início da etapa), ou o "comprar até" passou sem pedido.
- O que já foi pedido não gera alerta; por isso a situação das solicitações vem antes (OB9.07). Os alertas usam o motor da OB2.09 e aparecem no Painel, no Início e nos Próximos 14 dias.

## F. Orçamento gerado com IA (ideia de 17/12)

**Para que serve.** O Rodrigo sabe montar orçamento detalhado; o pai dele, não. A ideia: a pessoa conta, em palavras, o que vai ser feito, e o sistema entrega um rascunho do Custo Planejado, para ela só ajustar quantidades e uma coisa ou outra.

### F1. Como fica para quem usa

1. Na planilha vazia do Custo Planejado, ao lado de "Copiar de outra obra" (OB4.13): **Gerar rascunho com IA**.
2. Uma caixa de texto com o roteiro do que contar: o que vai ser feito; as medidas que souber (área, perímetro, pé-direito); o padrão de acabamento; o que fica e o que sai. Ex.: "Reforma do banheiro social, 2 x 3 m, pé-direito 2,80. Tirar piso e azulejo, refazer até o teto com porcelanato 60x60. Trocar vaso, pia e chuveiro. Pintar o teto." Dá para ditar em vez de digitar: Win+H no Windows, ou o microfone do teclado no celular.
3. Em cerca de um minuto (a tela mostra o andamento), o rascunho aparece na cesta da janela "Adicionar itens" (OB4.04), por categoria.
   - Cada item mostra a conta da quantidade ("piso: 6 m² + 10% de perda = 6,6 m²").
   - No alto vem o que foi suposto ("supus pé-direito de 2,80 m porque não foi dito").
   - Também vem o que faltou no catálogo ("não achei 'impermeabilização com manta': cadastrar?"). O link abre o cadastro rápido da OB4.06.
4. A pessoa ajusta, tira e põe itens e clica em "Adicionar N itens". **Nada é gravado sem essa revisão.**

### F2. Como funciona por dentro

- Uma rota no servidor chama o Claude (modelo Claude Opus 5.5, `claude-opus-5-5`) pelo SDK oficial da Anthropic (`@anthropic-ai/sdk`). O pedido leva:
  - o texto da pessoa;
  - o catálogo: serviços com as composições, insumos, unidades, preços e grupos;
  - o histórico: os orçamentos das obras anteriores, as do mesmo tipo de obra primeiro (`obras.tipo_obra`, da OB3.01).
- A resposta vem em formato fixo (saída estruturada): cada item com o id do serviço ou do insumo, a quantidade, a conta e a categoria.
- O servidor confere tudo antes de mostrar: id que não existe ou está inativo, unidade, quantidade zero ou absurda. O que não passa vira aviso, nunca item.
- A unidade e o preço vêm sempre do catálogo, nunca da IA. A Regra 4 continua: a planilha só recebe item do catálogo.
- Só o admin usa (D3: só quem vê custo monta orçamento). A rota confere o login e o papel no servidor.
- A chave da Anthropic fica como segredo da Cloudflare, onde o sistema roda. Quem cria a conta e a chave é o Rodrigo; o Claude não mexe em chave.
- Custo: com o catálogo de hoje (198 insumos e 35 serviços) e o histórico das obras, cada rascunho deve custar entre US$ 0,20 e US$ 0,50 (a medir na OB10.04). Cada uso fica registrado (quem, quando, quanto custou), com teto mensal (D13).
- O que sai do sistema: o texto digitado, o catálogo e os orçamentos antigos (serviços, quantidades e custos). Nada de nome, endereço ou telefone de cliente (D13).
- Se um dia o SINAPI for importado inteiro (milhares de itens), o catálogo não cabe mais no pedido. Aí a IA passa a buscar no catálogo por uma ferramenta, em vez de receber tudo.

### F3. O que precisa existir antes

- Catálogo arrumado (OB4.01 a OB4.09): grupos, unidades padronizadas, sem repetidos. Hoje há 35 serviços e itens repetidos (o tijolo 9x19x29 cm duas vezes, com preços diferentes): a IA escolheria entre eles sem saber qual vale.
- A cesta da janela "Adicionar itens" (OB4.04) e o cadastro rápido de serviço (OB4.06).
- Histórico com composição. Os orçamentos de hoje têm pouca (na Pavimentação e na MAGARI, nenhum item). O gerador melhora conforme as obras novas são orçadas com serviços do catálogo, e ele mesmo ajuda nisso.

### F4. Como saber se está bom

- Antes de liberar, o Rodrigo descreve em palavras 3 a 5 obras já orçadas, como o pai descreveria. Cada rascunho é comparado com o orçamento real: itens que acertou, que esqueceu e que pôs a mais, e a diferença das quantidades. Pronto quando o Rodrigo achar o rascunho um bom ponto de partida em pelo menos 3 das 5.
- Depois, o que a pessoa mudou no rascunho antes de gravar fica registrado e entra como exemplo nos próximos (ex.: "nas últimas reformas, sempre entrou caçamba de entulho").

## Plano de ataque — checklist item a item

### Fase OB0 — Correções e limpeza (sem migration, risco baixo)

- [x] **OB0.01 — Progresso físico real no topo da obra.** Hoje fica sempre em 0%.
  *Como:* criar `src/lib/indicadoresObra.ts` com `avancoFisico(etapas)` ponderado pelo valor (sem valores: média simples, com aviso) e usar no `ObraHeader`, no Dashboard e no PDF do cronograma (hoje cada um faz a sua conta).
  *Feito 15/12:* ponderado pela **duração**, não pelo valor: é a regra que o app do cliente e o PDF já usavam, e os três agora chamam a mesma função (troca para valor = D10). O topo se refaz na hora quando uma etapa é salva ou excluída no Planejamento.
  *Pronto quando:* o número do topo é igual ao do Dashboard e muda ao editar uma etapa.
  *Teste:* `scripts/testes-obras/teste-indicadores.ts` (sem etapas; etapas sem valor; valores diferentes; 100%). · *Esforço:* P
- [x] **OB0.02 — Início sem quadros vazios.**
  *Como:* antes, o Rodrigo confirma no SQL Editor: `select to_regclass('public.licitacao'), to_regclass('public.compras'), to_regclass('public.acervotecnico');`. Trocar a consulta de obras para `id, name, location, status` + avanço calculado (OB0.01); `licitacoes` com os campos certos; compras pendentes de `solicitacoes_compra`; documentos vencendo da fonte que o acervo usa.
  *Pronto quando:* cada quadro mostra dados reais ou um vazio verdadeiro, sem erro no console.
  *Teste:* abrir o Início logado, conferir 2 números com as telas de origem. · *Esforço:* M
  *Feito 15/12:* as tabelas e colunas foram conferidas direto no banco (pela API, só leitura), sem precisar do SQL Editor. Além das tabelas, estavam erradas as colunas de obras (`nome`, `progresso`, `cidade`), agenda (`data_inicio`, `responsavel`), licitações (`numero`, `prazo`), documentos (`vencimento`) e compras (`valor_estimado`). Corrigido também: "dias restantes" contava um dia a menos nas datas sem hora, e os totais de documentos e obras eram cortados pelo limite da lista.
  *Ajuste 16/12:* obra sem etapas aparece "sem etapas" e fica fora da média, com "2 de 8 com cronograma". Antes aparecia com 0% e puxava a média para baixo, enquanto o topo da obra dizia "—".
- [x] **OB0.03 — Botão "Relatório PDF" sem ação.**
  *Como:* esconder até a OB2.11 (ou, enquanto isso, abrir a exportação do cronograma que já existe).
  *Pronto quando:* nenhum botão da obra fica sem ação. · *Esforço:* P
  *Feito 15/12:* virou "Cronograma PDF" e abre a exportação que já existia; sem etapas fica desligado, com o motivo no título.
- [x] **OB0.04 — Cabeçalho com o contrato certo e sem consultas repetidas.**
  *Como:* "Orçamento Venda" vira "Contratado" (Venda + aditivos fechados, via `getContratoMedicao`; o campo da obra só antes da Venda, marcado "estimado"). Totais de custo numa consulta só, ao abrir a obra e ao voltar de uma planilha.
  *Pronto quando:* o Contratado do topo bate com o da aba Medições. · *Esforço:* P
  *Feito 15/12:* soma do contrato em `totalDoContrato` (a mesma usada no resumo de Medições); custos numa consulta só, lida em páginas; o topo só relê ao sair de Venda, Custo Planejado, Custo Real ou Aditivos (antes relia a cada troca de aba, em dobro). Se a leitura falha, o topo mostra "—" em vez de R$ 0,00.
- [x] **OB0.05 — Equipe quebrada.**
  *Como:* o Rodrigo confirma `select to_regclass('public.membros');`. Se vier vazio, a aba mostra "Em reconstrução — ver OB5.01" no lugar do formulário que não grava.
  *Pronto quando:* ninguém perde tempo cadastrando o que não salva. · *Esforço:* P
  *Feito 15/12:* `membros` não existe (conferido no banco). A aba mostra o aviso; as funções da equipe e o tipo `Membro` saíram do código. Os documentos da obra, que ficam no mesmo arquivo de serviço, não mudaram.
- [x] **OB0.06 — Apagar os 14 arquivos mortos.**
  *Como:* conferir de novo que ninguém importa e apagar: `dashboard/DashboardKPIs.tsx`, `dashboard/DashboardChartFinanceiro.tsx`, `dashboard/DashboardChartPlanejamento.tsx`, `ObraOverview.tsx`, `ObraFuncionarios.tsx`, `ObrasTable.tsx`, `ObrasFilters.tsx`, `medicao/MedicaoTab.tsx`, `medicao/MedicaoTable.tsx`, `medicao/MedicaoModal.tsx`, `medicao/MedicaoResumo.tsx`, `planejamento/PlanejamentoModal.tsx`, `planejamento/PlanejamentoResumo.tsx`, `planejamento/PlanejamentoTable.tsx` (todos em `src/components/obras/`). Ver se as funções antigas de `medicaoService.ts` (tabela `medicoes`) ficam sem uso e apagar também.
  *Pronto quando:* `tsc --noEmit` e `eslint` limpos. · *Esforço:* P
  *Feito 15/12:* os 14 apagados (estão no git). Saíram também as 4 funções da tabela antiga `medicoes`, os tipos `Medicao` e `MedicaoStatus` e o arquivo `src/types/medicao.ts`, todos sem uso. A tabela `medicoes` continua no banco (ver Diário).
- [x] **OB0.07 — Excluir item da planilha pede confirmação.**
  *Como:* confirmação simples agora; "Desfazer" vem na OB4.12.
  *Pronto quando:* clique sem querer no ✕ não apaga. · *Esforço:* P
  *Feito 15/12:* pergunta `Excluir "<descrição>" da planilha?`; se o banco recusar, avisa e o item continua na tela (antes sumia da tela mesmo sem apagar).
- [x] **OB0.08 — Dashboard sem números enganosos.**
  *Como:* "margem" vira "sobra de caixa" (o que a conta realmente mostra) até o painel novo; avanço ponderado (OB0.01).
  *Pronto quando:* nenhum rótulo diz uma coisa e mostra outra. · *Esforço:* P
  *Feito 15/12:* "Saldo" virou "Saldo de caixa · sobra X% do que entrou"; o avanço usa a regra da OB0.01; "Orçamento contratado" mostra o mesmo valor do topo, com o mesmo rótulo.
- [x] **OB0.09 — Planilhas grandes lidas por inteiro.** (achado em 15/12)
  *O que muda:* o banco devolve no máximo 1000 linhas por consulta, e `getItensByObra`, `getCategoriasByObra` e as leituras do contrato não leem em páginas. Uma Venda ou um Custo com mais de 1000 itens apareceria cortada, sem aviso, e o total contratado das Medições sairia menor.
  *Como:* um ajudante `lerTudo(consulta)` em `src/services/` que lê de 1000 em 1000 com ordem estável (`ordem`, depois `id`), usado nas leituras de planilha, contrato e medição. Os totais do topo já leem em páginas (`getTotaisCusto`).
  *Pronto quando:* uma planilha com 2500 itens de teste mostra os 2500 e o total certo.
  *Teste:* contar os itens de uma obra pela tela e pelo banco (`select count(*) from planilha_itens where obra_id = …`). · *Esforço:* P
  *Feito 16/12:* o ajudante ficou em `src/lib/lerTudo.ts` (e não em `src/services/`), para ser testado sem o banco. O tamanho da página segue a 1ª resposta, então a leitura continua certa se o limite do banco mudar. Passou a ler em páginas:
  - planilha: `getItensByObra`, `getItensByCategoria`, `getCategoriasByObra`, `getTotaisCusto`;
  - Medições: `getBoletinsComTotais`, `getMedidoPorItem`, `getMedicaoItens`;
  - pagamentos do Custo Real (`getPagamentosByObra`, que alimenta o Financeiro);
  - Lista de Compras: itens, composições e espelho do Custo Real;
  - catálogo: `getInsumos`, `getServicos` e o custo de cada serviço;
  - referências: `getItens`. Uma versão do SINAPI/EMOP costuma ter milhares de itens; acima de 1000, a busca do seletor só achava os 1000 primeiros códigos;
  - etapas e orçamento de várias obras juntas (Início e Empreendimentos).

  Teste: `scripts/testes-obras/teste-ler-tudo.ts`, 20 OK. Cobre 2500 linhas com o banco limitado a 1000 (3 consultas) e a 500 (5 consultas); 0, 1, 999, 1000, 1001 e 12.345 linhas; leitura sem contagem; erro na 1ª página e numa do meio; mais de 200 mil linhas; e páginas sem sobreposição nem buraco. Conferida logado em 16/12 (Diário).

- [x] **OB0.10 — Total igual à soma das linhas como aparecem (D11).** (achado em 16/12; feito em 16/12; migration 0073 aplicada, conferido no banco pela API em 16/12/2026: 8 pontos em `painel_obra`, 1 em `painel_avisos_pendentes`, 1 na view)
  *O que muda:* cada tela soma de um jeito. A planilha, o topo, Medições, os PDFs, o Financeiro, o caixa e o app do cliente somam quantidade × preço sem arredondar; a Lista de Compras soma as linhas já arredondadas. No mesmo orçamento, dois totais podem diferir em centavos (Custo Planejado da Pavimentação Marapoã: R$ 371.474,39 na planilha e R$ 371.474,38 na Lista de Compras).
  *Como:*
  - Uma função só em `src/lib/`: o total da linha arredondado a 2 casas como o banco faz (meio centavo para longe do zero, conta em decimal exato, sem erro de ponto flutuante) e a soma das linhas.
  - Essa função passa a valer em todas as telas e PDFs que somam itens.
  - No banco, uma migration troca `sum(q * v)` por `sum(round(q * v, 2))` nas funções do app do cliente (contratado, medido, boletins) e na view do caixa.
  - Antes de trocar, listar as Vendas, aditivos e boletins fechados cujo total muda; se algum mudar, o Rodrigo decide antes.
  *Pronto quando:* planilha, topo, Medições, Lista de Compras, Financeiro, PDFs e app do cliente mostram o mesmo total, igual à soma das linhas visíveis.
  *Teste:* teste da função (meio centavo, preço com 4 casas, valores grandes, quantidade negativa) e PGlite com as funções do banco. · *Esforço:* M

  *Feito em 16/12:*
  - A regra está em `src/lib/totaisPlanilha.ts`: `totalDaLinha`, `somaDasLinhas` e `somarReais`. A conta é feita em centavos inteiros com BigInt (sem a forma literal `0n`, porque o projeto compila para ES2017).
  - Usam a regra:
    - planilha: linha, categoria, Total Geral e a base do BDI (`calcTotalItens`), mais o topo (`getTotaisCusto`);
    - Custo Real: linha e pagamentos;
    - Medições: contratado, medido, saldo, espelho e modal do boletim;
    - Lista de Compras: explosão e itens sem detalhamento;
    - PDFs da planilha e da Lista de Compras;
    - o contrato (`totalDoContrato`), Empreendimentos e o app do cliente (total da linha).
  - Ficaram de fora, de propósito: estoque, Solicitação de Compra, valores de etapa do cronograma (não são quantidade × preço) e as quantidades da Memória de Cálculo.
  - Banco: `0073_total_soma_das_linhas.sql` e `.down.sql`. Trocam `sum(q * v)` por `sum(round(q * v, 2))` em 10 pontos: 8 em `painel_obra`, 1 em `painel_avisos_pendentes` e 1 na view `movimentacoes_consolidadas`. A view repete `security_invoker` (o `create or replace view` troca as opções) e as permissões da 0027.
  - Antes de trocar, nenhum valor fechado mudava: a única Venda fechada (MAGARI CUCINA) dá R$ 98.117,31 nas duas contas, e não há aditivo fechado nem boletim aprovado ou pago.
  - *Observação:* o preço de venda gerado pelo BDI tem até 4 casas (`round4` em `bdiService.ts`). É daí que vêm as frações de centavo nas linhas da Venda.

### Fase OB1 — Navegação (sem migration)

- [x] **OB1.01 — Mostrar antes de trocar.** (aprovada em 17/12)
  *Como:* menu novo e obra em áreas convivem com os antigos atrás da chave `NAV_V2` (variável de ambiente ou preferência do usuário) até o OK do Rodrigo (D1, D9).
  *Pronto quando:* o Rodrigo usou e aprovou ou pediu ajustes. · *Esforço:* P
  *Código pronto em 16/12, falta o uso do Rodrigo:*
  - A chave fica em `src/lib/navV2.ts` (`useNavV2`, `navV2Ligada`). O padrão vem de `NEXT_PUBLIC_NAV_V2=1` no build; sem a variável, vale o menu antigo. A escolha de cada pessoa vale mais que o padrão e fica no navegador (`localStorage`, chave `tyron:navegacao`), pelo `src/lib/preferenciaTela.ts`.
  - O admin troca pelo pé do menu: "✦ Testar o menu novo" e "Voltar ao menu antigo".
  - Ao aprovar: ligar o padrão (variável no build da Cloudflare ou trocar o padrão no código), usar uns dias e apagar o menu antigo junto com a chave.
  - Na mesma troca, `/admin/insumos`, `/admin/servicos` e `/admin/referencias` passam a redirecionar para a aba certa do Catálogo (`/admin/catalogo?aba=…`, OB1.03). Até lá o menu antigo precisa delas.
  - A obra em áreas (OB1.05) usa a mesma chave.
  *Aprovado em 17/12:*
  - O Rodrigo usou e aprovou ("aprovado, gostei. pode seguir"), sem pedir ajustes.
  - O menu novo virou o padrão no próprio código (`padraoDoBuild`, em `src/lib/navV2.ts`): vale para todos sem variável no build. `NEXT_PUBLIC_NAV_V2=0` no build devolve todo mundo ao menu antigo, como chave de emergência.
  - Os botões do pé do menu seguem só para o admin: "Voltar ao menu antigo" no novo e "Usar o menu novo" no antigo. Quem não é admin fica no padrão.
  - Conferido: num navegador sem escolha guardada, o admin abre no menu novo.
  - A troca definitiva (apagar o menu antigo e a chave, redirecionar as 3 páginas do Catálogo) virou a OB1.11.
- [x] **OB1.02 — Menu lateral em grupos (A1).** (16/12, atrás da `NAV_V2`)
  *Como:* `Sidebar.tsx` passa a ter `grupos[]`; abre o grupo da página atual; lembra o recolhido (localStorage: é preferência de tela, não dado da empresa); ícones `lucide-react`; papéis por item mantidos: o gestor continua sem Obras (D8).
  *Pronto quando:* 15 links em 5 grupos; admin, gestor e funcionário veem o mesmo que hoje (tabela de conferência no Diário). · *Esforço:* M
  *Feito em 16/12:*
  - Os links saíram do `Sidebar.tsx` para `src/components/layout/menuAdmin.ts`, uma lista só para os dois menus, com os papéis de sempre.
  - O menu novo está em `src/components/layout/SidebarV2.tsx`: Início no topo e 5 grupos (Obras, Suprimentos, Financeiro, Comercial, Empresa), um aberto por vez, o da página atual. Um grupo fechado que contém a página mostra um ponto laranja.
  - Ícones lucide. Marca (D9): Archivo pela classe `.marca`, fundo `noite`, barra e ícone `sinal` no item aceso, texto claro sobre escuro.
  - Fixo ao rolar a página; lembra se está recolhido (`tyron:menu-recolhido`).
  - Link novo sem grupo cai em "Outros" e nunca some.
  - São 19 links (Início + 18; "Obras do site" entrou depois do estudo). Ficam 17 quando a OB1.03 juntar Insumos, Serviços e Referências em "Catálogo".
  - O teste é o `scripts/testes-obras/teste-menu.ts`.
- [x] **OB1.03 — Catálogo único.** (16/12, atrás da `NAV_V2`)
  *Como:* `/admin/catalogo` com abas Insumos | Serviços | Referências, reaproveitando as 3 páginas como componentes; `/admin/insumos`, `/admin/servicos` e `/admin/referencias` redirecionam para a aba certa.
  *Pronto quando:* links antigos funcionam e o menu tem 1 item no lugar de 3. · *Esforço:* P
  *Feito em 16/12:*
  - `/admin/catalogo` tem abas Insumos, Serviços e Referências, e a aba fica na URL (`?aba=servicos`). Trocar de aba não empilha histórico: F5 fica na aba, e "voltar" sai do Catálogo. Sem aba, ou com uma aba que não existe, abre Insumos.
  - As 3 telas viraram componentes sem mudar o conteúdo: `TabelaInsumos`, `TabelaServicos` e `TabelaReferencias`, nas pastas de componentes de cada uma. As páginas antigas só chamam o componente.
  - A lista das abas fica em `src/components/catalogo/abas.ts`, e é dela que a página e o menu novo tiram as abas.
  - No menu novo, o grupo Obras tem Obras, Empreendimentos e Catálogo. O item "Catálogo" também fica aceso nas páginas antigas. O menu novo tem 17 itens para o admin (19 links no antigo) e 4 para o funcionário (6 no antigo).
  - A barra de abas segue a cara da marca (D9), como o menu novo.
  - **Diferente do "Como":** os endereços antigos ainda não redirecionam, porque o menu antigo depende deles enquanto a `NAV_V2` está em teste (D1). O redirecionamento entra na troca definitiva (lista da OB1.01).
  - As abas não filtram por papel: os 3 links têm os mesmos papéis (admin e funcionário), e o `teste-menu.ts` avisa se isso mudar.
- [x] **OB1.04 — Busca rápida Ctrl+K (A2).** (16/12, atrás da `NAV_V2`)
  *Como:* componente `BuscaRapida` no layout do admin; obras e subabas na memória; catálogo buscado no servidor (`ilike`, limite 20); ações. Sem biblioteca nova, a não ser que a feita à mão fique pior que `cmdk` (decidir na hora e registrar).
  *Pronto quando:* "joá custo" abre o Custo Real da obra certa em 3 teclas; funciona só com teclado.
  *Teste:* função de ranqueamento pura testada (nome exato > começo > contém). · *Esforço:* M
  *Feito em 16/12:*
  - Abre com Ctrl+K (⌘K no Mac), com "/" fora de um campo de texto ou pelo botão "Buscar" no alto do menu novo. ↑ ↓ escolhem e dão a volta na lista, Enter abre, Esc ou um clique fora fecham.
  - Acha, sem ligar para acento ou maiúscula:
    - obra, pelo nome, pelo cliente ou pelo local;
    - aba de obra: "magari custo" abre o Custo Real da MAGARI. Dentro de uma obra basta a aba ("custo", "diario"). Há sinônimos (rdo → Diário, cronograma → Planejamento, pagamentos → Custo Real). Em empate vence a aba mais usada: Custo Real antes de Custo Planejado. Só o nome da obra abre a obra, sem listar as 18 abas;
    - insumo e serviço, pelo código ou pela descrição. Abre o Catálogo já filtrado (`?aba=insumos&busca=<código>`);
    - as páginas do menu e as abas do Catálogo;
    - ações: Nova obra, Novo insumo e Novo serviço. Os dois últimos abrem o formulário ali mesmo, com o cursor no 1º campo; Esc fecha. Ao salvar, o aviso traz "Ver no Catálogo".
  - O ranqueamento fica em `src/lib/buscaRapida.ts` (puro). A ordem é nome igual à busca, nome que começa com ela, palavra igual, começo de palavra e, por último, a busca no meio de uma palavra. Todo termo digitado precisa aparecer. Sem nada digitado, a lista mostra as obras (em andamento primeiro) e as ações. São até 14 resultados, com limite por tipo.
  - Quem vê o quê segue o menu: só entra o que o papel vê lá. O gestor fica sem obras e sem catálogo (D8); o funcionário tem os dois, sem preço.
  - A caixa é `src/components/layout/BuscaRapida.tsx`: um `<dialog>` nativo com a cara da marca (D9), papéis de acessibilidade de lista de opções e contagem de resultados para leitor de tela.
  - **A obra abre em qualquer uma das 18 abas pelo endereço** (`?aba=custo-real`), não só nas 4 de antes. Clicar numa aba atualiza o endereço sem criar histórico, e o F5 fica na aba.
  - Na mesma página (outra aba da obra aberta, outra aba do Catálogo), a busca muda só o endereço, pelo histórico do navegador. A troca é imediata, sem pedir a página ao servidor, e "voltar" desfaz.
  - **Diferente do "Como":** catálogo na memória e a caixa no menu novo, não no layout (as duas na tabela "Decisões tomadas"). A ação "Diário de hoje — <obra>" da A2 ficou para a OB1.07, que cria o "+ Diário de hoje" (feita em 17/12).
  *Visto na OB1.05:* logo depois de carregar a página, a caixa leva ~300 ms para ler obras e catálogo (medido no servidor de desenvolvimento). Um Enter apertado antes disso não faz nada, porque a lista ainda está vazia. Só quem digita e aperta Enter quase na hora percebe. Se incomodar: guardar o Enter e abrir o 1º resultado quando a leitura chegar.
- [x] **OB1.05 — Obra em 6 áreas com subabas (A3).** (17/12, atrás da `NAV_V2`)
  *Como:* `ObraTabs.tsx` vira `ObraNav` com `AREAS`; `?aba=<subaba>` com `router.replace`; última subaba por obra lembrada; `dashboard` → `painel` com redirecionamento.
  *Pronto quando:* os 17 destinos abrem por link; voltar e F5 funcionam; os links `?aba=obra-aberta`, `?aba=briefing` (e-mail) e `?aba=entrega` continuam abrindo a subaba certa. · *Esforço:* M
  *Adiantado na OB1.04:*
  - As 18 abas de hoje já abrem por `?aba=`, inclusive os links antigos.
  - O clique grava a aba no endereço com `window.history.replaceState`: sem histórico novo e sem ida ao servidor, que o Next acompanha. Foi preferido ao `router.replace`.
  - A página segue o endereço quando ele muda sem recarregar (busca rápida, "voltar").
  - Ao virar `ObraNav`, manter isso e a lista de abas da busca (`ABAS_DA_OBRA`, `PALAVRAS_DA_ABA` e `ORDEM_DE_USO` em `src/lib/buscaRapida.ts`; o `teste-busca.ts` avisa se uma aba sumir).
  *Visto na OB1.04:*
  - Em 1440 px, as 18 abas passam da largura e a página inteira rola para o lado: 2209 px de conteúdo para 1425 visíveis. A barra não rola sozinha porque o `<main>` do layout cresce com ela.
  - Por isso, a aba aberta por link pode ficar fora da vista (ex.: Entrega).
  - Com as 6 áreas isso deve sumir. Mesmo assim, a barra precisa rolar sozinha e trazer a aba ativa para a vista.
  *Feito em 17/12:*
  - As áreas e as subabas ficam em `src/components/obras/areasObra.ts` (puro, testado em `scripts/testes-obras/teste-areas.ts`). Os ids são os de sempre; só `dashboard` virou `painel`, e o endereço antigo passa a mostrar o novo sozinho.
  - A barra nova é `src/components/obras/ObraNav.tsx`: as áreas numa fila com ícone e sublinhado laranja, como o Catálogo (D9), e as subabas da área logo abaixo. São links de verdade (`?aba=…`): o clique do meio abre outra aba do navegador. A área leva à subaba usada por último nela, naquela obra.
  - Na página da obra, a subaba vem só do endereço. Com o menu novo, cada troca é um passo no histórico: "voltar" volta à subaba anterior, e o F5 fica nela. Sem aba no endereço, a obra abre na última subaba usada nela; na primeira vez, no Painel.
  - A lembrança fica no navegador (`tyron:obra-abas`): por obra, a última subaba e a última de cada área, até 30 obras. Só o menu novo grava e usa.
  - Com o menu antigo, tudo como antes: sem aba abre o Dashboard, e o clique não cria passo no histórico. A barra de 18 abas agora rola sozinha, sem fazer a página rolar para o lado, e traz a aba aberta para a vista.
  - A busca rápida tira as abas das áreas: mostra "MAGARI CUCINA · Financeiro" e acha pelo nome da área ("magari resumo") e pelo nome antigo ("dashboard").
  - São 18 destinos: os 17 do "Pronto quando" mais Chamados, que entrou em Cliente depois do estudo. O Checklist da A3 entra no Resumo com a OB3.
  - **Diferente do "Como":** a troca usa o histórico do navegador (`pushState`), não o `router.replace` (tabela "Decisões tomadas").
- [x] **OB1.06 — Cabeçalho compacto e fixo (A4).** (17/12, no menu novo)
  *Como:* uma linha com nome, situação, cliente, local, "faltam X dias / atrasada X dias" e avanço; sem `#id`; fixo ao rolar junto com as áreas.
  *Pronto quando:* a página ganha espaço vertical e o prazo aparece em dias. · *Esforço:* P
  *Da OB1.05:* a barra de áreas é o `<nav>` do `ObraNav` (a antiga é a `ObraTabs`). Para fixar os dois juntos, envolver cabeçalho e barra num bloco só. Conferir em 820 px: a barra de áreas rola sozinha (`contain-inline-size`), e a área escolhida precisa continuar à vista.
  *Feito em 17/12:*
  - `src/components/obras/CabecalhoObra.tsx` (novo): no menu novo, uma linha com nome, situação, cliente · local, prazo em dias, avanço físico (% e barrinha, com a regra na dica), Cronograma PDF e Editar. Sem `#id`.
  - O prazo sai de `src/lib/prazoObra.ts` (puro, teste em `scripts/testes-obras/teste-prazo.ts`): dias corridos até o prazo do cadastro, no fuso do Rio, com as datas por extenso na dica.
    - Em andamento, pausada ou atrasada: "faltam 42 dias", "falta 1 dia", "termina hoje" ou "atrasada 9 dias"; amarelo a partir de 7 dias, vermelho no atraso. Sem prazo no cadastro: "sem prazo".
    - A iniciar: "começa em 10 dias", "começa amanhã", "começa hoje" ou, em amarelo, "início atrasado 7 dias". Sem data de início, conta até o prazo.
    - Em orçamento: só "início previsto mar/27", porque as datas ainda não valem. Concluída ou cancelada: nada, o selo já diz.
    - Com a tela aberta, o "hoje" vira sozinho à meia-noite.
  - Topo e barra de áreas num bloco só, fixo no alto ao rolar a partir de 1024 px. Abaixo disso o bloco rola junto; em 820 px o topo quebra em 2 linhas.
  - Na linha, o nome tem prioridade: cliente e local ficam com a sobra (texto inteiro na dica) e aparecem a partir de 1280 px. O rótulo "Cronograma PDF" aparece a partir de 1536 px; abaixo, só o ícone, com dica e nome para leitor de tela.
  - Contratado, Custo planejado e Custo real saíram do topo e foram para o Painel, no cartão "Financeiro da Obra" (tabela "Decisões tomadas").
  - Em 1440 px, topo e barra ocupavam cerca de 310 px e rolavam junto; agora são 162 px, fixos.
  - Com o menu antigo, nada muda: topo grande com os 4 números e o `#id`, nada fixo.
  - **Diferente da A4:** a fase do checklist entra com a OB3 (nota na OB3.07), e os botões de ação com a OB1.07.
- [x] **OB1.07 — Ações rápidas no topo da obra.** (17/12, no menu novo)
  *Como:* + Diário de hoje (modal do RDO com a data de hoje); + Pagamento (busca o item do Custo Real e abre o `PagamentosModal`); + Medição (desabilitado com explicação se a Venda não está fechada); + Decisão para o cliente (modal do Obra Aberta).
  *Pronto quando:* as 4 ações funcionam de qualquer subaba e a tela atualiza depois. · *Esforço:* M
  *Da OB1.04:* a busca rápida ganha a ação "Diário de hoje — <obra>" (a A2 pede), usando o mesmo modal. As ações da busca ficam em `acoesDaBusca`, em `src/lib/buscaRapida.ts`.
  *Da OB1.06:* o topo novo é `src/components/obras/CabecalhoObra.tsx`, e em 1280 px a linha já está cheia (nome inteiro, prazo, avanço, PDF só com ícone e Editar). As 4 ações com rótulo não cabem nela: cabe um botão "+ Novo" que abre a lista das ações, ou as ações numa 2ª linha. Conferir em 1024, 1280 e 1536 px, com o nome longo da obra de Pavimentação.
  *Feito em 17/12:*
  - No topo da obra (menu novo), o botão laranja "+ Novo" abre a lista das 4 ações (`src/components/obras/MenuNovo.tsx`). Teclado de menu: setas, Home, End, Enter, e Esc, que devolve o foco ao botão.
  - Cada ação abre o formulário que já existia, por cima da subaba aberta, sem trocar de subaba (`src/components/obras/FormulariosRapidos.tsx`, desenhado fora do topo fixo):
    - **Diário de hoje:** o RDO do Diário (`DiarioModal`, agora exportado). Se já existe RDO com a data de hoje, abre esse; senão, um novo com o número seguinte. Enquanto lê, mostra "Abrindo o RDO de hoje…".
    - **Pagamento:** primeiro a escolha do item do Custo Real, no jeito da busca rápida. Acha pela descrição, código, grupo ou número da planilha ("2.4") e mostra o pago e o total de cada item. Enter ou clique abre o `PagamentosModal` do item, o mesmo do "Pago / Total". Custo Real sem itens: aviso e link para a subaba.
    - **Medição:** o `BoletimMedicaoModal` de um boletim novo.
    - **Decisão para o cliente:** o `ModalDecisao` da Obra Aberta (agora exportado), com a lista de aditivos para ligar.
  - Desligadas, com o motivo em amarelo: Medição sem a Venda fechada ("Feche a Planilha de Venda (Orçamento › Venda) para medir") e Pagamento com o Custo Real travado ("O Custo Real abre quando o Custo Planejado é aprovado"). O menu confere as planilhas cada vez que abre.
  - Pagamento, Medição e Decisão só para o admin (tabela "Decisões tomadas").
  - Ao fechar o formulário depois de gravar, a subaba aberta relê se mostra o que foi gravado:
    - depois do RDO: Diário e Obra Aberta;
    - depois do pagamento: Custo Real, Resumo financeiro e Painel;
    - depois da medição: Medições, Resumo financeiro, Painel e Obra Aberta;
    - depois da decisão: Obra Aberta.
  - Busca rápida: "Diário de hoje — <obra>" ("magari hoje"; dentro da obra, basta "hoje"). Leva ao Diário com `?abrir=diario`; a página abre o RDO e tira o `abrir` do endereço, para o F5 e o "voltar" não abrirem de novo. Não aparece para obra em orçamento, concluída ou cancelada.
  - O "hoje" dos formulários do RDO e do boletim passou a ser o do Rio. Antes, depois das 21h, vinha o dia seguinte (UTC).
  - Regras puras em `src/components/obras/acoesRapidas.ts` e `itensDoPagamento.ts`, testadas em `scripts/testes-obras/teste-acoes.ts`.
  - **Diferente do "Como":** um botão "+ Novo" com a lista, e não 4 botões no topo (tabela "Decisões tomadas").
- [ ] **OB1.08 — O que cada papel vê dentro da obra (D3).**
  *Como:* `AREAS[].papeis` com `useRole`; funcionário sem Orçamento, Financeiro e Cliente e sem valores no Painel; Lista de Compras sem preços.
  *Pronto quando:* entrando como funcionário, nenhum R$ de custo, margem ou pagamento aparece. Aviso no Diário: o banco ainda libera até a OB8.01. · *Esforço:* M
  *Da OB1.04:* a busca rápida lista abas da obra (`src/lib/buscaRapida.ts`) e precisa do mesmo filtro por papel, senão o funcionário acha pela busca uma aba que a tela esconde.
  *Da OB1.05:* as áreas ficam em `AREAS_DA_OBRA` (`src/components/obras/areasObra.ts`), de onde saem a barra nova e as abas da busca: os papéis entram ali, e as duas filtram juntas. A lembrança e o endereço também: uma subaba que o papel não vê, guardada ou vinda por link, precisa cair no Painel (`abaAberta`).
  *Da OB1.07:* o "+ Novo" do topo já esconde Pagamento, Medição e Decisão de quem não é admin (`acoesDoPapel`, em `src/components/obras/acoesRapidas.ts`), e o `?abrir=` do endereço segue a mesma regra. Quando as áreas ganharem `papeis`, alinhar o `soAdmin` das ações com elas. O "Diário de hoje" da busca vale para quem vê obras.
- [ ] **OB1.09 — Área da fase em destaque.**
  *Como:* ponto na área recomendada pela situação da obra (A3).
  *Pronto quando:* obra em orçamento aponta Orçamento; em andamento aponta Execução. · *Esforço:* P
  *Da OB1.05:* o ponto vai na fila de áreas do `ObraNav`, junto ao ícone. A página já tem a situação da obra (`obra.status`) para passar a ele.
- [ ] **OB1.10 — Obras recentes no menu.**
  *Como:* as 3 últimas obras abertas (localStorage) com o ponto de situação.
  *Pronto quando:* a obra do dia a dia está a um clique de qualquer tela. · *Esforço:* P
- [ ] **OB1.11 — Troca definitiva do menu.** (saiu da OB1.01 em 17/12)
  *Como:* depois de uns dias com o menu novo como padrão, apagar o menu antigo (`Sidebar.tsx`), a barra antiga (`ObraTabs.tsx`), o topo antigo (`ObraHeader.tsx`) e a chave (`src/lib/navV2.ts`, `tyron:navegacao` e os botões do pé do menu). O Painel passa a mostrar os custos sempre (hoje, só com o menu novo). `/admin/insumos`, `/admin/servicos` e `/admin/referencias` passam a redirecionar para a aba certa do Catálogo (`/admin/catalogo?aba=…`).
  *Pronto quando:* só existe um menu, uma barra e um topo; os links antigos caem na aba certa do Catálogo; `tsc`, `eslint` e os testes de menu, áreas e busca limpos. · *Esforço:* P

### Fase OB2 — Painel da obra (Dashboard premium)

- [ ] **OB2.01 — Contas do painel em funções puras e testadas.**
  *Como:* `src/lib/indicadoresObra.ts`: contratado, avanço executado e planejado, desvio, término projetado, projeção de custo, margens, caixa, semáforos (B2, B3).
  *Pronto quando:* testes passam e as contas batem com 2 obras reais conferidas à mão.
  *Teste:* `scripts/testes-obras/teste-indicadores.ts` (obra sem Venda, sem etapas, sem valores, antes de 10% de avanço, depois do prazo, com aditivo). · *Esforço:* M
  *Decidido 16/12 (D10):* o avanço físico continua pela duração. Entra à parte o **avanço físico-financeiro**: o % físico de cada etapa pesado pelo valor dela, ou seja, quanto do valor da obra já foi executado. O card "Avanço financeiro" do PDF do cronograma (hoje a média do % financeiro das etapas, pesada pela duração) passa para o peso pelo valor.
- [ ] **OB2.02 — Linha de base e histórico do cronograma (D6).**
  *Como:* migration com `etapas.inicio_base`, `fim_base`, `valor_base`, `obras.cronograma_aprovado_em` e tabela `etapa_avancos` (etapa, data, % físico), gravada por gatilho sempre que o % muda. Botões "Aprovar cronograma" e "Refazer linha de base" (com confirmação e registro).
  *Pronto quando:* a curva planejada não muda quando alguém edita uma data, e a curva executada tem pontos no tempo.
  *Teste:* PGlite (gatilho grava histórico; base não muda ao editar a etapa; `down` limpo). · *Esforço:* M
- [ ] **OB2.03 — Um serviço que junta tudo.**
  *Como:* `src/services/painelObraService.ts` com `getPainelObra(obra_id)`: busca em paralelo financeiro, medições, planilhas, etapas e histórico, diário, riscos, decisões, lista de compras e checklist (depois da OB3), reaproveitando `getResumoFinanceiroObra`, `getMedicaoResumo` e `getEtapasByObra`. Devolve o "retrato" da obra que o painel, os alertas e o checklist usam.
  *Pronto quando:* o painel faz uma chamada só. · *Esforço:* M
- [ ] **OB2.04 — Protótipo visual com dados reais.**
  *Como:* ler a skill `dataviz` antes; montar o painel com os dados de uma obra real (Rodrigo logado no navegador do app); prints para aprovação da direção visual (D9).
  *Pronto quando:* o Rodrigo aprova ou pede ajustes. · *Esforço:* M
- [ ] **OB2.05 — Faixa de saúde e números do contrato (B1, B3).**
  *Pronto quando:* 5 sinais e 5 números, todos clicáveis, levando à tela de origem. · *Esforço:* M
- [ ] **OB2.06 — Curva S.**
  *Como:* planejado (linha de base), executado (histórico da OB2.02), medido acumulado (datas dos boletins) e custo pago acumulado (datas das parcelas), com a linha de "hoje".
  *Pronto quando:* as 4 curvas aparecem e o último ponto bate com os números do topo. · *Esforço:* M
- [ ] **OB2.07 — Fluxo de caixa mês a mês.**
  *Como:* barras de entradas × saídas, linha do saldo acumulado; o previsto (parcelas pendentes e boletins aprovados) tracejado.
  *Pronto quando:* a soma das barras bate com a aba Financeiro. · *Esforço:* M
- [ ] **OB2.08 — Custo por categoria.**
  *Como:* planejado × real por categoria (casando pelo vínculo do espelhamento `origem_custo_cat_id`; sem vínculo, pelo nome), maior estouro primeiro.
  *Pronto quando:* a categoria que mais estourou aparece no topo com R$ e %. · *Esforço:* P
- [ ] **OB2.09 — Alertas (B4).**
  *Como:* motor puro `src/lib/alertasObra.ts` sobre o retrato da OB2.03; cada alerta com gravidade, texto, data e link.
  *Pronto quando:* cada regra tem teste; o mesmo motor serve ao Início (OB6.03).
  *Teste:* `scripts/testes-obras/teste-alertas.ts`. · *Esforço:* M
- [ ] **OB2.10 — Próximos 14 dias e atividade recente.**
  *Como:* etapas que começam ou terminam, "comprar até" (e "pedir cotação até", quando a OB9 existir), parcelas a vencer, vistoria; timeline de RDOs, pagamentos, boletins, decisões e documentos.
  *Pronto quando:* tudo com data e link. · *Esforço:* P
- [ ] **OB2.11 — Relatório PDF executivo da obra.**
  *Como:* 1 a 2 páginas (saúde, números, curva S, alertas, próximos passos), no padrão jsPDF de `src/lib/exportPlanejamentoPdf.ts` e com o logo de `empresa_config`. Liga o botão do topo (fecha a OB0.03). Versão "para o cliente" sem custo, margem e BDI.
  *Pronto quando:* o PDF sai em menos de 5 s e os números batem com o painel. · *Esforço:* M
- [ ] **OB2.12 — Carregamento e estados vazios.**
  *Como:* esqueleto no lugar do spinner; vazio com o próximo passo e o botão.
  *Pronto quando:* obra recém-criada mostra o caminho em vez de zeros. · *Esforço:* P

### Fase OB3 — Checklist da obra

- [ ] **OB3.01 — Banco do checklist (C5).**
  *Como:* migration com `obras.tipo_obra`, `checklist_modelos`, `checklist_modelo_itens` e `obra_checklist_itens`, acesso só da equipe; semeia o "Modelo Tyron" revisado pelo Rodrigo (C4).
  *Teste:* PGlite (equipe lê e grava; cliente e anônimo não leem; `down` limpo). · *Esforço:* M
- [ ] **OB3.02 — Regras automáticas (C3).**
  *Como:* `src/lib/obraChecklist.ts`, funções puras sobre o retrato da OB2.03.
  *Pronto quando:* cada regra tem teste com caso feito, pendente e "não se aplica".
  *Teste:* `scripts/testes-obras/teste-checklist.ts`. · *Esforço:* M
- [ ] **OB3.03 — Briefing vira tarefa.**
  *Como:* no diagnóstico do Briefing, "vou contratar", "em elaboração" e "quero apoio Tyron" ganham "Criar item no checklist" (avulso, fase Pré-obra, com prazo).
  *Pronto quando:* um clique cria a pendência ligada à resposta. · *Esforço:* P
- [ ] **OB3.04 — Aplicar modelo.**
  *Como:* tipo de obra no cadastro aplica o modelo; obra existente tem "Aplicar / atualizar modelo" (só acrescenta o que falta, nunca apaga).
  *Pronto quando:* obra nova já nasce com o checklist. · *Esforço:* P
- [ ] **OB3.05 — Tela Resumo › Checklist (C6).**
  *Pronto quando:* fases, filtros, responsável, prazo, evidência (documento de Docs & Contratos ou foto), "Resolver →", "não se aplica" com motivo e histórico funcionam. · *Esforço:* G
- [ ] **OB3.06 — Avançar de fase.**
  *Como:* botão que muda a situação da obra; aviso ou bloqueio conforme D2; registro de quem avançou e do que faltava.
  *Pronto quando:* mudar a situação pelo checklist ou pelo Editar dá o mesmo resultado. · *Esforço:* P
- [ ] **OB3.07 — Checklist no painel e na lista de obras.**
  *Pronto quando:* cartão "Fase · X de Y" no Painel e mini-barra na lista. · *Esforço:* P
  *Da OB1.06:* a A4 também põe a fase na linha do topo, ao lado do selo da situação. O topo novo é `src/components/obras/CabecalhoObra.tsx`.
- [ ] **OB3.08 — Configurações › Modelos de checklist.**
  *Pronto quando:* o Rodrigo edita itens, fases, obrigatórios e prazos sem programador. · *Esforço:* M
- [ ] **OB3.09 — Próximos passos ao criar a obra.**
  *Pronto quando:* depois de "Salvar" na obra nova, a tela abre no Checklist com os 3 primeiros pendentes. · *Esforço:* P

### Fase OB4 — Orçamento: material, mão de obra e equipamento, e cadastro rápido

- [ ] **OB4.01 — Banco do orçamento (D1).**
  *Como:* uma migration com: view `servicos_custo` com as 3 colunas; `planilha_itens` com as 3 colunas, `insumo_id` e origem `insumo` no CHECK; `insumos.grupo`, `insumos.preco_atualizado_em` + gatilho; `servicos.grupo`; sequências de código (D4).
  *Teste:* PGlite (serviço com subserviço soma certo por tipo; soma das 3 = `custo_unitario`; código padrão não colide com os existentes; item de insumo exige `insumo_id`; `down` limpo). · *Esforço:* M
- [ ] **OB4.02 — Congelar a divisão na escolha e reescalar.**
  *Como:* a janela de adicionar grava as 3 partes; alterar o valor unitário reescala as 3 na mesma proporção.
  *Pronto quando:* em qualquer item, material + mão de obra + equipamento = valor unitário.
  *Teste:* função `reescalarDivisao` testada. · *Esforço:* P
- [ ] **OB4.03 — "Detalhar custo" na planilha (D2).**
  *Como:* colunas, faixa de totais e % no rodapé; itens antigos com a divisão "pelo catálogo atual" (explosão de `src/lib/listaCompras.ts`); SINAPI/EMOP como "sem detalhamento" (D5).
  *Pronto quando:* o total por tipo do Custo Planejado bate com o da Lista de Compras. · *Esforço:* M
  *Achado 16/12:* hoje os totais já diferem em centavos. No Custo Planejado da Pavimentação Marapoã, a planilha mostra R$ 371.474,39 (a conta sem arredondar dá 371.474,3866), e a Lista de Compras, que soma as linhas arredondadas, mostra R$ 371.474,38. Resolvido na OB0.10 (16/12): a planilha passou a mostrar R$ 371.474,38, igual à Lista de Compras.
- [ ] **OB4.04 — Nova janela "Adicionar itens" (D3).**
  *Como:* busca, recentes e mais usados, filtros, barra de divisão, cesta com quantidades, teclado, gravação em lote (`createItens` numa chamada); SINAPI/EMOP buscados no servidor.
  *Pronto quando:* adicionar 10 serviços com quantidade leva menos de 1 minuto. · *Esforço:* G
- [ ] **OB4.05 — Criar insumo sem sair (D4).**
  *Pronto quando:* dentro da janela de adicionar e dentro do serviço, "+ Criar insumo" cadastra com código automático e já usa. · *Esforço:* M
- [ ] **OB4.06 — Criar serviço sem sair (D4).**
  *Pronto quando:* "Salvar e usar" cadastra o serviço com a composição e põe na cesta. · *Esforço:* M
- [ ] **OB4.07 — Unidades padronizadas.**
  *Como:* lista com busca (m, m², m³, un, kg, t, l, h, dia, mês, vb, cj, pç, sc, gl, rolo…); relatório das unidades "parecidas" já cadastradas para o Rodrigo decidir a troca.
  *Pronto quando:* não dá mais para criar "m2" ao lado de "m²". · *Esforço:* P
- [ ] **OB4.08 — Aviso de parecido.**
  *Como:* comparar descrição normalizada (sem acento, sem espaço duplo, minúsculas, unidade padronizada).
  *Pronto quando:* cadastrar "cimento cp-ii 50kg" sugere o que já existe.
  *Teste:* função `normalizarDescricao` testada. · *Esforço:* P
- [ ] **OB4.09 — Duplicar, inativar e "usado em".**
  *Pronto quando:* serviço se duplica com a composição; serviço ou insumo usado em planilha só pode ser inativado; a lista mostra "usado em N obras". · *Esforço:* P
- [ ] **OB4.10 — Importar em lote colando do Excel.**
  *Como:* insumos e composições, com prévia e duplicados, reaproveitando `parseReferencia.ts`.
  *Pronto quando:* 200 insumos entram de uma vez com relatório do que foi ignorado. · *Esforço:* M
- [ ] **OB4.11 — Preço desatualizado.**
  *Como:* catálogo mostra "preço de X dias" (âmbar acima de 90); planilha em rascunho mostra "preço mudou" e "Atualizar preços do catálogo" com prévia.
  *Pronto quando:* o orçamento não sai com preço velho sem ninguém perceber. · *Esforço:* M
- [ ] **OB4.12 — Planilha mais rápida (D2).**
  *Como:* números no formato brasileiro, Enter/Tab, "salvando/salvo", busca, recolher todas, "Desfazer" ao excluir, arrastar itens, ícone ƒ da memória.
  *Pronto quando:* dá para montar uma categoria inteira sem tirar a mão do teclado. · *Esforço:* G
- [ ] **OB4.13 — Começar copiando de outra obra (D5).**
  *Pronto quando:* planilha vazia copia o Custo Planejado de outra obra (com ou sem quantidades; preços de hoje ou da obra de origem). · *Esforço:* M
- [ ] **OB4.14 — Margem na Venda.**
  *Pronto quando:* admin vê a margem por item e por categoria (venda × custo de origem); funcionário e cliente nunca. · *Esforço:* P
- [ ] **OB4.15 — Depois (backlog).**
  Modelos de orçamento salvos; histórico de preço do insumo (`insumo_precos`, alimentado por Compras e pelas edições); importar o SINAPI analítico para ter a divisão (D5).

### Fase OB5 — Ligações: acabar com a digitação dupla

- [ ] **OB5.01 — Equipe ligada a Pessoas e Fornecedores.**
  *Como:* migration com `obra_equipe` (obra, funcionário **ou** fornecedor **ou** nome avulso, função, início, fim, ativo); escolher das listas de Gestão de Pessoas e de Fornecedores (empreiteiros), sem redigitar contato. Substitui `membros`.
  *Pronto quando:* a aba Equipe lista e grava; o contato vem do cadastro de origem.
  *Teste:* PGlite. · *Esforço:* M
- [ ] **OB5.02 — Diário rápido.**
  *Como:* "Novo RDO" já vem com a data de hoje, o clima do dia anterior, a equipe ativa para marcar (presente, quantidade) e as etapas em andamento com o % atual (`etapa_id` dentro do JSON de serviços, que já é `jsonb`: sem migration; conferir a função do painel do cliente que lê esse JSON). Ao salvar: "Atualizar o avanço das etapas?". Também: "Copiar do dia anterior", "Virar risco" numa ocorrência e layout confortável no celular.
  *Pronto quando:* um RDO comum sai em menos de 2 minutos e atualiza o cronograma.
  *Teste:* no celular (janela estreita), com dados reais. · *Esforço:* G
- [ ] **OB5.03 — Situação automática.**
  *Como:* etapa planejada / em andamento / concluída / atrasada pela data e pelo % ("paralisada" continua manual); obra com selo "atrasada" calculado, sem sobrescrever a situação escolhida.
  *Pronto quando:* nenhuma etapa vencida aparece como "Em andamento" sem aviso. · *Esforço:* P
- [ ] **OB5.04 — Valor da etapa a partir da planilha.**
  *Como:* estender o vínculo item → etapa (hoje só no Custo Planejado, migration 0015) para a Venda; botão "Puxar valores da planilha"; aviso quando a soma das etapas ≠ contratado.
  *Pronto quando:* o peso de cada etapa vem do orçamento, sem conta à mão. · *Esforço:* M
- [ ] **OB5.05 — Valor do contrato com uma fonte só.**
  *Como:* o campo da obra vira "valor estimado" (antes da Venda); depois da Venda fechada, todas as telas usam Venda + aditivos; aviso se divergirem.
  *Pronto quando:* cabeçalho, painel, lista de obras e medições mostram o mesmo contratado. · *Esforço:* P
- [ ] **OB5.06 — Modelos de cronograma por tipo de obra.**
  *Como:* etapas padrão com ordem e duração típica (ex.: reforma de apartamento: demolição, instalações, alvenaria/drywall, impermeabilização, revestimentos, forro, pintura, marcenaria, louças e metais, limpeza, entrega), aplicadas a partir da data de início.
  *Pronto quando:* o cronograma de uma reforma nasce pronto para ajustar. · *Esforço:* M
- [ ] **OB5.07 — % financeiro da etapa calculado.**
  *Como:* medido dos itens ligados à etapa ÷ valor da etapa, no lugar do campo digitado.
  *Pronto quando:* o % financeiro bate com as Medições. · *Esforço:* P

### Fase OB6 — Carteira de obras e Início

- [ ] **OB6.01 — Lista de obras útil.**
  *Como:* busca, ordenar, colunas (fase do checklist, avanço × planejado, margem projetada só para admin, próximo marco, saúde), contadores clicáveis, filtros num menu, "Atrasadas" calculado.
  *Pronto quando:* dá para responder "qual obra está pior?" em 5 segundos. · *Esforço:* M
- [ ] **OB6.02 — Cartões e totais da carteira.**
  *Como:* visão em cartões com a capa do Obra Aberta; totais (contratado, a medir, a receber, a pagar em 30 dias).
  *Pronto quando:* a carteira cabe numa tela. · *Esforço:* M
- [ ] **OB6.03 — Início "Hoje na Tyron".**
  *Como:* alertas de todas as obras (motor da OB2.09), caixa (saldo das contas, a pagar e a receber em 7 e 30 dias), obras em andamento com saúde, agenda, licitações com prazo, compras pendentes. Tudo clicável.
  *Pronto quando:* o Rodrigo abre o sistema e sabe o que fazer primeiro. · *Esforço:* G

### Fase OB7 — Refinos por aba (backlog, na ordem de valor)

- [ ] **OB7.01 — Custo Real com planejado e desvio** por item e categoria; filtro "pendentes / vencendo". · *M*
- [ ] **OB7.02 — Medições:** "Preencher pelo avanço físico" (sugere a quantidade pelo % da etapa ligada) e PDF do boletim para o cliente. · *M*
- [ ] **OB7.03 — Aditivos:** motivo, prazo em dias, % do contrato, "Enviar ao cliente para aprovação" daqui (cria a decisão ligada, que já existe no Obra Aberta) e situação da decisão na lista. · *M*
- [ ] **OB7.04 — Financeiro:** fluxo mês a mês, projeção e necessidade de caixa, filtros por período e situação, exportar. · *M*
- **OB7.05 — Lista de Compras:** foi para a fase OB9 em 17/12. A situação das solicitações virou a OB9.07; o alerta do "comprar até", a OB9.08.
- [ ] **OB7.06 — Docs & Contratos:** tipos novos (alvará, autorização do condomínio, seguro, laudo de vizinhança, as built, nota fiscal), validade com aviso, "obrigatório na fase" ligado ao checklist. · *M*
- [ ] **OB7.07 — Riscos:** modelos por tipo de obra; críticos no painel e no Início. · *P*
- [ ] **OB7.08 — Memória de Cálculo:** fórmulas prontas (parede descontando vãos, piso, rodapé, volume). · *P*
- [ ] **OB7.09 — Obra Aberta:** índice da página (âncoras) e prévia "como o cliente vê" (investigar se o painel aceita a equipe em modo leitura). · *M*
- [ ] **OB7.10 — Cronograma:** arrastar barras no Gantt; caminho crítico simples pelas predecessoras. · *G*
- [ ] **OB7.11 — Inspeções por serviço:** fichas de verificação por tipo de serviço (ex.: impermeabilização com teste de estanqueidade; hidráulica com teste de pressão) ligadas às etapas e ao Diário. · *G*
- [ ] **OB7.12 — Telas estreitas:** admin sem rolagem lateral em janela estreita (achado da Fase 0 do `PLANO.obra-aberta.md`). · *M*
  *Da OB1.06:* em 820 px, a tabela do Custo Real pede 702 px e faz a página rolar para o lado (com qualquer menu), e os 4 cartões do alto do Painel cortam o valor ("R$ 0,0…"). O topo da obra já cabe: quebra em 2 linhas.

### Fase OB8 — Permissões no banco

- [ ] **OB8.01 — Funcionário sem acesso a custo e margem no banco (D3).**
  *D8/D12:* o gestor só entra em `is_gestao()` se a D12 disser; até lá, só o admin.
  *Como:* função `is_gestao()` (admin e gestor) nas regras de `planilhas`, `planilha_categorias`, `planilha_itens`, `venda_bdi`, `custo_real_pagamentos`, `medicao_boletins`, `medicao_itens` e no que o Financeiro lê; o funcionário continua com etapas, diário, riscos, documentos e checklist. A Lista de Compras ganha uma leitura sem preço para ele.
  *Pronto quando:* entrando como funcionário, o banco não devolve valores de custo nem pela API.
  *Teste:* PGlite com os 3 papéis (padrão `teste-0065.mjs`). · *Esforço:* G

### Fase OB9 — Compras planejadas (ideias de 17/12; seção E)

Depende da OB4.07 (unidades padronizadas) e do motor de alertas da OB2.09. A D16 decide se vem logo depois da OB4.

- [ ] **OB9.01 — Banco das compras planejadas.**
  *Como:* uma migration com:
  - `insumos.prazo_entrega_dias` (padrão 7, nunca menos de 7);
  - `insumos.compra_embalagem` (o nome: "saco de 50 kg") e `insumos.compra_qtd` (quanto vem, na unidade do orçamento; vazio = compra na quantidade exata), com `compra_qtd = 1` para os materiais vendidos por unidade (UN, pç, sc…, já padronizadas pela OB4.07);
  - o tempo de cotação da empresa em `empresa_config` (D14);
  - `qtd_por_embalagem` em `solicitacoes_compra` e `pedidos_compra`, e o gatilho da entrega (0011) convertendo estoque e preço;
  - `obras.compra_lead_dias` passa a ser a folga extra da obra (E1).
  *Teste:* PGlite (prazo de 5 dias é recusado; entrega de 23 sacos de 50 kg dá entrada de 1.150 kg e preço por kg = preço do saco ÷ 50; pedido sem embalagem continua como hoje; `down` limpo). · *Esforço:* M
- [ ] **OB9.02 — A conta da compra.**
  *Como:* funções puras em `src/lib/comprasPlanejadas.ts`: quanto comprar (embalagens inteiras, sempre para cima, somando antes de arredondar), sobra, custo da compra, "comprar até" e "pedir cotação até" de cada insumo.
  *Pronto quando:* 1.130 kg dão 23 sacos e 20 kg de sobra; 1.150 kg dão 23 sacos sem sobra (sem virar 24 por erro de casa decimal); 3 × 380 kg dão 23 sacos.
  *Teste:* `scripts/testes-obras/teste-compras.ts`. · *Esforço:* P
- [ ] **OB9.03 — Prazo e embalagem no cadastro do insumo.**
  *Como:* campos no cadastro do insumo (e no cadastro rápido da OB4.05), com exemplos; lista "materiais sem forma de compra" para preencher em lote.
  *Pronto quando:* cimento, argamassa, cal, tinta, tijolo e piso têm embalagem, e nenhum insumo tem prazo abaixo de 7 dias. · *Esforço:* P
- [ ] **OB9.04 — Lista de Compras com o que comprar de verdade.**
  *Como:* nas 3 visões, as colunas precisa · comprar · sobra · custo da compra, e as duas datas em cada material. A solicitação de compra pede em embalagens inteiras ("descontar estoque" desconta antes de arredondar). PDF e CSV com as mesmas colunas.
  *Pronto quando:* 1.130 kg de cimento aparecem como "comprar 23 sacos de 50 kg (sobra 20 kg)" na tela, no PDF e na solicitação. · *Esforço:* M
- [ ] **OB9.05 — Previsão da obra por semana, quinzena e mês.**
  *Como:* visão "Por período" na Lista de Compras: o que comprar e quanto sai do caixa em cada período (D15), com o que já foi pedido à parte; PDF e planilha.
  *Pronto quando:* a soma dos períodos bate com o custo da compra de todo o Custo Planejado (com as sobras) mais mão de obra e equipamento. · *Esforço:* M
- [ ] **OB9.06 — Previsão de todas as obras.**
  *Como:* a mesma conta, somando as obras em andamento e a iniciar, em Suprimentos › Compras; o mesmo insumo de obras diferentes lado a lado; exportar a lista da semana para pedir cotação.
  *Pronto quando:* na segunda-feira, a lista de compras da semana de todas as obras sai em um clique. · *Esforço:* M
- [ ] **OB9.07 — Situação das solicitações na Lista de Compras (era a OB7.05).**
  *Como:* em cada material, a situação do que foi gerado (pendente, em cotação, pedida, entregue); o que já tem pedido sai do "falta comprar".
  *Pronto quando:* o que já foi pedido não aparece de novo como compra a fazer. · *Esforço:* M
- [ ] **OB9.08 — Alertas de compra.**
  *Como:* as regras da E5 no motor da OB2.09; aparecem no Painel, no Início (OB6.03) e nos Próximos 14 dias (OB2.10).
  *Pronto quando:* material sem solicitação perto do "pedir cotação até" gera aviso; com solicitação, não.
  *Teste:* casos novos no `teste-alertas.ts`. · *Esforço:* P
- [ ] **OB9.09 — Prazo real das compras.**
  *Como:* de Compras (aprovação do pedido até a data real da entrega), o insumo mostra o prazo real médio ao lado do cadastrado, com "usar este prazo" (nunca abaixo de 7 dias).
  *Pronto quando:* insumo com 3 entregas ou mais mostra o prazo real. · *Esforço:* P

### Fase OB10 — Orçamento com IA (ideia de 17/12; seção F)

Depende da OB4 (catálogo arrumado, janela "Adicionar itens", cadastro rápido de serviço) e da D13. A D16 decide se vem logo depois da OB9.

- [ ] **OB10.01 — Base da IA no servidor.**
  *Como:*
  - rota no servidor com o SDK oficial (`@anthropic-ai/sdk`, modelo `claude-opus-5-5`), saída estruturada e modelo reserva automático se o pedido for recusado (`fallbacks`);
  - resposta em streaming, para a tela mostrar o andamento;
  - só para o admin, com login e papel conferidos no servidor;
  - chave como segredo da Cloudflare, criada pelo Rodrigo;
  - migration com o registro de uso (`ia_usos`: quem, quando, para quê, tokens, custo) e o teto mensal (D13).
  *Pronto quando:* um pedido de teste passa pela rota e fica registrado com o custo, e o teto bloqueia o uso quando estoura.
  *Teste:* PGlite do registro (só o admin lê; `down` limpo). · *Esforço:* M
- [ ] **OB10.02 — Rascunho do orçamento.**
  *Como:* funções puras, testadas sem chamar a IA:
  - montar o pedido: o texto, o catálogo e o histórico das obras, as do mesmo tipo primeiro, sem dados de cliente;
  - conferir a resposta: id que existe e está ativo, unidade do catálogo, quantidade positiva e plausível;
  - formato da resposta: item, quantidade, conta, categoria, suposições e o que faltou no catálogo.
  *Pronto quando:* resposta com id inventado, item inativo ou quantidade negativa vira aviso, nunca item.
  *Teste:* `scripts/testes-obras/teste-rascunho-ia.ts`, com respostas de exemplo gravadas. · *Esforço:* G
- [ ] **OB10.03 — Tela "Gerar rascunho com IA".**
  *Como:* a F1: caixa com o roteiro do que contar; andamento enquanto gera; rascunho na cesta da OB4.04 com a conta de cada quantidade; suposições no alto; "cadastrar?" para o que faltou (OB4.06).
  *Pronto quando:* a descrição de uma reforma de banheiro vira um rascunho que, revisado, entra no Custo Planejado com um clique. · *Esforço:* M
- [ ] **OB10.04 — Conferência com obras antigas.**
  *Como:* a F4: 3 a 5 obras já orçadas, descritas em palavras pelo Rodrigo. Comparar cada rascunho com o orçamento real (acertos, esquecidos, a mais, diferença de quantidade) e medir o custo de cada um. Usa a IA de verdade: custo pequeno, dentro do teto da D13.
  *Pronto quando:* o Rodrigo acha o rascunho um bom ponto de partida em pelo menos 3 das 5. · *Esforço:* M
- [ ] **OB10.05 — Depois (backlog).**
  Aprender com o que a pessoa mudou no rascunho; a IA perguntar o que falta antes de gerar ("o piso novo vai por cima do antigo?"); gerar também o cronograma (etapas, durações e o vínculo de cada item com a etapa), o que alimenta a Lista de Compras e a OB9.

## Diário

### 15/12/2026 — Estudo da área de Obras (sem código)

- **Lido:** `Sidebar.tsx`; Início (`src/app/admin/page.tsx`); lista, nova e editar obra; página da obra e as 17 abas com os seus serviços; catálogo (Insumos, Serviços, Referências, `parseReferencia.ts`); `src/lib/listaCompras.ts`; migrations 0001, 0002, 0013, 0015, 0016, 0017, 0027, 0048, 0056 e 0066; achados da Fase 0 do `PLANO.obra-aberta.md`.
- **Não feito:** abrir as telas com dados reais. O admin (`tyronengenharia.com/admin/obras`) pediu login, e o Claude não digita senha. Repetir com o Rodrigo logado no navegador do app para conferir números e tirar prints antes da OB2.04.
- **Confirmado no código:** progresso do topo sempre 0% (`[id]/page.tsx:126` não passa `progressoFisico`); "Relatório PDF" sem ação (`ObraHeader.tsx:49`); margem = saldo ÷ receitas (`DashboardTab.tsx:40`); avanço por média simples (`DashboardTab.tsx:48`); Início consulta `nome, progresso, cidade` (`admin/page.tsx:167`), `licitacao`, `acervotecnico` e `compras`; Equipe usa `membros` (`equipeService.ts:18`), que nenhuma migration cria; item entra com quantidade 0 e a janela fecha a cada item (`PlanilhaTab.tsx:281`, `:297`); excluir item sem confirmação (`PlanilhaTab.tsx:333`); `servicos_custo` só devolve o total (`0017:81`); item de insumo entra com `origem` vazia e fica editável (CHECK tolerante, `0001:182`); funcionário lê planilhas, pagamentos, medições e BDI (`0027`, lista de tabelas com `is_staff`); 14 componentes sem uso (OB0.06).
- **Nada alterado** no código nem no banco.
- **Próximo:** respostas do Rodrigo às decisões D1 a D9; depois, OB0.01.

### 15/12/2026 — OB0: correções e limpeza (código, sem migration)

- **Mudou:** `src/lib/indicadoresObra.ts` (novo: avanço físico, peso da etapa, soma do contrato, valor da obra); `src/lib/painel/calculos.ts` e `src/lib/exportPlanejamentoPdf.ts` (passam a usar a mesma conta); `src/app/admin/obras/[id]/page.tsx`, `ObraHeader.tsx`, `DashboardTab.tsx`, `PlanejamentoTab.tsx` (aviso de etapa alterada); `src/app/admin/page.tsx` (Início); `planilhaService.ts` (`getTotaisCusto`); `medicaoService.ts` (resumo com `vendaFechada` e `aditivos`; funções de `medicoes` retiradas); `equipeService.ts`, `types/index.ts`, `EquipeTab.tsx` (aviso); `PlanilhaTab.tsx` (confirmação). Apagados os 14 componentes mortos e `src/types/medicao.ts`.
- **Testes:** `teste-indicadores.ts` 21 OK, incluindo 2000 casos aleatórios em que o app do cliente dá o mesmo número de antes. `tsc --noEmit` limpo (num momento acusou só `src/app/(site)/obras/previa`, que outra conversa estava criando; na rodada final, limpo). `eslint` sem erro nos arquivos tocados; os avisos que sobram são antigos, em arquivos que não mexi.
- **Conferido com dados reais** (navegador do app, `localhost:3101`, sessão do Rodrigo já aberta):
  - Início: 8 obras em execução, igual à lista de Obras (7 em andamento + 1 atrasada; antes aparecia 0), com o avanço de cada uma. 2 solicitações de compra em aberto, igual a Compras (2 em cotação). Sem erro de consulta no console.
  - Piscina Vitor e Thays: avanço 22% no topo e no Dashboard; "Valor estimado R$ 1,00 · do cadastro; sem Venda ainda".
  - Pavimentação Marapoã: "Venda em aberto R$ 615.891,93" no topo e "Total contratado R$ 615.891,93" em Medições (antes o topo mostrava os R$ 631.215,84 do cadastro); Custo Planejado R$ 371.474,39.
  - Galpão Seconserv (sem etapas): avanço "—, sem etapas no cronograma" e botão do PDF desligado. A janela do PDF abre e fecha (não gerei: gerar grava os dados do contrato). A aba Equipe mostra o aviso.
- **Não conferido:**
  - O clique no ✕ com "Cancelar". O sistema de segurança do Claude bloqueou o clique num item real da Venda, mesmo com a confirmação respondendo "Cancelar". Testar à mão: clicar no ✕ de um item e escolher Cancelar; o item deve continuar.
  - O quadro de licitações do Início mostrou "Nenhuma licitação ativa". A tela "Minhas licitações", que outra conversa estava mexendo, caiu em "Tentar de novo", então não deu para comparar.
  - Agenda, contas e documentos vieram vazios: não comparei com as telas de origem.
- **Achados para depois:**
  - OB0.09: planilhas com mais de 1000 itens são cortadas.
  - Sobraram sem uso `src/types/obra.ts` e o tipo `Financeiro` em `src/types/index.ts`; vão na limpeza da OB7.
  - A tabela antiga `medicoes` continua no banco: antes de apagar, conferir se tem dados (`select count(*) from medicoes;`).
  - O Dashboard e a página leem as etapas cada um por si (2 leituras); fica até a OB2.
  - Fora deste plano: o painel de Compras mostra números de exemplo fixos no código ("Jan–Abr 2026", "Estrutura 38%", "▲ 12% vs mês anterior" em `ComprasDashboard.tsx` e `ComprasMetrics.tsx`).
- **Próximo:** OB0.09; depois as decisões D1 a D10 e a OB1.01.

### 16/12/2026 — OB0.09: planilhas lidas por inteiro (código, sem migration)

- **Mudou:**
  - `src/lib/lerTudo.ts` (novo).
  - Passaram a ler em páginas: `planilhaService.ts`, `medicaoService.ts`, `custoRealPagamentoService.ts`, `listaComprasService.ts`, `insumoService.ts`, `servicoService.ts`, `referenciaService.ts`, `empreendimentoService.ts` e `src/app/admin/page.tsx`. A lista completa está na OB0.09.
  - Ficaram de fora, de propósito: as leituras de uma obra só, que não chegam perto de 1000 linhas (etapas da obra, composição de um serviço); e a contagem de itens do Custo Real, que já usa `count`.
  - Ajuste da OB0.02, achado na conferência: no Início, obra sem etapas aparece "sem etapas" e fica fora da média.
- **Testes:** `teste-ler-tudo.ts` 20 OK (novo); `teste-indicadores.ts` 21 OK; `tsc --noEmit` limpo; `eslint` sem aviso nos arquivos tocados.
- **Conferido com dados reais** (navegador do app, `localhost:3101`, depois que o Rodrigo entrou):
  - Todas as leituras trocadas saíram em páginas (`…id.asc&offset=0&limit=1000`) e voltaram com 200. Console e servidor sem erro.
  - Pavimentação Marapoã:
    - topo com "Venda em aberto R$ 615.891,93" e Custo Planejado R$ 371.474,39, iguais aos de 15/12;
    - Venda com os mesmos 29 itens, que somam R$ 615.891,93;
    - Medições com "Total contratado R$ 615.891,93";
    - Lista de Compras com os 11 itens do Custo Planejado (nenhum tem composição).
  - MAGARI CUCINA (Venda fechada):
    - "Contratado R$ 98.117,31" no topo, igual ao "Total contratado" de Medições;
    - a Lista de Compras abriu os 13 serviços em insumos (materiais R$ 9.356,83; mão de obra R$ 6.862,95), o que testou a leitura das composições;
    - os 2 boletins (rascunho, R$ 0,00) leram os itens de medição em páginas.
  - Insumos: 198 na tela (179 materiais, 12 de mão de obra, 7 equipamentos). Serviços: 35, todos com custo.
  - Início: 8 obras em execução; Piscina Vitor e Thays com 22% e MAGARI CUCINA com 17%, iguais ao topo de cada uma.
- **Sem dados para conferir:**
  - Pagamentos: o caixa da empresa não tem nenhuma movimentação.
  - Referências: nenhuma tabela EMOP/SINAPI importada. A correção vale para a primeira, que costuma ter milhares de itens.
  - Empreendimentos: o único estudo não tem obra ligada, e ligar uma grava dado.
- **Antes do login:** uma sonda só de leitura, com a chave pública do site, recebeu "permission denied" nas 14 consultas: as tabelas não abrem para quem não está logado.
- **Achados:**
  - O Início mostrava "0%" para obra sem cronograma e a contava na média, enquanto o topo da obra dizia "—". Corrigido nesta rodada (ver OB0.02): agora mostra "sem etapas", e a média vai de 5% para 20%, com "2 de 8 com cronograma".
  - Centavo de arredondamento entre a planilha e a Lista de Compras, que já existia antes da OB0.09. Virou a decisão D11 e uma nota na OB4.03.
- **Próximo:** respostas às decisões D1 a D11; depois a OB1.01.

### 16/12/2026 — OB0.10: total = soma das linhas como aparecem (D11; código + migration 0073)

- **Decisões:** o Rodrigo respondeu D1 a D11 (tabela "Decisões tomadas"). A D11 virou a OB0.10, feita antes da OB1 porque mexe no valor do contrato.
- **Mudou:**
  - `src/lib/totaisPlanilha.ts` (novo), aplicado nas telas, nos PDFs, nas medições e no app do cliente (lista na OB0.10).
  - `supabase/migrations/0073_total_soma_das_linhas.sql` e `.down.sql`. Foram gerados a partir das definições atuais (0062, 0055 e 0009), então a volta restaura exatamente o que havia.
  - O número 0072 já tinha sido usado pela Central (`0072_licitacao_notificacoes_acervo`).
- **Testes:**
  - `teste-totais.ts`: OK. Cobre meio centavo, preço de 3 e 4 casas, negativos, notação científica e valor grande. Bate com o Postgres em 3000 pares aleatórios, como texto e como número do JSON; a conta antiga erraria 15 desses centavos. A soma de 500 linhas é igual ao `sum(round(q * v, 2))` do banco. A Lista de Compras também é coberta.
  - `teste-0073.ts` (PGlite, novo): OK. Monta a cadeia do app do cliente (0048 a 0062) e a view do caixa (0009 + 0027), aplica a 0073 duas vezes, volta e reaplica. Confere:
    - contratado, medido, pago, categorias, aditivo e boletins iguais aos da tela;
    - o e-mail de avisos e o caixa iguais aos da tela;
    - o saldo da conta passa de 46,12 para 46,13, igual ao boletim pago;
    - só as 10 linhas das somas mudam;
    - a volta deixa as 3 definições idênticas às originais;
    - `security_invoker`, permissões, `security definer` e `search_path` não mudam;
    - um cliente sem acesso não vê nada do caixa nem abre o painel.
  - `teste-indicadores.ts` 21 OK e `teste-ler-tudo.ts` 20 OK. `tsc --noEmit` limpo; `eslint` sem erro (1 aviso de `<img>` que já existia no `PagamentosModal`).
- **Conferido com dados reais** (`localhost:3101`, logado):
  - Pavimentação Marapoã:
    - o Custo Planejado passou de R$ 371.474,39 para **R$ 371.474,38** no topo e no Total Geral. As 11 linhas da tela somam R$ 371.474,38, igual à Lista de Compras;
    - a Venda segue em R$ 615.891,93 (29 linhas, a mesma soma).
  - MAGARI CUCINA: topo "Contratado R$ 98.117,31". As 57 linhas do espelho de Medições somam R$ 98.117,31, igual ao "TOTAL DO CONTRATO".
  - Topo sem mudança: Caxias R$ 476.299,94, Nova Iguaçu R$ 247.989,53 e São João de Meriti R$ 168.725,25.
  - Início sem mudança (20%, "2 de 8 com cronograma"). Console e servidor sem erro.
  - A view do caixa existe no banco real: o Financeiro a lê com resposta 200, então a 0009 está aplicada.
- **Não conferido:**
  - O app do cliente e o caixa no banco real dependem da 0073 aplicada.
  - Os PDFs usam a mesma função da tela, mas não foram baixados.
- **Próximo:** o Rodrigo aplica a 0073 com o deploy; depois, OB1.01.

### 16/12/2026 — OB1.01 e OB1.02: chave NAV_V2 e menu em grupos (código, sem migration)

- **Mudou:**
  - `src/lib/preferenciaTela.ts` e `src/lib/navV2.ts` (novos). A preferência é lida com `useSyncExternalStore`, sem `setState` em efeito, e acompanha outras abas.
  - `src/components/layout/menuAdmin.ts` (novo): a lista única de links e as funções puras (`itensVisiveis`, `montarMenuV2`, `itemAtivo`, `grupoDaRota`, `grupoAberto`).
  - `src/components/layout/SidebarV2.tsx` (novo).
  - `src/components/layout/Sidebar.tsx`: escolhe o menu pela chave. O menu antigo ficou com o mesmo HTML e as mesmas classes; só ganhou, para o admin, o botão "✦ Testar o menu novo".
- **Conferência por papel** (`teste-menu.ts`; os dois menus mostram os mesmos links de antes da mudança):

  | Papel | Links | Menu novo |
  | --- | --- | --- |
  | admin | 19 | Início · Obras (Obras, Empreendimentos, Insumos, Serviços, Referências) · Suprimentos (Compras, Estoque) · Financeiro (Financeiro, Bancos, Empréstimos) · Comercial (Pedidos do site, Obras do site, Propostas e Contratos, Licitações) · Empresa (Agenda, Gestão de Pessoas, Documentos Gerais, Configurações) |
  | gestor | 2 | Comercial (Licitações) · Empresa (Documentos Gerais); continua sem Obras (D8) |
  | funcionário | 6 | Obras (Obras, Insumos, Serviços, Referências) · Suprimentos (Compras, Estoque) |
  | viewer, ou papel ainda carregando | 0 | nada |

- **Testes:**
  - `teste-menu.ts`: 37 OK. Cobre o menu antigo igual ao de antes (cópia de 16/12), cada papel nos dois menus, links em exatamente um grupo, "Outros", item aceso, grupo aberto e a chave.
  - `teste-totais.ts` e `teste-0073.ts` voltaram a passar (ver incidente abaixo).
  - `tsc --noEmit` limpo; `eslint` sem aviso nos arquivos tocados.
- **Conferido no navegador** (`localhost:3101`, logado como admin):
  - O menu antigo segue com os 19 links e ganhou o botão de teste.
  - O menu novo abre na fonte Archivo, com fundo `noite`, fixo ao rolar.
  - Na obra, abre o grupo Obras com "Obras" aceso. Clicar em Financeiro abre esse grupo e fecha Obras, que fica com o ponto laranja.
  - Recolher: 64 px com os 19 ícones, e continua recolhido depois do F5. Expandir volta.
  - "Voltar ao menu antigo" funciona. Console sem erro.
  - No fim, a escolha foi apagada do navegador do app, que ficou como antes.
- **Incidente: risco no build, corrigido.**
  - Às 10:21 outra frente instalou o `fflate` (é dela a mudança no `package.json`). O `npm install` removeu o `@electric-sql/pglite`, que é instalado com `--no-save`.
  - Os testes `teste-totais.ts` e `teste-0073.ts` importavam o pacote direto. O `next build` checa os tipos de todos os arquivos do `tsconfig` (`**/*.ts`), `scripts/` inclusive (conferido em `node_modules/next/dist/lib/typescript/runTypeCheck.js`). Por isso o build da Cloudflare quebraria se esses testes fossem para o commit.
  - Corrigido: os testes abrem o banco por `scripts/testes-obras/pglite.ts`, que carrega o pacote por um nome em variável, com tipo próprio. Sem o pacote, o teste para com a instrução de instalação.
  - Os testes foram rodados com o pacote instalado numa pasta temporária, fora do projeto.
- **Servidor:** já havia um `next dev` deste projeto na porta 3101 (PID 39508), que não foi iniciado por esta frente, e o Next 16 não sobe um segundo na mesma pasta. A conferência usou esse servidor, sem pará-lo.
- **Próximo:** o Rodrigo testa o menu novo (botão no pé do menu, só admin). Em paralelo, a OB1.03 (Catálogo único).

### 16/12/2026 — OB1.03: Catálogo único (código, sem migration)

- **Mudou:**
  - `src/app/admin/catalogo/page.tsx` (novo): a página com `Suspense`, que o Next exige para ler a URL com `useSearchParams` numa página estática; sem ele, o build quebra.
  - `src/components/catalogo/CatalogoAbas.tsx` e `src/components/catalogo/abas.ts` (novos): a barra de abas e a lista das abas.
  - `src/components/insumos/TabelaInsumos.tsx`, `src/components/servicos/TabelaServicos.tsx` e `src/components/referencias/TabelaReferencias.tsx` (novos): as telas, iguais às de antes byte a byte, fora o nome da função e um comentário (conferido com `diff` contra o último commit).
  - `src/app/admin/insumos/page.tsx`, `src/app/admin/servicos/page.tsx` e `src/app/admin/referencias/page.tsx`: só chamam o componente.
  - `src/components/layout/menuAdmin.ts`: um item do menu novo pode juntar vários links antigos (`junta`). O item passou a dizer quais links cobre (`cobre`), e `itemV2Ativo` acende o item também nas páginas que ele cobre.
  - `src/components/layout/SidebarV2.tsx`: usa `itemV2Ativo`.
- **Conferência por papel** (`teste-menu.ts`; cada papel chega aos mesmos lugares nos dois menus):

  | Papel | Links no menu antigo | Itens no menu novo |
  | --- | --- | --- |
  | admin | 19 | 17 (o grupo Obras tem Obras, Empreendimentos e Catálogo) |
  | gestor | 2 | 2 (Licitações e Documentos Gerais; continua sem Obras) |
  | funcionário | 6 | 4 (Obras, Catálogo, Compras e Estoque) |
  | viewer, ou papel ainda carregando | 0 | 0 |

- **Testes:** `teste-menu.ts` deu 52 OK. Entraram:
  - o Catálogo no lugar dos 3 links;
  - quem visse só um dos 3 links teria o Catálogo cobrindo só esse;
  - os mesmos papéis nas 3 abas;
  - os nomes das abas iguais aos dos links;
  - a aba lida da URL;
  - o item aceso nas páginas antigas.

  `tsc --noEmit` limpo; `eslint` sem aviso nos arquivos tocados.
- **Conferido no navegador** (`localhost:3101`, logado como admin):
  - **Menu antigo:** `/admin/insumos`, `/admin/servicos` e `/admin/referencias` abrem como antes: 198 insumos (179 materiais, 12 de mão de obra e 7 equipamentos), 35 serviços com custo médio de R$ 333,17, e Referências vazia (nenhuma tabela importada).
  - **Menu novo:** o grupo Obras tem Obras, Empreendimentos e Catálogo. Na página antiga de Referências, o item aceso é "Catálogo".
  - **Catálogo:**
    - Abre na aba Insumos, com os mesmos números das páginas antigas.
    - A aba Serviços troca a URL para `?aba=servicos` sem criar item novo no histórico, e o F5 mantém a aba.
    - Referências mostra o mesmo que a página antiga.
    - "Voltar", depois de trocar de aba, leva à página anterior (Obras).
    - Em 1440 px as abas cabem e se alinham com o conteúdo, sem rolagem lateral.
  - **Corrigido na conferência:** o sublinhado da aba ativa saía 1 px da barra e criava uma rolagem vertical de 15 px. Agora a linha de baixo da barra é uma sombra interna, e o sublinhado fica por cima dela.
  - Console sem erro. No fim, o navegador ficou de novo no menu antigo, sem escolha guardada.
- **Servidor:** o mesmo `next dev` que já estava na porta 3101. O servidor desta sessão não sobe na mesma pasta.
- **Próximo:** o Rodrigo testa o menu novo e o Catálogo. Em paralelo, a OB1.04 (Busca rápida Ctrl+K).

### 16/12/2026 — OB1.04: Busca rápida Ctrl+K (código, sem migration)

- **Mudou:**
  - `src/lib/buscaRapida.ts` (novo): a busca, pura. Faz a comparação sem acento e os pontos, guarda as abas da obra com sinônimos e ordem de uso, e diz quem vê o quê (`permissoesDaBusca`, `paginasDaBusca`, `acoesDaBusca`).
  - `src/components/layout/BuscaRapida.tsx` (novo): a caixa. Lê obras, insumos e serviços com `lerTudo`, só o que o papel vê, e guarda a última leitura. Se uma parte falha, fica a leitura anterior dela, e o rodapé avisa.
  - `src/components/layout/SidebarV2.tsx`:
    - o botão Buscar e os atalhos (Ctrl+K, ⌘K e "/");
    - os formulários Novo insumo e Novo serviço, que só baixam quando abrem e ficam fora do `<aside>` para não ficarem atrás da página;
    - o aviso "Insumo cadastrado", com "Ver no Catálogo".
  - `src/components/obras/ObraTabs.tsx`: exporta a lista das abas (`ABAS_DA_OBRA`) e `abaDaObra`. É só acréscimo; a barra não mudou.
  - `src/app/admin/obras/[id]/page.tsx`:
    - qualquer aba abre por `?aba=`;
    - a página segue o endereço quando ele muda sem recarregar;
    - o clique numa aba grava `?aba=` com `replaceState`;
    - a releitura do topo ao sair de uma planilha passou para um efeito (`versaoTopo`), como pede a regra do React 19 de não ler dados durante o desenho.
  - `src/components/catalogo/CatalogoAbas.tsx`, `TabelaInsumos.tsx` e `TabelaServicos.tsx`: com `?busca=`, a tabela já abre filtrada (`buscaInicial`). As páginas antigas não passam nada e ficam iguais.
- **Testes:** `scripts/testes-obras/teste-busca.ts` deu 38 OK. Cobre:
  - a ordem nome igual > começa com > palavra igual > começo de palavra > no meio;
  - "joá custo" dá Custo Real e logo depois Custo Planejado, e "joa custo plan" dá Custo Planejado;
  - "magari custo", "MAGARI rdo", a obra pelo cliente e pelo local, e "pref caxias medic";
  - só o nome da obra, sem abas, e só a aba fora de uma obra, sem nada;
  - a obra aberta na tela;
  - "abracadeira" sem cedilha, o código exato, o código com `&` e `/` no endereço, e o insumo inativo marcado;
  - páginas e ações;
  - gestor e funcionário;
  - papel ainda carregando, nada digitado e os limites;
  - as listas de abas e o endereço das 18 abas.

  `teste-menu.ts` continua 52 OK. `tsc --noEmit` limpo; `eslint` sem aviso nos arquivos tocados.
- **Conferido no navegador** (`localhost:3101`, admin, menu novo ligado só para o teste; tudo pelo teclado, fora a troca de menu e o clique numa aba):
  - Menu antigo: Ctrl+K não faz nada, porque a busca é do menu novo.
  - Ctrl+K, "magari custo", Enter: abre a MAGARI CUCINA no Custo Real (`?aba=custo-real`). São as 3 teclas do "Pronto quando".
  - Dentro da MAGARI, "/", "diario", Enter troca para o Diário na mesma página, e o topo é relido ao sair do Custo Real. "custo" põe o Custo Real da MAGARI em primeiro, e "voltar" desfaz a troca.
  - Clique numa aba: o endereço muda sem item novo no histórico, e o F5 fica na aba (Medições). O link antigo `?aba=obra-aberta` abre a Obra Aberta.
  - Setas: ↓↓ chega ao 3º; ↑ no 1º dá a volta até o último, que entra na vista. Esc fecha.
  - "abracadeira" acha `Abraçadeira Tipo Copo 1"` (ABRAC-0001). Enter abre o Catálogo na aba Insumos, com a busca preenchida e 1 linha.
  - "serviços", estando no Catálogo, troca para a aba Serviços na hora (35 serviços, sem filtro).
  - "novo insumo" e "novo serviço": o formulário abre por cima de tudo, com o cursor no Código, e o Esc fecha. Nada foi salvo.
  - Console sem erro desta frente. No fim, o navegador voltou ao menu antigo, sem escolha guardada.
- **Corrigido na conferência:**
  - Na mesma página, a troca de aba levava ~3 s, porque o `router.push` pedia a página de novo ao servidor. Agora a busca muda só o endereço: em menos de 300 ms e sem pedido ao servidor.
  - Logo depois de abrir a página, as letras digitadas após o Ctrl+K se perdiam enquanto a caixa baixava, e o Enter abria a obra em vez do Custo Real. A caixa passou a vir junto com o menu (é pequena); os formulários continuam baixando só quando abrem.
  - O formulário aberto pela busca ficava sem cursor, e o Tab passava pelo menu inteiro antes de chegar nele. Também não fechava com Esc. Agora o cursor vai ao 1º campo e o Esc fecha.
  - Escolher a própria obra estando nela não fazia nada; agora volta ao Dashboard.
- **Visto e anotado:**
  - Em 1440 px, as 18 abas da obra passam da largura, e a aba aberta pela busca pode ficar fora da vista. Já era assim; foi anotado na OB1.05.
  - No servidor de desenvolvimento, o atalho só responde depois que o menu carrega o papel: até ~10 s enquanto o servidor recompila. No site publicado os arquivos já vêm prontos.
  - Fora desta frente: a aba Obra Aberta pediu `painel_push` e o banco respondeu 404 (tabela não encontrada), mas a 0060, que cria essa tabela, está registrada como aplicada. Fica para a frente do Obra Aberta conferir.
- **Servidor:** o mesmo `next dev` que já estava na porta 3101.
- **Próximo:** o Rodrigo testa o menu novo, o Catálogo e a busca. Em paralelo, a OB1.05 (obra em 6 áreas com subabas, também atrás da `NAV_V2`).

### 17/12/2026 — OB1.05: obra em 6 áreas com subabas (código, sem migration)

- **Mudou:**
  - `src/components/obras/areasObra.ts` (novo, puro): as 6 áreas da A3 e as subabas, os ids (`dashboard` virou `painel`, com o antigo aceito), a leitura do endereço (`abaDaObra`, `comAba`, `precisaReescrever`), a escolha da subaba ao abrir (`abaAberta`) e a lembrança por obra (`lerLembranca`, `gravarLembranca`, `abaDaArea`).
  - `src/components/obras/ObraNav.tsx` (novo): a barra de áreas e a de subabas, com links de verdade. Cada barra rola sozinha e traz a escolhida para a vista (`mostrarAtivo`).
  - `src/app/admin/obras/[id]/page.tsx`:
    - a subaba vem só do endereço;
    - menu novo: `ObraNav`, troca com `pushState`, lembrança e correção do endereço sem aba;
    - menu antigo: `ObraTabs` com `replaceState`, como antes;
    - a releitura do topo ao sair de uma planilha vale para qualquer troca (clique, busca ou "voltar").
  - `src/components/obras/ObraTabs.tsx`: o tipo das abas vem de `areasObra.ts`, e o 1º id virou `painel` (na barra continua "Dashboard"). A barra rola sozinha e traz a aba aberta para a vista. A classe `scrollbar-hide` não fazia nada, porque o plugin dela não está ligado no Tailwind 4 do projeto; virou `[scrollbar-width:none]`.
  - `src/lib/buscaRapida.ts`: as abas da obra saem de `AREAS_DA_OBRA`, com o nome da área no detalhe e como palavra de apoio, e com o nome antigo de cada subaba (Dashboard, Plan. Venda, Docs & Contratos, Diário de Obra).
- **Testes:**
  - `scripts/testes-obras/teste-areas.ts` (novo): 26 OK. Cobre:
    - a tabela da A3: 6 áreas, os 18 ids uma vez cada, e a barra antiga com as mesmas 18 telas;
    - o endereço: todos os ids, os links antigos, `dashboard` → `painel`, lixo (inclusive `toString` e `__proto__`) e outros parâmetros mantidos;
    - a escolha ao abrir: o endereço, depois a lembrança (só no menu novo), depois o Painel; e quando corrigir o endereço;
    - a lembrança: ida e volta, por área, JSON estragado, ids que sumiram ou de outra área, `dashboard` guardado antes e o limite de 30 obras, com a mais recente ficando.
  - `teste-busca.ts`: 48 OK (eram 38), com os nomes das áreas: "magari resumo" → Painel, "magari financeiro" → Resumo financeiro, "orcamento" → Venda, "cliente" → Briefing, "dashboard" → Painel, Chamados com "MAGARI CUCINA · Cliente" e a própria obra → `?aba=painel`.
  - `teste-menu.ts` continua 52 OK. `tsc --noEmit` limpo; `eslint` sem aviso nos 7 arquivos tocados.
- **Conferido no navegador** (`localhost:3101`, admin, menu novo ligado só para o teste):
  - Menu antigo: sem aba abre o Dashboard, e o endereço fica como veio, mesmo com lembrança guardada. `?aba=dashboard` abre o Dashboard e vira `?aba=painel`. O clique numa aba não cria passo no histórico.
  - Menu novo, na MAGARI: 6 áreas, com Resumo e Painel marcados, na fonte da marca. Enter na área Financeiro abre o Resumo financeiro; o clique em Custo Real cria mais um passo, e o link da área Financeiro passa a levar ao Custo Real. Nada recarrega.
  - "Voltar" e "avançar" percorrem as subabas na ordem, inclusive até o passo que a própria página corrigiu. O F5 em Riscos fica em Riscos.
  - Os links de fora (`?aba=obra-aberta`, `?aba=briefing`, `?aba=chamados` e `?aba=entrega`) abrem a subaba certa, na área Cliente. As 18 subabas abrem por link direto, cada uma com a sua área marcada.
  - Da lista de obras, a MAGARI abre na última subaba usada nela (Riscos), sem recarregar; "voltar" leva à lista, e "avançar" volta a Riscos. Uma obra nunca aberta abre no Painel.
  - Busca: "magari resumo" lista o Painel (· Resumo) e o Resumo financeiro (· Financeiro). Enter abre o Painel com um passo no histórico, e "voltar" devolve a Lista de Compras.
  - Em 1440 px, a página não rola mais para o lado, com o menu novo e com o antigo. Na barra antiga cabem 1119 dos 1903 px de abas, e ela rola sozinha até a aba aberta (Entrega, Riscos).
  - Em 820 px, a barra de áreas rola sozinha até Cliente e de volta até Resumo, e a página não rola para o lado.
  - Na última rodada (depois da troca de servidor), console e servidor sem erro. No fim, o navegador voltou ao menu antigo, sem escolha nem lembrança guardadas.
- **Corrigido na conferência:**
  - O "voltar" até o endereço que a página corrige ao abrir (sem aba → `?aba=painel`) mudava o endereço e deixava a tela parada. Na primeira carga, os efeitos da página rodam antes do efeito em que o Next passa a acompanhar o histórico, e o `replaceState` feito antes apagava o estado do roteador naquele passo; sem estado, o Next ignora o "voltar". Agora a página espera o Next (`setTimeout` 0) antes de corrigir o endereço. Conferido: todos os passos guardam o estado do Next.
  - A barra antiga também fazia a página rolar para o lado; agora rola sozinha (acima).
- **Visto e anotado:**
  - Logo depois de carregar a página, a busca leva ~300 ms para ler obras e catálogo, e um Enter antes disso não faz nada. Anotado na OB1.04.
  - Em tela estreita, as barras não mostram a barra de rolagem (como o Catálogo), e nada indica que há mais áreas fora da vista; a escolhida sempre aparece. Fica para quando a obra for ajustada ao celular.
  - Enquanto o Checklist não entra (OB3), a barra de subabas do Resumo tem um item só (Painel). Ficou assim para a tela não pular ao trocar de área.
- **Servidor:** o `next dev` da porta 3101, que já estava aberto, caiu durante a conferência. Para terminar, esta sessão abriu outro pela configuração `tyron-dev` da pasta e o fechou no fim.
- **Commit:** o Rodrigo já commitou e enviou o código (`02d996a`, 17/12). Este registro no plano fica para o próximo commit.
- **Próximo:** o Rodrigo testa o menu novo, o Catálogo, a busca e a obra em áreas ("✦ Testar o menu novo", no pé do menu, só admin). Em paralelo, a OB1.06 (cabeçalho compacto e fixo).

### 17/12/2026 — OB1.01 aprovada e OB1.06: topo compacto e fixo (código, sem migration)

- **OB1.01 aprovada:** o Rodrigo testou e respondeu "aprovado, gostei. pode seguir".
  - `src/lib/navV2.ts`: o padrão passou a ser o menu novo (`padraoDoBuild`); `NEXT_PUBLIC_NAV_V2=0` no build volta ao antigo.
  - `Sidebar.tsx` e `SidebarV2.tsx`: os botões do pé do menu (só admin) viraram "Usar o menu novo" e "Voltar ao menu antigo", com dicas novas.
  - `teste-menu.ts`: 53 OK (eram 52), com o padrão novo e a chave de emergência.
  - A troca definitiva virou a OB1.11, e o total de itens passou a 80.
- **Mudou (OB1.06):**
  - `src/lib/prazoObra.ts` (novo, puro): `prazoDaObra(obra, hoje)` devolve o texto, o tom (neutro, alerta ou atraso) e a dica com as datas por extenso.
  - `src/components/obras/CabecalhoObra.tsx` (novo): o topo de uma linha do menu novo. O "hoje" vem de um relógio que vira o dia sozinho (`useSyncExternalStore`).
  - `src/app/admin/obras/[id]/page.tsx`: no menu novo, topo e `ObraNav` num bloco só, fixo a partir de 1024 px, com o fundo da página e uma linha embaixo. No menu antigo, `ObraHeader` e `ObraTabs` como antes.
  - `src/components/obras/ObraNav.tsx`: a margem passou a vir de quem usa a barra (`className`).
  - `src/components/obras/dashboard/DashboardTab.tsx`: Custo planejado e Custo real no cartão "Financeiro da Obra" (só no menu novo), e respiro entre o nome e o valor nas linhas do cartão.
- **Testes:**
  - `scripts/testes-obras/teste-prazo.ts` (novo): 27 OK. Cobre:
    - os dias até o prazo: singular e plural, o limite do amarelo, termina hoje, atraso, sem prazo e data fora do formato;
    - cada situação: concluída, cancelada, em orçamento com e sem início, a iniciar antes, no dia e depois do início, pausada e atrasada;
    - o calendário: fevereiro de 28 e de 29 dias, um ano inteiro e data com hora;
    - a dica.
  - Continuam: `teste-menu` 53, `teste-areas` 26 e `teste-busca` 48 OK. `tsc --noEmit` limpo; `eslint` sem aviso nos 10 arquivos tocados.
- **Conferido no navegador** (`localhost:3101`, admin, menu novo como padrão, sem escolha guardada):
  - MAGARI, em 1440 px: topo numa linha, sem `#id`. O bloco com as áreas tem 162 px (antes, cerca de 310 px, rolando junto). Rolando 600 px, ele fica no alto e cobre o conteúdo. No Painel: Custo planejado R$ 98.117,31 e Custo real R$ 1.740,02.
  - Prazo com dados reais:
    - Pavimentação: "atrasada 169 dias" em vermelho, com a dica "Prazo: 01/07/2026 · Início: 01/05/2026";
    - Galpão (situação Atrasada): "atrasada 292 dias";
    - MAGARI, sem prazo no cadastro: "sem prazo";
    - Márcia Tardelli, em orçamento e sem início: nada, e o PDF desligado com a dica de cadastrar as etapas.
    - As contas batem com o calendário.
  - Larguras:
    - 1024 px: o bloco fica fixo e a linha inteira cabe (PDF só com ícone). O Custo Real rola por baixo, com Financeiro e Custo Real marcados.
    - 1280 px: nomes inteiros, inclusive o longo da Pavimentação.
    - 1536 px: o rótulo "Cronograma PDF" volta.
    - Em nenhuma largura o topo faz a página rolar para o lado.
    - 820 px: o bloco não fica fixo e o topo quebra em 2 linhas. A barra de áreas rola sozinha e, ao carregar, mostra a área aberta.
  - Menu antigo (escolhido só para o teste): topo grande com `#id` e os 4 números, nada fixo, e o Painel sem as linhas repetidas.
  - Console sem erro das telas novas. No fim, o navegador voltou como estava: sem escolha de menu, com a lembrança de abas de antes e no tamanho do painel.
- **Corrigido na conferência:**
  - Em 1280 px, o nome era cortado ("MAGARI …") para caber cliente e local. Agora cliente e local ficam com a sobra da linha.
  - Ainda em 1280 px, o nome longo da Pavimentação era cortado. O rótulo "Cronograma PDF" (150 px) passou a aparecer só a partir de 1536 px; abaixo, o ícone (41 px), com dica e nome para leitor de tela.
  - No Painel em 820 px, "Custo planejadoR$ 98.117,31" encostava. As linhas do cartão ganharam respiro.
- **Visto e anotado:**
  - Em 820 px, a tabela do Custo Real pede 702 px e faz a página rolar para o lado (com qualquer menu), e os 4 cartões do alto do Painel cortam o valor. Anotado na OB7.12.
  - Se a largura muda com a página aberta, a barra de áreas só volta a mostrar a área aberta na próxima troca ou ao recarregar. Raro; fica como está.
  - A fase do checklist da A4 entra com a OB3 (nota na OB3.07); as ações rápidas, com a OB1.07 (nota lá: a linha já está cheia em 1280 px).
- **Servidor:** o `next dev` da porta 3101 já estava aberto, fora desta sessão. A conferência usou esse servidor, sem abrir nem fechar nada. O recarregamento automático não chega ao navegador desta sessão (aviso `_next/hmr`), então as telas foram recarregadas à mão depois de cada ajuste.
- **Commit:** nada commitado; fica para o Rodrigo.
- **Próximo:** OB1.07 (ações rápidas no topo).

### 17/12/2026 — OB1.07: ações rápidas no topo da obra (código, sem migration)

- **Mudou:**
  - `src/components/obras/acoesRapidas.ts` (novo, puro): as 4 ações, quem vê cada uma, por que fica desligada, o que recarrega depois, a escolha do RDO de hoje e o `?abrir=` do endereço.
  - `src/components/obras/itensDoPagamento.ts` (novo, puro): as linhas do Custo Real com o número da planilha, o total como aparece (D11) e o pago, e a busca entre elas.
  - `src/components/obras/MenuNovo.tsx` (novo): o botão "+ Novo" e a lista, com teclado de menu.
  - `src/components/obras/FormulariosRapidos.tsx` (novo): abre o formulário de cada ação, com a escolha do item do Custo Real numa janela no jeito da busca rápida.
  - `src/app/admin/obras/[id]/page.tsx`:
    - o "+ Novo" entra no topo, e os formulários ficam fora do bloco fixo;
    - lê as planilhas para saber o que desligar;
    - abre a ação pedida no endereço (`?abrir=`) e tira o parâmetro depois;
    - depois de gravar, monta de novo a subaba aberta se ela mostra o que foi gravado.
  - `src/components/obras/CabecalhoObra.tsx`:
    - lugar para o "+ Novo";
    - Editar só com o ícone abaixo de 1536 px;
    - cliente e local só quando sobram 7rem para ler;
    - espaço entre os grupos menor abaixo de 1280 px.
  - `src/services/diarioRiscoService.ts`: `lerDiarioDeHoje` (o maior número e o RDO de hoje, em duas consultas pequenas; se a leitura falha, não abre, para não repetir número).
  - `DiarioTab.tsx` e `BoletimMedicaoModal.tsx`: "hoje" no fuso do Rio (`hojeISO`), e o `DiarioModal` exportado. `ObraAbertaTab.tsx`: só `export` no `ModalDecisao` e nos tipos `Decisao` e `Aditivo` (3 linhas, frente da Obra Aberta).
  - `src/lib/buscaRapida.ts`: a ação "Diário de hoje — <obra>"; a regra "um termo da coisa e outro da obra" virou uma função só (`pontosNaObra`), usada pelas abas e por ela. `BuscaRapida.tsx`: na mesma tela, se só muda o `abrir`, não cria passo no histórico.
- **Testes:**
  - `scripts/testes-obras/teste-acoes.ts` (novo): 47 OK. Cobre:
    - quem vê cada ação (admin, funcionário, gestor e papel ainda carregando) e por que cada uma fica desligada;
    - as planilhas (Venda fechada, Custo Real liberado, obra antiga sem cabeçalho);
    - o que recarrega depois de cada ação (a Obra Aberta, só depois de diário, medição e decisão);
    - o RDO de hoje (sem RDO, sem o de hoje, com o de hoje);
    - o `?abrir=` (inclusive valores estranhos como `__proto__`) e os links;
    - a numeração da planilha (item de grupo apagado fica de fora), o total arredondado, o pago e a busca (acento, partes do código, "2.1" sem achar o "1.2").
  - `teste-busca`: 58 OK (eram 48), com 10 casos do Diário de hoje:
    - "magari hoje" abre o RDO da MAGARI;
    - dentro da obra, basta "hoje";
    - fora de obra, "hoje" não lista todas as obras;
    - "diario" dentro da obra ainda abre a subaba primeiro;
    - obra concluída fica sem a ação, e quem não vê obras também.
  - Continuam: `teste-prazo` 27, `teste-menu` 53 e `teste-areas` 26 OK. `tsc --noEmit` limpo; `eslint` sem aviso nos 13 arquivos tocados.
- **Conferido no navegador** (`localhost:3101`, admin, menu novo; às 23h de 17/12, já 18/12 em UTC):
  - Nada foi gravado no banco. Os formulários foram abertos e fechados sem salvar, e nenhuma decisão foi enviada ao cliente. Para conferir a tela depois de gravar, foram chamados à mão, no navegador, os dois avisos que o formulário dá quando salva (gravou e fechou).
  - MAGARI, 1280 px: "+ Novo" laranja no topo, numa linha. A lista tem as 4 ações para o admin, com o foco na primeira; setas, Home, End e Esc funcionam, e o foco volta ao botão.
  - **Diário de hoje**, aberto do Cronograma: "Abrindo o RDO de hoje…" e depois o "Novo Relatório Diário de Obra" nº 12 (a obra tem 11, o último de 26/06), com a data 17/12/2026. Antes da correção, a esta hora viria 18/12. A subaba não mudou.
  - Depois de "gravar" na subaba Diário, a subaba foi montada de novo e releu os diários. No Cronograma, nada recarregou.
  - **Pagamento**, aberto do Painel: os 11 itens do Custo Real com número, grupo, código, pago e total. "pedreiro" deixa 2 (1.2 e 1.3); seta e Enter abrem os pagamentos do "Ajudante de Pedreiro", com "+ Parcela" (Custo Real liberado). Não foi clicado, porque já grava. Depois de "gravar", o Painel releu pagamentos e medições. Esc fecha a escolha e devolve o foco ao "+ Novo".
  - **Medição**, aberta do Painel: "Novo Boletim de Medição", período "dez/26" e data 17/12/2026.
  - **Decisão para o cliente**, aberta do Custo Real: "Nova decisão para o cliente", sem aditivo para ligar (a MAGARI não tem). Cancelada sem enviar.
  - Márcia Tardelli (em orçamento): Pagamento e Medição desligados, com os motivos em amarelo; o clique neles não abre nada.
  - Busca rápida:
    - Da Márcia Tardelli, "magari hoje" mostra só "Diário de hoje — MAGARI CUCINA". Enter leva à MAGARI no Diário e abre o RDO nº 12; o endereço fica `?aba=diario`.
    - "Voltar" volta à Márcia Tardelli e "avançar" volta à MAGARI, sem reabrir o formulário.
    - Já no Diário da MAGARI, "hoje" abre o RDO sem criar passo no histórico.
  - Larguras, com o nome longo da Pavimentação (325 px):
    - 1024 px: topo numa linha (32 px), bloco fixo de 162 px, como na OB1.06, e "+" só com o sinal. O nome fica cortado, como já ficava.
    - 1280 px: nome inteiro, "+ Novo" com rótulo, topo numa linha.
    - 1536 px: voltam os rótulos "Cronograma PDF" e "Editar", e o local aparece.
    - A lista do "+ Novo" fica dentro da página em todas, inclusive em 820 px.
  - Console sem erro nem aviso das telas novas (só os antigos: recarga automática do servidor e o endereço mal digitado da rodada anterior). No fim, o navegador voltou como estava: sem escolha de menu, com a lembrança de abas de antes, no tamanho do painel e na lista de obras.
- **Corrigido na conferência:**
  - Em 1280 px, o "+ Novo" cortava 50 px do nome longo da Pavimentação. O Editar passou a mostrar só o ícone abaixo de 1536 px (como o PDF) e o "+ Novo" perdeu a setinha.
  - Em 1024 px, o topo quebrava em 2 linhas e o bloco fixo ia a 198 px (26% de uma tela de 768). Abaixo de 1280 px o "+ Novo" mostra só o "+" (o nome continua para leitor de tela e na dica), e o espaço entre os grupos ficou menor: voltou a uma linha, com 162 px.
  - Em 1280 px, cliente e local apareciam como um toco ("P."). Agora só aparecem se sobram 7rem (consulta de contêiner).
  - O "Diário de hoje" demorou mais que 2,5 s para abrir uma vez (leitura do banco); o aviso "Abrindo…" cobre a espera.
- **Visto e anotado:**
  - No celular (375 px), a área administrativa já ocupa 737 px de largura e rola para o lado, com qualquer menu. É a OB7.12.
  - No Custo Real da MAGARI, códigos se repetem em itens diferentes: ABRAC-0001 em Café da Manhã e Jantar, MAO-0007 em Almoço e Lanche. Parece a brecha do item 5 do resumo (código e descrição editáveis). A OB4.01 fecha a brecha para os novos; os já gravados continuam como estão. Nada foi mexido.
  - Os formulários são os de sempre, e o que acontece ao gravar também: o banco cria o aviso ao cliente para diário, medição e decisão (gatilhos da 0055), não para pagamento. Por isso a Obra Aberta relê depois dos três, e não depois do pagamento (corrigido na conferência: a primeira versão relia também depois do pagamento).
- **Servidor:** o mesmo `next dev` da porta 3101, aberto fora desta sessão; nada aberto nem fechado. As telas foram recarregadas à mão depois de cada ajuste.
- **Commit:** nada commitado; fica para o Rodrigo.
- **Próximo:** OB1.08 (o que cada papel vê dentro da obra, D3).

### 17/12/2026 — Ideias do Rodrigo entram no estudo: compras planejadas e orçamento com IA (sem código)

- **Pedido:** o Rodrigo mandou cinco ideias que teve no carro e perguntou se já estavam no plano:
  1. gerador de orçamento com IA a partir do histórico da empresa, para o pai dele contar os serviços e só ajustar quantidades;
  2. prazo de compra até a entrega na obra em cada insumo, mínimo de 1 semana;
  3. previsão de compra de material e de gastos da semana, da quinzena e do mês;
  4. alerta do que comprar pelo prazo de entrega, mais o tempo para pedir orçamento;
  5. material vendido em unidade fechada (cimento em saco de 50 kg, planejado em kg): mostrar o que comprar de verdade, com sobra, nunca arredondando para menos.
- **O que já havia no plano:**
  - (1) só o "Copiar de outra obra" (OB4.13) e os modelos de orçamento salvos (OB4.15, backlog). IA, não. O sistema não usa nenhum serviço de IA hoje. A Central tem itens de IA no plano dela (3.0xx), ainda sem provedor escolhido. Este plano não se mistura com o dela; se a Central ligar a IA antes, conferir na hora se vale usar a mesma conta.
  - (2) só a antecedência por obra (migration 0015).
  - (3) não. O mais perto são o fluxo de caixa mês a mês do painel (OB2.07) e a projeção do Financeiro (OB7.04), que olham o que já está lançado.
  - (4) em parte: o alerta do "comprar até" estava na OB7.05 e nas regras da B4, sem o tempo de cotação.
  - (5) não.
- **Conferido no código e na tela** (só leitura, `localhost:3101`, admin):
  - A Lista de Compras calcula "comprar até" = início da etapa − antecedência da obra (`src/lib/listaCompras.ts`).
  - A migration 0015 está aplicada: a leitura com `planilha_itens.etapa_id` funciona (sem o aviso de migration na visão Por cronograma), e o campo da antecedência aparece. Na Pavimentação, a antecedência é zero e não há etapas.
  - A quantidade é a do serviço × o coeficiente, sem arredondar para embalagem. A solicitação de compra leva esse número (`GerarSolicitacaoModal.tsx` só arredonda a 2 casas).
  - A entrega confirmada copia a quantidade e o preço do pedido para o estoque e o catálogo (gatilho da 0011), sem converter unidade.
  - Compras já guarda o prazo prometido na cotação (`cotacoes_fornecedor.prazo_dias`), a forma de pagamento e a data real da entrega (`entregas.data_real`).
  - Catálogo: 198 insumos (179 materiais, 12 de mão de obra e 7 equipamentos) e 35 serviços. O cimento está por saco (UN, R$ 35,00); as unidades estão misturadas ("kg" e "KG", "M" e "m"); o tijolo cerâmico 9x19x29 cm aparece duas vezes (ALV-0002 a R$ 1,70 e ALV-0005 a R$ 1,10).
  - Pavimentação: o Custo Planejado inteiro (R$ 371.474,38) está "sem detalhamento", e a Lista de Compras abre 0 serviços.
- **Mudou no plano:**
  - fonte, resumo e ponto de retomada;
  - seções novas: E (compras planejadas) e F (orçamento com IA);
  - fases novas: OB9 (9 itens) e OB10 (5 itens);
  - a OB7.05 foi para a OB9 (OB9.07 e OB9.08);
  - o "pedir cotação até" entrou na regra de alerta da B4 e na OB2.10;
  - as seções 13 (Lista de Compras) e 23 (Insumos) do estudo e o T5 do diagnóstico ganharam o que foi visto;
  - decisões novas: D13 a D16 (pendentes) e 4 tomadas.
  - Contagem: 17 de 93 (eram 80: mais 14 itens novos, menos a OB7.05, que entrou na OB9).
- **Nada mudou** no código nem no banco. No navegador, a lembrança de abas voltou como estava (a visita tinha gravado "Lista de Compras" como última subaba da Pavimentação), e a tela voltou à lista de obras.
- **Próximo:** OB1.08. As decisões D13 a D16 só pesam quando chegar a vez das fases novas; a D16 (ordem) pode ser respondida a qualquer hora.
