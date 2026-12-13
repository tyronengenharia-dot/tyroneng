# Plano de trabalho da Central de Licitações da Tyron

## Ponto de retomada — 13/12/2026

**Roteiro revisado aprovado em 12/12/2026. Marco M1 completo em código e publicado (correção do ato no commit a9111b2 ou anterior). Próxima ação: aceite do M1 em produção pelo roteiro abaixo; com ele aprovado, M2 a partir do 1.044 (categorias editáveis).** Justificativa: oito itens do M1 esperam conferência com dados reais. Fechar o aceite antes do M2 evita construir a classificação sobre uma base com defeito não observado; o M2 começa pelo cadastro de categorias porque vocabulário (1.045), classificação com motivo (1.046–1.047) e filtros por categoria (2.007–2.008) dependem dele.

**Roteiro do aceite do M1** (depois de pelo menos uma coleta do PNCP com o código atual, pelo cron das 10h UTC ou por "Sincronizar agora"):
1. Rodar no SQL Editor o arquivo inteiro `scripts/testes-licitacoes/aceite-m1.sql` (só leitura, 18 linhas de resultado). Toda linha com `ok` preenchido deve dar `true`; as informativas (`ok` nulo) servem para os passos seguintes.
2. Catálogo → "Situação das coletas": três cartões "Em dia"; no histórico, a última execução do PNCP com a coluna "Fora do escopo" preenchida.
3. Dashboard sem filtro: o total igual à linha 15; o painel "Alterações nos últimos 30 dias" com as 2 prorrogações de prazo e as justificativas ("Necessidade de maior prazo…" e "Alteração da data em função de erro na data de publicação no DOU"). Aplicar um filtro (ex.: uma fonte) e conferir que o número do dashboard bate com o do catálogo aberto pela barra.
4. Monitor sem filtro: o número de oportunidades igual à linha 16; as duas prorrogadas (prazo em 30/12) com o selo "Retificada em 11/12/2026".
5. Outro navegador (ou janela anônima) com o mesmo usuário: favoritos e filtros iguais (2.052).
6. Mandar o resultado do passo 1 e o que divergir nos passos 2 a 5. Com tudo certo, os itens do M1 viram `[x]`.

Pendências de produção, que dependem da equipe porque o conector Supabase desta sessão aponta para outro projeto. **A ordem importa:**
1. ~~Aplicar a 0033 e conferir a paridade~~ — feito em 12/12/2026 (H17).
2. ~~Aplicar a 0034~~ e ~~publicar 1.055, 1.056 e 2.052~~ — feito em 12/12/2026 (H18; commit 1eeadcc em `obra-aberta/fase-1`).
3. ~~Aplicar a 0035 e publicar o 2.006~~ — feito em 12/12/2026 (H19; commit ab0d53e). Falta a conferência no SQL Editor: `select (select count(*) from licitacao_filtrar('{}')) = (select count(*) from licitacao_consulta) as catalogo_igual, (select quantidade from indicadores_licitacoes('{}') where dimensao='total') as total, jsonb_array_length(licitacao_monitor_pncp('{}')->'oportunidades') as monitor;` deve trazer `true`, o total do catálogo e o mesmo número que o monitor mostra.
3a. ~~Aplicar a 0036 e publicar o 1.026~~ — feito em 12/12/2026 (H20; a primeira tentativa no SQL Editor rodou só um trecho e nada foi aplicado; a segunda conferiu 5 colunas, 1 versão da função e a assinatura com `p_rejeicoes`; commit 5e5bf5a). Após o cron: `select fonte, referencia, lidos, inseridos, alterados, repetidos, rejeitados, rejeicoes from licitacao_coletas order by id desc limit 6;` — execuções antigas com contagens nulas; nas novas, `inseridos + alterados + repetidos = lidos`.
3b. ~~Aplicar a 0037 e publicar o 1.027~~ — feito em 12/12/2026 (H21; conferência `1, 1, … p_ajustes jsonb`; commit 31f7f10).
3c. ~~Aplicar a 0038 e publicar o 1.034~~ — feito em 12/12/2026 (H22; commit 040f745). Primeira leitura em produção: PNCP sem coleta (o executor do PNCP ainda não rodou), Compras.gov.br e TCE-RJ em dia (conclusão às 11h48 UTC, 50 s e 19 s).
3d. ~~Aplicar a 0039 e publicar o 1.033~~ — feito em 12/12/2026 (H23; conferência `2, 0`; commit 4cbba0a). Falta clicar em "Sincronizar agora" no PNCP (abaixo) se ainda não foi feito. Instrução original: aplicar `0039_licitacao_sincronizacao_manual.sql` **antes** de publicar o 1.033: sem a tabela, o botão responde "Não foi possível iniciar a sincronização" (nada além disso quebra). Conferência: `select (select count(*) from pg_proc where proname in ('licitacao_abrir_sincronizacao','licitacao_fechar_sincronizacao')) as funcoes, (select count(*) from licitacao_sincronizacoes) as registros;` deve trazer `2` e `0`. Depois de publicar, **em Catálogo → Situação das coletas, clicar em "Sincronizar agora" no PNCP**: deve concluir em 1 a 2 minutos, o cartão passa a "Em dia" e o aviso do monitor some. Isso também adianta o item 4 abaixo sem esperar o cron.
3e. ~~Aplicar a 0040 e publicar o 1.038~~ — feito em 13/12/2026 (H24; conferência `1, 1, … p_ignorados jsonb DEFAULT '{}'::jsonb`; commit 67be979). Instrução original: aplicar `0040_licitacao_coletas_ignorados.sql` **antes** de publicar o 1.038: o coletor novo chama `confirmar_pagina_licitacoes` com `p_ignorados`; sem a migração, as três coletas falham na primeira página (sem gravar registros) até ela ser aplicada. A ordem inversa é segura: o código publicado continua funcionando depois da 0040. Conferência: `select (select count(*) from information_schema.columns where table_name='licitacao_coletas' and column_name='ignorados') as coluna, (select count(*) from pg_proc where proname='confirmar_pagina_licitacoes') as versoes, (select pg_get_function_arguments(oid) from pg_proc where proname='confirmar_pagina_licitacoes') as assinatura;` deve trazer `1`, `1` e a assinatura terminando em `p_ignorados jsonb DEFAULT '{}'::jsonb`. Depois de publicar, o próximo "Sincronizar agora" do PNCP (ou o cron) mostra no histórico a coluna "Fora do escopo"; uma execução diária deve levar em torno de 2 a 3 minutos.
3f. ~~Aplicar a 0041 e publicar o 1.039~~ — feito em 13/12/2026 (H25; commit cf34158; carga inicial com 2 retificações reais). Falta publicar a correção da janela do ato (H25) e conferir os atos: `select identificador, ato->>'data' data, ato->>'justificativa' justificativa, ato_erro from licitacao_eventos where fonte = 'PNCP';`. Se algum dos 2 eventos da carga inicial já tiver `ato` vazio (`{}`) por ter sido consultado antes da correção, liberar para nova consulta: `update licitacao_eventos set ato = null, ato_consultado_em = null where fonte = 'PNCP' and atualizada_fonte is null and ato = '{}'::jsonb;`. Instrução original: aplicar `0041_licitacao_eventos.sql` e publicar o 1.039, em qualquer ordem: o coletor publicado antes da 0041 não busca atos, e o código novo sem a 0041 pula a busca e mostra "Não foi possível ler as alterações recentes" no dashboard. A migração gera os eventos de todo o histórico já gravado na mesma transação. Conferência: `select tipo, count(*), count(*) filter (where observada_em > now() - interval '14 days') as recentes, min(ocorrido_em)::date, max(ocorrido_em)::date from licitacao_eventos group by tipo order by 2 desc;` e, para ver se a comparação não confundiu formato com retificação, `select fonte, e.mudancas->0->>'campo' campo, count(*) from licitacao_eventos e where tipo = 'retificação' group by 1, 2 order by 3 desc;` mais uma amostra de cada campo: `select fonte, identificador, ocorrido_em, mudancas from licitacao_eventos where tipo = 'retificação' order by random() limit 10;`. Depois da coleta seguinte do PNCP (cron ou "Sincronizar agora"): `select count(*) filter (where ato_consultado_em is not null) consultados, count(*) filter (where ato ? 'data') com_ato, count(*) filter (where ato_erro is not null) com_erro from licitacao_eventos where fonte = 'PNCP' and observada_em > now() - interval '14 days';` e o painel "Alterações nos últimos 30 dias" no dashboard.
4. Após o cron das 10h UTC do dia seguinte: `select referencia, paginas, lidos, erro, concluida from licitacao_coletas where fonte='PNCP';` deve mostrar a execução concluída; `select count(*) from licitacao_oportunidades where 'PNCP' = any(fontes) and encerramento_em > now() and situacao_id is null;` deve dar 0; o monitor deve abrir com a data da coleta nova. Conferir também se as 6 oportunidades que só apareciam no monitor novo (H17) voltaram com situação oficial.
5. Na primeira visita de cada pessoa ao monitor: os filtros do navegador passam para a conta e, havendo favoritos antigos, aparece o pedido de importação. Conferir em outro navegador que favoritos e filtros aparecem iguais.

**Entrega desta rodada:** correção do ato publicada; conferência única do aceite do M1 (`aceite-m1.sql`) escrita e validada (H26). Primeira rodada do aceite em produção: bloqueada porque o PNCP ainda não rodou pelo executor novo (H27). PNCP sincronizado pela tela e agendamento das 11h passando a cobrir o PNCP (H28).

| Fase | Itens entregues | Itens abertos |
| --- | ---: | ---: |
| 1. Dados, integrações e monitoramento | 19 | 39 |
| 2. Dashboard, oportunidades e participação | 9 | 98 |
| 3. Inteligência documental e aderência | 0 | 34 |
| 4. Inteligência comercial e viabilidade | 0 | 25 |
| 5. Expansão das fontes e evolução do produto | 0 | 22 |

## Como usar este arquivo a cada rodada

1. Ler as instruções em `AGENTS.md`, este ponto de retomada e o último registro do diário. Conferir o estado do código, do banco e das integrações relevantes antes de editar.
2. Trabalhar em **um ID por vez**. Na abertura, registrar no ponto de retomada o ID em andamento, seu objetivo e como será validado. A numeração indica a sequência padrão. Havendo dependência de outra fase, identificar o ID necessário e avançar no primeiro trabalho viável.
3. Usar `[ ]` para pendente, em andamento, parcial ou bloqueado; escrever o estado ao lado do ID quando houver trabalho iniciado. Usar `[x]` somente após o aceite. Para uma entrega em produção, conferir também migração, publicação e comportamento pelo caminho usado pela equipe. Reabrir o item se houver regressão.
4. Após **cada feito**, atualizar o item, a contagem e o diário na mesma rodada. Informar ambiente, evidência ou comando, resultado observado, erro e correção. Uma falha ainda aberta precisa de impacto e próximo teste. Evitar registrar credenciais e dados pessoais.
5. Resolver erros recuperáveis e continuar enquanto houver trabalho autorizado. Diante de dependência externa, registrar o que falta, quem pode liberar e qual item independente pode avançar. Ao encerrar, dizer explicitamente o que terminou, o que ficou parcial e **qual ID vem depois e por quê**. Atualizar o ponto de retomada.
6. Manter os IDs estáveis ao detalhar o plano. Usar sufixos para novas subtarefas (por exemplo, 1.014a). Recontar as caixas após alterações. O assistente responsável pela entrega atualiza o plano; a equipe só precisa decidir questões que realmente dependem dela.

## Cobertura e bases existentes

- **PNCP.** Propostas abertas por UF da unidade e prazo nos próximos 90 dias. Coleta diária agendada para 10h UTC, com histórico dos campos normalizados desde a implantação. [Manual oficial](https://www.gov.br/pncp/pt-br/pncp/manuais/ManualPNCPAPIConsultasVerso1.0.pdf)
- **Compras.gov.br.** Janela móvel de sete dias de publicação, por modalidade configurada e UF da unidade. A coleta complementar começa na faixa das 11h UTC. [API oficial](https://dadosabertos.compras.gov.br/swagger-ui/index.html)
- **TCE-RJ.** Exercício corrente, páginas por deslocamento e limite. A capital requer acompanhamento próprio. O município ou ente informado pela fonte e o local de execução são campos distintos. [API oficial](https://dados.tcerj.tc.br/api/v1/docs)
- **Aplicação.** Next.js, TypeScript, Tailwind e Supabase. Aproveitar o cadastro interno de licitações, disputa, status, checklist e os módulos já existentes de agenda, acervo, propostas, orçamento, referências, contratos e obras. A existência dessas telas não comprova integração entre elas.


## Revisão do roteiro — proposta de 12/12/2026 (aguardando aprovação da Tyron)

Esta seção não altera IDs nem caixas. Ela reordena a execução em marcos verticais (cada marco entrega algo utilizável) e acrescenta itens que faltavam para a visão original: um robô que encontra, filtra, resume e avisa, sem abrir órgão por órgão. Aprovada, ela passa a definir a ordem de execução; a numeração das fases continua valendo como catálogo.

### Diagnóstico (código e APIs conferidos em 12/12/2026)

1. **Dois caminhos de dados.** O monitor lê um JSON único em `monitoramento_pncp` e filtra no navegador; o catálogo e o dashboard leem visões que fazem `DISTINCT ON` sobre todo o histórico de `licitacao_versoes_fonte` a cada consulta. Toda tela nova construída sobre isso seria refeita, e o custo das visões cresce a cada coleta.
2. **O coletor PNCP descarta campos que o plano pretende obter depois.** A resposta de `/contratacoes/proposta` já traz código IBGE da unidade, esfera e poder do órgão (2.027, 2.041), situação oficial, `dataAtualizacao` (1.038 sem reconciliação), SRP e amparo legal (1.050), modo de disputa, link do sistema de origem (plataforma, 2.045), processo e número (2.039) e informação complementar. O filtro `situacaoCompraId === 1` descarta suspensas sem registro (1.039).
3. **Volume medido.** 1.198 contratações com proposta aberta no RJ e 26.446 no Brasil (prazo até 90 dias). A coleta nacional para achar execução no RJ (1.019) cabe no executor com cursor já existente, em várias execuções do cron.
4. **Documentos sem raspagem.** `/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{seq}/arquivos` lista edital e anexos com URL de download, e `/itens` lista os itens. É a entrada da Fase 3.
5. **Fontes têm papéis diferentes.** PNCP e Compras.gov.br servem para oportunidades abertas; TCE-RJ é majoritariamente prestação de contas (histórico, órgãos, concorrentes). O indicador principal do dashboard hoje soma tudo (4.894 registros) e não diz quantas oportunidades relevantes estão abertas.
6. **Dependências invertidas.** Filtros por categoria, compatibilidade, alertas e o dashboard dependem da relevância (1.044–1.047) e da IA (Fase 3), mas essas vêm depois de 95 itens da Fase 2. Favoritos e filtros em `localStorage` já têm migração prevista (2.052): retrabalho garantido se a tela crescer antes.
7. **Lacunas frente à visão original.** Não há alerta por e-mail ou WhatsApp (2.089 é só interno), nem entrada de convites privados, Sistema S e estatais, nem envio manual de um PDF de edital para análise. A busca textual do site do PNCP (`/api/search`) não respondeu daqui e não é documentada: não deve ser base de coleta.
8. **Modelo interno separado.** `licitacoes` (Minhas licitações, checklist, disputa) não tem vínculo com o catálogo, e o status tem 5 valores contra as 14 etapas do Kanban proposto.

### Marcos de execução

| Marco | Entrega visível | IDs (existentes e novos) |
| --- | --- | --- |
| **M1 · Base única** | Monitor, catálogo e dashboard leem a mesma tabela; favoritos e filtros por usuário | 1.054, 1.055, 1.056, 1.025, 1.026, 1.027, 1.033, 1.034, 1.038, 1.039, 2.006, 2.052 |
| **M2 · Robô de relevância** | Oportunidades classificadas por categoria com motivo; novas de hoje e da semana; cobertura nacional com execução provável no RJ | 1.044–1.047, 1.049, 1.051, 1.019, 1.057, 2.007, 2.008 |
| **M3 · Central visual** | Dashboard com gráficos e mapa, cards e tabela, detalhe com documentos, calendário de prazos | 1.058, 2.009, 2.012, 2.013, 2.017, 2.024–2.027, 2.035, 2.037, 2.039–2.045, 2.047, 2.051, 2.056–2.063, 2.074–2.076, 2.079, 2.080, 2.087, 2.098 |
| **M4 · Alertas** | Resumo diário por e-mail; aviso imediato no celular; preferências por usuário | 2.089, 2.090, 2.091, 2.096, 2.097, 2.105, 2.106, 2.107 |
| **M5 · IA no edital** | Resumo, requisitos com página e trecho, ponto de atenção e nota de compatibilidade | 3.001, 3.003, 3.004–3.015, 3.017, 3.019–3.021, 3.027–3.031, 3.033, 3.034, 2.011, 2.046, 2.094 |
| **M6 · Participação** | Kanban ligado a Minhas licitações, tarefas, notas e histórico | 2.066–2.071, 2.014–2.016, 2.028, 3.022–3.026 |
| **M7 · Inteligência e expansão** | Fontes privadas e municipais; concorrentes, contratos, PCA, orçamento | 5.019–5.022, Fase 4, demais itens da Fase 5 |

**Adiados sem perda.** 1.020–1.024, 1.028–1.032, 1.035–1.037, 1.040–1.043 passam para um bloco de robustez depois do M3, salvo regressão observada. Os itens restantes da Fase 2 (modos mapa/Kanban na mesma pesquisa, exportações Excel e PDF, relatórios) seguem depois do M6.

### Itens novos

- [x] **1.054** Criar tabela de estado corrente (uma linha por chave, colunas tipadas, `tsvector` em português sem acento, primeira e última observação), gravada na mesma transação que as versões. Recriar `licitacao_catalogo` e `licitacao_consulta` sobre ela mantendo as colunas atuais e comparar contagens com H5.
- [ ] **1.055** · 0032 aplicada e código publicado; falta observar o cron · Ampliar o normalizador PNCP com os campos do item 2 do diagnóstico e guardar a situação oficial em vez de descartar.
- [ ] **1.056** · 0033 aplicada, paridade conferida e código publicado; falta observar o cron · Migrar o PNCP para o executor com cursor de `licitacao_coletas` e aposentar `monitoramento_pncp` após paridade de contagem.
- [ ] **1.057** Detectar município fluminense citado no objeto de certames de fora do RJ e marcar como execução provável, enviando à revisão de 1.018.
- [ ] **1.058** Importar a malha municipal do RJ (IBGE) para o mapa coroplético.
- [ ] **2.105** Enviar resumo diário por e-mail com novas oportunidades relevantes e prazos próximos.
- [ ] **2.106** Enviar alerta imediato por WhatsApp (API oficial, mensagens modelo) ou canal alternativo decidido pela Tyron.
- [ ] **2.107** Configurar por usuário categorias, valor mínimo, regiões e canais dos alertas.
- [ ] **3.033** Analisar edital enviado manualmente (PDF ou link) pelo mesmo fluxo de IA.
- [ ] **3.034** Definir limite mensal de custo da IA, cache por SHA-256 do documento e análise automática só acima de uma relevância mínima.
- [ ] **5.019** Cadastrar oportunidade privada ou de convite com anexos e passá-la pelo mesmo fluxo.
- [ ] **5.020** Ler convites recebidos em caixa de e-mail dedicada e criar oportunidades para revisão.
- [ ] **5.021** Avaliar portais do Sistema S no RJ, estatais e grandes compradores privados com cadastro de fornecedor.
- [ ] **5.022** Avaliar diários oficiais municipais (inclusive Querido Diário) para municípios que ainda não publicam no PNCP.

### Decisões que dependem da Tyron

1. Aprovar esta ordem de marcos (próximo ID passaria a ser 1.054).
2. Kanban: reduzir as 14 etapas a 7 colunas com subetapa (Nova → Triagem → Em análise → Preparando proposta → Enviada → Disputa/habilitação → Resultado)?
3. Canal de alerta imediato: WhatsApp oficial (exige verificação da empresa na Meta e tem custo por mensagem) ou começar só por e-mail.
4. Abrangência: só RJ, ou RJ mais estados vizinhos.
5. Teto mensal de gasto com IA.

## Fase 1 — Dados, integrações e monitoramento

### Base existente e continuidade

- [x] **1.001** Perfil admin/gestor consulta o catálogo protegido.
- [x] **1.002** Cron do PNCP coleta propostas abertas no RJ.
- [x] **1.003** Paginar PNCP e repetir falhas transitórias.
- [x] **1.004** Preservar a última coleta íntegra após falha.
- [x] **1.005** Guardar versões por identificador e data de observação.
- [x] **1.006** Reprocessar uma coleta sem duplicar versões.
- [x] **1.007** Coletar Compras.gov.br por publicação, modalidade e UF da unidade.
- [x] **1.008** Coletar TCE-RJ por exercício e deslocamento.
- [x] **1.009** Agendar os coletores complementares no servidor.
- [x] **1.010** Confirmar página e cursor na mesma transação.
- [x] **1.011** Consultar páginas, linhas, conclusão e erro das execuções complementares.
- [x] **1.012** Conciliar PNCP e Compras.gov.br pela identificação oficial.
- [x] **1.013** Conservar identidade de origem dos registros TCE-RJ.

**Aceite do conjunto.** Evidências H1–H4 no diário. Os limites de cada fonte constam do quadro de cobertura.

### Território e local de execução

- [x] **1.014** Cadastrar os 92 municípios fluminenses com código IBGE e UF.
- [x] **1.015** Associar cada município à divisão regional adotada e documentar a referência.
- [x] **1.016** Separar município da unidade, ente informante e município de execução no modelo.
- [x] **1.017** Guardar múltiplos locais por certame com trecho, documento, página ou item e data de verificação.
- [x] **1.018** Registrar localização incerta e permitir confirmação humana com autoria.
- [ ] **1.019** Testar estratégia nacional em lotes pequenos com janela e tempo limite.
- [ ] **1.020** Validar uma contratação de unidade externa ao RJ com execução documentada no estado.
- [ ] **1.021** Incluir o caso validado no catálogo e nos filtros de execução.
- [ ] **1.022** Exibir matriz município × fonte com data, cobertura e lacunas.
- [ ] **1.023** Permitir cadastrar outra UF e seus municípios sem alterar o código.
- [ ] **1.024** Validar a cobertura da capital separadamente dos municípios jurisdicionados pelo TCE-RJ.

**Aceite do conjunto.** Conferir o cadastro com a fonte oficial; distinguir município sem registros de município sem cobertura verificada. Usar o caso H6 para o teste externo.

### Operação do robô

- [ ] **1.025** · atendido em código pelo 1.056; aceite junto com ele · Registrar também cada tentativa PNCP com início, fim e resultado.
- [ ] **1.026** · 0036 aplicada e código publicado; falta conferir após o cron · Medir por fonte quantos registros foram inseridos, alterados, repetidos e rejeitados.
- [ ] **1.027** · 0037 aplicada e código publicado; falta conferir após o cron · Validar formato, datas, valores e identificadores antes de aceitar a página.
- [ ] **1.028** Reter registros rejeitados com motivo e permitir reprocessamento.
- [ ] **1.029** Preservar evidência bruta e endereço estável de origem por versão.
- [ ] **1.030** Testar retentativas com espera progressiva nos coletores complementares.
- [ ] **1.031** · parcial: teste automatizado em PGlite para o executor (teste-0033); falta um teste periódico contra produção · Automatizar teste de interrupção e retomada no último cursor confirmado.
- [ ] **1.032** Testar duas execuções simultâneas e verificar integridade.
- [ ] **1.033** · 0039 aplicada e código publicado; falta sincronizar o PNCP pela tela · Disponibilizar sincronização manual autenticada com resposta de andamento.
- [ ] **1.034** · 0038 aplicada, código publicado e primeira leitura conferida; falta ver o PNCP em dia · Mostrar última sincronização bem-sucedida, duração e defasagem por fonte.
- [ ] **1.035** Configurar periodicidade e fuso no servidor.
- [ ] **1.036** Organizar fila persistente por fonte e intervalo com limite de tentativas.
- [ ] **1.037** Implementar carga histórica por período e testar reinício.
- [ ] **1.038** · 0040 aplicada e código publicado; falta conferir a primeira execução real · Coletar alterações por data de atualização ou reconciliação periódica documentada.
- [ ] **1.039** · 0041 aplicada, código publicado e carga inicial conferida; falta publicar a correção da janela e conferir os atos · Detectar retificação, suspensão, cancelamento e reabertura com ato oficial.
- [ ] **1.040** Revisar possíveis duplicatas sem identificador comum preservando as duas origens.
- [ ] **1.041** Versionar documentos e vincular retificações ao documento anterior.
- [ ] **1.042** Testar leitura e escrita com cada perfil e acesso anônimo.
- [ ] **1.043** Testar restauração dos registros e retomada do robô após indisponibilidade.

**Aceite do conjunto.** Usar uma página real por fonte, repetir o lote e comparar contagem e conteúdo. Registrar falha induzida, tempo de recuperação e eventual perda.

### Relevância e abrangência

- [ ] **1.044** Cadastrar categorias e subcategorias editáveis.
- [ ] **1.045** Importar vocabulário inicial de obras civis, infraestrutura e serviços urbanos.
- [ ] **1.046** Permitir termos de inclusão e exclusão por categoria.
- [ ] **1.047** Versionar critérios de triagem e permitir reclassificar o histórico.
- [ ] **1.048** Catalogar modalidades e procedimentos por fonte com códigos e vigência.
- [ ] **1.049** Identificar concorrências, pregões, dispensas, credenciamentos e chamamentos.
- [ ] **1.050** Tratar registro de preços, concessões, PPPs, pré-qualificação e manifestações de interesse.
- [ ] **1.051** Separar oportunidades competitivas, diretas, encerradas e futuras.
- [ ] **1.052** Verificar que a coleta aceita orçamento sigiloso, ausente e qualquer faixa de valor.
- [ ] **1.053** Verificar por amostra os órgãos municipais, estaduais, federais, militares, empresas públicas e demais entidades, com cadastro aberto.

**Aceite do conjunto.** Validar classificação em editais reais de manutenção predial, pavimentação, limpeza urbana, locação de equipamentos e objetos irrelevantes.

## Fase 2 — Dashboard, oportunidades e participação

### Dashboard

- [x] **2.001** Total de registros conciliado com o catálogo.
- [x] **2.002** Gráfico por fonte abre o filtro correspondente.
- [x] **2.003** Gráfico mensal de publicações abre o mês correspondente.
- [x] **2.004** Ranking de localidades informadas abre a listagem.
- [x] **2.005** Ranking de modalidades abre a listagem.
- [ ] **2.006** · 0035 aplicada e código publicado; falta conferir nas três telas · Criar camada comum de filtros entre indicadores e listagens.
- [ ] **2.007** Mostrar novas oportunidades de hoje pela primeira observação.
- [ ] **2.008** Mostrar novas oportunidades da semana.
- [ ] **2.009** Contar abertas por situação oficial e prazo aplicável.
- [ ] **2.010** Contar encerradas com situação verificável.
- [ ] **2.011** Contar oportunidades com alta compatibilidade após Fase 3.
- [ ] **2.012** Contar prazos próximos com regra configurável.
- [ ] **2.013** Contar favoritas do usuário.
- [ ] **2.014** Contar licitações em análise.
- [ ] **2.015** Contar licitações em participação.
- [ ] **2.016** Contar licitações vencidas pela empresa.
- [ ] **2.017** Somar valor das abertas e informar quantas não têm valor disponível.
- [ ] **2.018** Somar propostas efetivamente apresentadas.
- [ ] **2.019** Somar contratos conquistados a partir dos valores assinados.
- [ ] **2.020** Calcular taxa de sucesso com denominador explícito.
- [ ] **2.021** Permitir visão diária, semanal e anual além da mensal.
- [ ] **2.022** Exibir evolução financeira e comparação entre períodos.
- [ ] **2.023** Mostrar quantidade e valor por município de execução confirmado.
- [ ] **2.024** Criar ranking de órgãos.
- [ ] **2.025** Exibir distribuição por categoria de serviço.
- [ ] **2.026** Exibir distribuição por faixa de valor.
- [ ] **2.027** Exibir distribuição por esfera.
- [ ] **2.028** Mostrar funil de participação.
- [ ] **2.029** Mostrar série de vitórias e perdas.
- [ ] **2.030** Mostrar histórico de oportunidades por primeira observação.

**Aceite do conjunto.** Para cada indicador, confrontar com a consulta detalhada usando o mesmo período, fuso, perfil e filtros. Gráficos devem navegar ao mesmo conjunto. Base histórica H5.

### Oportunidades e filtros

- [x] **2.031** Consultar catálogo paginado por fonte e objeto.
- [x] **2.032** Acessar o registro oficial de cada item.
- [x] **2.033** Filtrar catálogo por mês de publicação, modalidade e localidade informada.
- [x] **2.034** Exibir cards com favoritos locais no monitor PNCP.
- [ ] **2.035** Criar tabela com ordenação e seleção de colunas.
- [ ] **2.036** Criar lista compacta.
- [ ] **2.037** Unificar cards, tabela e lista com os mesmos filtros.
- [ ] **2.038** Alternar para mapa, calendário e Kanban mantendo a pesquisa.
- [ ] **2.039** Buscar por número do edital e processo.
- [ ] **2.040** Filtrar por município de execução, região e UF.
- [ ] **2.041** Filtrar por órgão e esfera no catálogo unificado.
- [ ] **2.042** Filtrar por categoria e subcategoria.
- [ ] **2.043** Filtrar por valores mínimo e máximo no catálogo.
- [ ] **2.044** Filtrar períodos de publicação, abertura e prazo de proposta separadamente.
- [ ] **2.045** Filtrar por situação e plataforma de disputa.
- [ ] **2.046** Filtrar por compatibilidade e prioridade.
- [ ] **2.047** Filtrar por favoritos, novos e não visualizados.
- [ ] **2.048** Filtrar por retificação.
- [ ] **2.049** Filtrar por visita técnica, garantia e atestado com estado desconhecido.
- [ ] **2.050** Filtrar por status interno e distância.
- [ ] **2.051** Salvar, nomear e reabrir combinações de filtros por usuário.
- [ ] **2.052** · 0034 aplicada e código publicado; falta conferir em dois navegadores · Migrar favoritos locais por usuário com confirmação de titularidade.
- [ ] **2.053** Selecionar vários registros e favoritar em lote.
- [ ] **2.054** Alterar status em lote com histórico.
- [ ] **2.055** Exportar a seleção e preservar filtros.

**Aceite do conjunto.** Comparar as chaves devolvidas em cada modo; testar filtros combinados, vazio, paginação, retorno do detalhe e persistência em outro dispositivo.

### Detalhe e participação

- [ ] **2.056** Inventariar campos e apresentar número, processo, órgão e identificação da fonte.
- [ ] **2.057** Apresentar execução, categoria, esfera, modalidade e plataforma.
- [ ] **2.058** Apresentar valor, publicação, abertura, entrega e prazo de execução com origem.
- [ ] **2.059** Disponibilizar documentos oficiais por versão para visualizar e baixar.
- [ ] **2.060** Exibir situação oficial, status interno e última atualização separadamente.
- [ ] **2.061** Destacar novas, urgentes, retificadas, suspensas e de alta compatibilidade.
- [ ] **2.062** Criar URL estável por oportunidade pública.
- [ ] **2.063** Criar abas de visão geral, prazos e histórico de alterações.
- [ ] **2.064** Conectar abas de análise, habilitação técnica e financeira aos resultados da Fase 3.
- [ ] **2.065** Conectar abas de orçamento, concorrentes e resultado à Fase 4.
- [ ] **2.066** Registrar anotações e decisões internas com autoria.
- [ ] **2.067** Criar tarefas com responsável e vencimento.
- [ ] **2.068** Vincular oportunidade ao cadastro de Minhas licitações uma única vez.
- [ ] **2.069** Implementar etapas do Kanban e migração dos status antigos.
- [ ] **2.070** Movimentar por arrastar e soltar e oferecer ação acessível por teclado.
- [ ] **2.071** Registrar antes, depois, autor e hora de cada movimentação.
- [ ] **2.072** Registrar prazos internos, custos e motivo de descarte.

**Aceite do conjunto.** Testar o ciclo do edital à participação, movimentação concorrente, retorno de etapa e reabertura do registro sem perder o checklist existente.

### Mapa, calendário e interface

- [ ] **2.073** Cadastrar sede da empresa com coordenadas e origem.
- [ ] **2.074** Posicionar marcadores com precisão declarada.
- [ ] **2.075** Agrupar marcadores e alternar mapa de calor.
- [ ] **2.076** Exibir quantidade, valor e categorias por município.
- [ ] **2.077** Aplicar filtro de raio e informar como a distância foi calculada.
- [ ] **2.078** Abrir detalhe pelo marcador preservando filtros.
- [ ] **2.079** Criar calendário mensal, semanal e diário.
- [ ] **2.080** Distinguir abertura de proposta, sessão pública e visita.
- [ ] **2.081** Exibir esclarecimentos, impugnações, recursos e entregas documentais.
- [ ] **2.082** Integrar certidões, tarefas e assinaturas com cores e legenda.
- [ ] **2.083** Organizar menu lateral recolhível dos módulos liberados.
- [ ] **2.084** Adicionar busca global com permissões.
- [ ] **2.085** Validar tema claro e escuro e navegação responsiva.
- [ ] **2.086** Revisar ícones, dicas, foco, contraste e navegação por teclado.
- [ ] **2.087** Validar estados de carregamento, vazio, erro e confirmação.
- [ ] **2.088** Medir desempenho do catálogo, mapa e indicadores com volume real.

**Aceite do conjunto.** Comparar cada ponto com sua evidência. Verificar calendário em Brasília, mudança de mês e acesso em celular.

### Notificações e relatórios

- [ ] **2.089** Criar central exclusivamente interna por usuário.
- [ ] **2.090** Notificar oportunidade nova e prazo próximo.
- [ ] **2.091** Notificar alteração, retificação, suspensão, cancelamento e reabertura.
- [ ] **2.092** Notificar resultado e documento a vencer.
- [ ] **2.093** Notificar erro e recuperação de fonte.
- [ ] **2.094** Notificar alta aderência após Fase 3.
- [ ] **2.095** Notificar PCA e vencimento de contrato após Fase 4.
- [ ] **2.096** Marcar como lida, arquivar e salvar preferências.
- [ ] **2.097** Impedir alerta duplicado no reprocessamento do mesmo evento.
- [ ] **2.098** Exportar CSV com acentos, datas, valores e proteção contra fórmulas.
- [ ] **2.099** Exportar Excel tipado com filtros e colunas selecionadas.
- [ ] **2.100** Gerar PDF paginado com período, filtros e fontes.
- [ ] **2.101** Gerar relatórios por período, cidade, órgão e categoria.
- [ ] **2.102** Gerar relatórios de participação, vitórias, perdas e desempenho.
- [ ] **2.103** Gerar relatórios de concorrentes, contratos e oportunidades previstas após Fase 4.
- [ ] **2.104** Gerar relatórios de documentação e acervo após Fase 3.

**Aceite do conjunto.** Comparar totais exportados com o catálogo sob o mesmo perfil. Testar preferências e isolamento das notificações.

## Fase 3 — Inteligência documental e aderência

### Leitura documental com IA

- [ ] **3.001** Indexar edital, termo de referência, projetos, memorial, minuta e anexos.
- [ ] **3.002** Ler planilhas orçamentárias e cronogramas físico-financeiros.
- [ ] **3.003** Aplicar OCR a digitalizados e sinalizar qualidade insuficiente.
- [ ] **3.004** Identificar retificação e invalidar a análise da versão superada.
- [ ] **3.005** Extrair resumo, objeto e valor.
- [ ] **3.006** Extrair execução, pagamento, julgamento e regime.
- [ ] **3.007** Extrair habilitação, atestados e quantitativos mínimos.
- [ ] **3.008** Extrair CAT, ART, CREA/CAU e responsáveis exigidos.
- [ ] **3.009** Extrair índices contábeis, patrimônio e capital social mínimos.
- [ ] **3.010** Extrair garantia de proposta e garantia contratual separadamente.
- [ ] **3.011** Extrair visita, consórcio e subcontratação.
- [ ] **3.012** Extrair reajuste, multas, riscos e inexequibilidade.
- [ ] **3.013** Anexar documento, versão, página ou item e trecho a cada achado.
- [ ] **3.014** Marcar requisitos ausentes ou duvidosos para conferência.
- [ ] **3.015** Permitir revisão humana e registrar correções.
- [ ] **3.016** Aplicar classificação semântica a objetos sem palavras-chave literais.
- [ ] **3.017** Medir precisão, custo e tempo em amostra revisada.

**Aceite do conjunto.** Confrontar campos com os originais; testar arquivo ilegível, requisito ausente, planilha com várias abas e edital retificado.

### Documentação, acervo e compatibilidade

- [ ] **3.018** Auditar upload, download, edição, validade e acesso no acervo atual.
- [ ] **3.019** Cadastrar documentos societários, CNPJ, certidões e declarações.
- [ ] **3.020** Organizar CREA, documentos de responsáveis, balanços e índices.
- [ ] **3.021** Gerar checklist de habilitação por edital com referência ao documento válido.
- [ ] **3.022** Cadastrar atestados, CATs e ARTs vinculados a obras e profissionais.
- [ ] **3.023** Registrar contratante, serviços, unidades, quantidades, datas, valores e comprovantes.
- [ ] **3.024** Separar capacidade técnico-operacional de acervo técnico-profissional.
- [ ] **3.025** Comparar unidades e quantitativos sem somar comprovações duplicadas.
- [ ] **3.026** Exibir lacunas que exigem conferência de engenheiro.
- [ ] **3.027** Configurar critérios e pesos da nota de 0 a 100.
- [ ] **3.028** Avaliar objeto, técnica, operação, finanças e localização.
- [ ] **3.029** Avaliar prazo, documentos, equipe, equipamentos, histórico e riscos.
- [ ] **3.030** Mostrar cobertura das evidências e contribuição de cada critério.
- [ ] **3.031** Aplicar faixas 0–24, 25–49, 50–74, 75–89 e 90–100.
- [ ] **3.032** Versionar avaliação e recalcular após mudança no acervo ou edital.

**Aceite do conjunto.** Reproduzir a pontuação com as evidências disponíveis; diferenciar aderência, habilitação e probabilidade de vitória.

## Fase 4 — Inteligência comercial e viabilidade

### PCA, órgãos, concorrentes e contratos

- [ ] **4.001** Importar PCA com fonte, órgão, município, previsão, prioridade e valor.
- [ ] **4.002** Versionar alterações de objeto, valor, data e situação.
- [ ] **4.003** Favoritar previsão e vincular edital posterior mediante evidência.
- [ ] **4.004** Aplicar categorias e compatibilidade a contratações futuras.
- [ ] **4.005** Criar perfil por órgão com identificação e links oficiais.
- [ ] **4.006** Exibir frequência, evolução, categorias e valores licitados e contratados.
- [ ] **4.007** Vincular PCA, vencedores e contratos ao órgão e gerar rankings.
- [ ] **4.008** Identificar concorrentes por CNPJ e permitir acompanhamento.
- [ ] **4.009** Apresentar município, órgãos, categorias, vitórias e valores contratados.
- [ ] **4.010** Calcular desconto por item ou lote comparável.
- [ ] **4.011** Calcular frequência e taxa de sucesso apenas com universo conhecido.
- [ ] **4.012** Integrar resultados públicos à participação interna.
- [ ] **4.013** Coletar contratos, empresa, vigência, valor inicial e documentos.
- [ ] **4.014** Versionar aditivos, valor atualizado, prorrogação e situação.
- [ ] **4.015** Sinalizar proximidade do vencimento e vincular eventual nova contratação.

**Aceite do conjunto.** Conferir um PCA convertido, um lote com desconto comparável e um contrato prorrogado. Expor origem e lacunas.

### Simulação financeira e passagem para obras

- [ ] **4.016** Importar orçamento oficial com validação de unidades e totais.
- [ ] **4.017** Cruzar itens com referências SINAPI, SICRO e EMOP por competência.
- [ ] **4.018** Registrar materiais, mão de obra, equipamentos e custos indiretos.
- [ ] **4.019** Registrar mobilização, desmobilização, BDI e tributos.
- [ ] **4.020** Registrar garantias, prazo de pagamento e capital de giro.
- [ ] **4.021** Simular desconto e margem com memória de cálculo.
- [ ] **4.022** Comparar cenários e versionar a proposta aprovada.
- [ ] **4.023** Criar obra a partir de uma licitação ganha conforme marco aprovado pela Tyron.
- [ ] **4.024** Transferir orçamento, cronograma, documentos e dados contratuais.
- [ ] **4.025** Vincular obra e licitação e testar repetição sem gerar segunda obra.

**Aceite do conjunto.** Validar com orçamento da empresa e simular duas solicitações para converter o mesmo contrato.

## Fase 5 — Expansão das fontes e evolução do produto

### Ampliação contínua e comercialização futura

- [ ] **5.001** Validar TCM-RJ para cobertura municipal da capital.
- [ ] **5.002** Validar SIGA-RJ.
- [ ] **5.003** Avaliar portais oficiais e transparência das 92 prefeituras.
- [ ] **5.004** Avaliar diários municipais.
- [ ] **5.005** Avaliar Diário Oficial do Estado.
- [ ] **5.006** Avaliar Diário Oficial da União.
- [ ] **5.007** Avaliar Portal de Compras Públicas.
- [ ] **5.008** Avaliar BLL Compras.
- [ ] **5.009** Avaliar Licitanet.
- [ ] **5.010** Avaliar BNC.
- [ ] **5.011** Avaliar Licitações-e.
- [ ] **5.012** Avaliar Petronect para Petrobras e Transpetro.
- [ ] **5.013** Avaliar portais próprios dos demais órgãos priorizados pelas lacunas.
- [ ] **5.014** Ordenar integrações pelo ganho de cobertura e pela confiabilidade.
- [ ] **5.015** Preparar inclusão de outras UFs com fontes e parâmetros próprios.
- [ ] **5.016** Projetar isolamento por construtora para eventual oferta por assinatura.
- [ ] **5.017** Testar separação entre empresas para documentos, acervo, notas, simulações e usuários.
- [ ] **5.018** Avaliar licenciamento, custos e modelo de assinatura antes da comercialização.

**Aceite do conjunto.** Para cada fonte: registrar condições de acesso, amostra real, identidade, cobertura e limites; depois abrir itens de conector, teste, conciliação e operação. Comercialização depende de decisão expressa da Tyron.

## Referências para aceite funcional

**Segmentos.** Na carga inicial de categorias, verificar construção, reformas, ampliações, demolições, terraplanagem, pavimentação, recapeamento, drenagem, saneamento, redes de água e esgoto, urbanização, infraestrutura, escolas, hospitais, unidades de saúde, praças e quadras. Incluir manutenção predial, preventiva e corretiva, elétrica, hidráulica, iluminação e energia solar. Nos serviços urbanos, incluir limpeza, varrição, capina, roçada, poda, jardinagem, paisagismo, resíduos, canais e contenção de encostas. Incluir locação de máquinas, engenharia, arquitetura, fiscalização, gerenciamento, topografia, geotecnia, conservação, sinalização e mão de obra operacional.

**Navegação solicitada.** Dashboard, oportunidades, mapa, inteligência artificial, minhas licitações, calendário, PCA, órgãos, municípios, concorrentes, contratos públicos, documentação, acervo, relatórios, notificações, fontes e configurações. Liberar o acesso a cada módulo junto com sua funcionalidade testada.

**Fluxo do Kanban.** Nova oportunidade → Favoritada → Em análise → Aguardando decisão → Análise técnica → Análise financeira → Preparação de documentação → Elaboração de orçamento → Proposta preparada → Proposta enviada → Em disputa → Em habilitação → Em recurso → Aguardando resultado. Resultados previstos: vencida, perdida ou descartada. Contrato assinado é um marco próprio. Validar saltos e retornos necessários com a equipe.

**Documentação.** Conferir contrato social, CNPJ, certidões municipais, estaduais, federais, trabalhistas e judiciais, FGTS, CREA, balanços, índices contábeis, responsáveis técnicos e declarações. Registrar órgão emissor, titular, validade e arquivo aplicável.

## Diário de execução

| Registro | Escopo e ambiente | O que foi feito e como foi verificado | Erro, correção ou pendência |
| --- | --- | --- | --- |
| H1 · 11/12/2026 | 1.001–1.004 · Produção | PNCP paginado com autenticação, persistência e cron; primeira execução confirmada pelo domínio oficial com 1.121 registros. Commits 90a269f e d200d2b. | HTTP 429 exigiu espaçamento e retentativa; timeout de 105 s em produção levou ao ajuste de região e duração. |
| H2 · 11/12/2026 | 1.005–1.006 · Supabase | Migração 0019 iniciou 1.121 versões. Reaplicar a mesma coleta manteve a contagem, verificada por asserção. Commit 0630139. | O período anterior à primeira observação não está disponível nesta trilha. |
| H3 · 11/12/2026 | 1.007–1.013 · Produção | Migração 0020. Compras: 603 linhas em 19 páginas. TCE: 5.134 em 11 páginas. Conferidas 1.711 repetições idênticas na segunda leitura do TCE. Catálogo identificou 246 correspondências por controle PNCP. Commit 6a65493. | A consulta exploratória de 455 registros foi de dispensas (código 6); a descrição anterior de pregão foi corrigida. Os testes de concorrência e falha induzida continuam abertos. |
| H4 · 11/12/2026 | 1.001, consulta e permissões · Supabase e Vercel | Consulta como usuário autenticado sem perfil autorizado retornou zero registros; repetição da rotina diária reconheceu cargas existentes. | Ainda falta testar a matriz completa de perfis, inclusive escrita. |
| H5 · 11/12/2026 | Fase 2, indicadores e catálogo · Produção | Migração 0021. Comparados 28 resultados do dashboard com consultas equivalentes do catálogo; zero divergências sobre 4.894 registros. TypeScript e ESLint aprovados. Commit e214fc6. | O gráfico geográfico usa a localidade informada pela fonte. Indicadores comerciais dependem do vínculo com a participação da Tyron. |
| H6 · 11/12/2026 | Cobertura territorial · Pesquisa | Confirmada unidade em Brasília e execução no Palácio Gustavo Capanema, no Rio, a partir do objeto do contrato oficial. [Contrato no PNCP](https://pncp.gov.br/app/contratos/01264142000129/2026/40) | Busca nacional por texto no Compras.gov.br retornou HTTP 504. O exemplo orienta o teste; a incorporação automática continua aberta. |
| H7 · 11/12/2026 | Organização do projeto · Repositório | Especificação desdobrada nas cinco fases; itens concluídos associados às evidências anteriores; protocolo de retomada incluído em AGENTS.md. | Próximo item 1.014. |
| H8 · 11/12/2026 | 1.014 · Supabase de produção | Migração 0022. Importados 92 municípios da UF 33/RJ. A segunda aplicação manteve 92 códigos distintos e todos os nomes idênticos em UTF-8 aos do [cadastro IBGE](https://servicodados.ibge.gov.br/api/v1/localidades/estados/33/municipios). | A comparação textual inicial apontou divergência; a conferência byte a byte descartou diferença nos dados gravados. Próximo: 1.015, referência regional para os filtros. |
| H9 · 11/12/2026 | 1.015 · Supabase de produção | Migração 0023. Adotada a [Divisão Regional do Brasil de 2017](https://www.ibge.gov.br/geociencias/organizacao-do-territorio/estrutura-territorial/15778-divisoes-regionais-do-brasil.html). Cada município referencia uma região imediata e, por ela, uma região intermediária. Nas duas aplicações, os 92 vínculos, códigos e nomes coincidiram com a API do IBGE: 14 regiões imediatas e 5 intermediárias. | Nenhum erro observado. Próximo: 1.016, distinguir local da unidade, ente informante e execução. |
| H10 · 11/12/2026 | 1.016 · Supabase e site de produção | Migração 0024 e commit 04025fc. Conferidos 4.894 certames: 1.478 com município da unidade e 3.416 com ente informante. Nenhum vínculo de execução presumido. Teste com dois municípios para uma versão passou e foi revertido. TypeScript, ESLint e deploy aprovados. | Corrigidos um parêntese na consulta de conferência e uma linha em branco na migração. Próximo: 1.017, guardar evidência documental de cada local. |
| H11 · 11/12/2026 | 1.017 · Supabase e site de produção | Migração 0025 e commit 930b7d8. Conferidos documento, trecho, data, página 2, item 3.1 e SHA-256 do edital 003/2026 de Paty do Alferes. Uma comprovação real em 4.894 certames. Testes revertidos validaram dois locais, rejeição sem página ou item e retirada da evidência antiga após troca de versão. TypeScript, ESLint e deploy aprovados. | Nenhum erro funcional observado. Próximo: 1.018, revisão humana com autoria. |
| H12 · 11/12/2026 | 1.018 · Supabase e catálogo de produção | Migração 0026, commit c3481b5. Perfis admin e gestor podem indicar, confirmar com evidência ou descartar com justificativa. Histórico por versão com autores e datas. No banco, transação revertida verificou autoria, duplicata, decisão repetida, versão superada, prova obrigatória, descarte e bloqueio sem perfil. TypeScript, ESLint e deploy aprovados. Rota sem sessão redirecionou ao login. | Nenhum erro observado. A submissão autenticada foi testada pelas funções do banco; a interação visual com uma conta da equipe não foi verificada. Próximo: 1.019, busca nacional delimitada. |
| H13 · 12/12/2026 | Revisão do roteiro · Repositório e APIs públicas | Lidos coletores, rotas, telas e migrações 0018–0026. Consultas reais ao PNCP: 1.198 abertas no RJ, 26.446 no Brasil; `/arquivos` e `/itens` responderam com edital e itens; campos úteis hoje descartados identificados. Proposta de sete marcos e 14 itens novos registrada na seção de revisão. | `/api/search` do PNCP não respondeu (tempo esgotado) e foi descartada como base. Uma consulta seguida retornou sem `data`, provável limite de taxa. Pendente: aprovação da Tyron. Próximo: 1.054 se aprovado; senão 1.019. |
| H14 · 12/12/2026 | 1.054 · parcial · PGlite local (Postgres 17) | Roteiro aprovado. Migração 0031 e `.down`: tabelas `licitacao_fonte_atual` e `licitacao_oportunidades` mantidas por gatilho de instrução na mesma transação das versões; colunas tipadas (CNPJ, valor, publicação, abertura, encerramento em Brasília), primeira observação e `tsvector` sem acento. As visões catálogo, consulta, fontes de revisão e evidências foram recriadas com as mesmas colunas. Teste `scripts/testes-licitacoes/teste-0031.mjs` com migrações 0018–0026 e amostra real (200 PNCP, 100 Compras.gov.br, 500 TCE-RJ): visões antigas e novas idênticas linha a linha antes e depois da migração, após novas coletas (retificação, item novo, mudança de chave por controle PNCP, repetição sem alteração), após coleta como `service_role`, após 20 mil versões extras, após reversão e após reaplicação; indicadores iguais. Contagem do catálogo com 20 mil versões extras: 7 ms contra 117 ms nas visões antigas. Perfil admin vê tudo; usuário sem perfil vê zero; anônimo é negado; escrita direta e recálculo são bloqueados para usuário autenticado. ESLint aprovado no teste. | O primeiro teste achou certames conciliados sem prazo: a versão mais recente vinha do Compras.gov.br sem esse campo. Corrigido: campos tipados ausentes são completados pela fonte mais recente que os tenha. O conector Supabase da sessão aponta para outro projeto e não foi usado. Pendente: aplicar 0031 em produção e comparar com H5. Próximo: aplicação da 0031; em paralelo, 1.055. |
| H15 · 12/12/2026 | 1.054 aplicada pela equipe · 1.055 parcial · PGlite e API pública | 1.054: equipe aplicou a 0031; a API REST respondeu 42501 (permissão negada) para as duas tabelas e PGRST205 para uma tabela inexistente, confirmando a criação. 1.055: `src/lib/pncp.ts` e `src/lib/coletasComplementares.ts` passam a gravar, com os mesmos nomes de campo, situação oficial, esfera, poder, UF, IBGE e nome da unidade, processo, número, SRP, amparo legal, modo de disputa, instrumento, plataforma, informação complementar e data de atualização na fonte. O Compras.gov.br ganha abertura e CNPJ. Suspensas, revogadas e anuladas deixam de ser descartadas; o monitor mostra a situação e o link do sistema da disputa. Migração 0032 e `.down`: 15 colunas tipadas e indexadas; informação complementar entra na busca com peso menor. Teste `scripts/testes-licitacoes/teste-0032.mjs` executa os coletores reais via jiti, com respostas reais em cache, sobre PGlite com a 0031. Resultados: 200 registros PNCP contra 171 antes (29 eram descartados: 12 revogadas, 3 anuladas, 14 suspensas); 142 com plataforma; 100 do Compras.gov.br completos, 64 com abertura; todos os IBGE da unidade existem no cadastro do RJ; repetição sem novas versões; visões idênticas às originais após 0032, após as coletas, após reversão e após reaplicação. TypeScript e ESLint sem erros nos arquivos alterados. | Primeira execução falhou no cliente simulado (datas como objeto no PGlite); ajustado para texto, como no PostgREST. Efeito esperado em produção: a primeira coleta após a publicação cria uma versão nova para cada registro PNCP e do Compras.gov.br na janela, uma única vez. O monitor passa a listar revogadas e anuladas com o rótulo da situação. Avisos antigos de ESLint em `licitacao/[id]/page.tsx` não foram alterados. Próximo: 1.056. |
| H16 · 12/12/2026 | 1.054 aceito · 1.055 parcial · 1.056 parcial · SQL Editor (equipe) e PGlite | Conferência da equipe após aplicar a 0032: 15 colunas novas; `licitacao_oportunidades` = 6.180 = total do catálogo, aceitando 1.054. Campos novos nulos em 6.180, como esperado antes da publicação do código. 1.056: o cron do PNCP passa a usar `sincronizarFonte` com `paginaPncp` (referência fixa por execução, prazo até referência + 90 dias, 2,1 s entre páginas); `coletarPncp` e a gravação de `monitoramento_pncp` saem do código. Migração 0033 e `.down`: `PNCP` aceito em `licitacao_coletas`; `licitacao_monitor_pncp()` devolve o formato que o monitor já consome, a partir da tabela única, com permissões de quem chama. Novo `apoio.mjs` concentra banco, cliente simulado e fontes simuladas para os testes. `teste-0033.mjs`: paridade de leitura com o JSON único (171 abertas, mesmos campos); falha induzida na página 3 preserva cursor, 100 registros e erro; a retomada começa na página 3 com a referência original e conclui com 4 páginas, 200 lidos e 200 versões sem duplicação; repetição no mesmo dia não abre execução; monitor mostra 200 abertas (29 não divulgadas) ordenadas por prazo; sem perfil vê lista vazia; anônimo negado; reversão e reaplicação conferidas. Testes 0031 e 0032 repetidos com o código atual; TypeScript e ESLint sem erros. README do monitoramento atualizado. | A equipe colou inicialmente o script de teste no SQL Editor (erro de sintaxe, nada aplicado); a migração correta foi aplicada em seguida. Pendente: aplicar 0033 antes de publicar, conferir paridade em produção e observar o cron. `monitoramento_pncp` fica preservada até essa conferência e sai em migração própria. Próximo: 2.052, com 2.006. |
| H17 · 12/12/2026 | 1.056 paridade · 2.052 parcial · SQL Editor (equipe) e PGlite | Equipe aplicou a 0033 e rodou a paridade em produção: JSON único 1.145 abertas, monitor novo 1.151, `so_no_json` = 0, `so_no_novo` = 6. Nenhuma oportunidade do monitor antigo some. 2.052: migração 0034 e `.down` com `licitacao_favoritos` (origem sistema ou navegador) e `licitacao_preferencias` (filtros por contexto, até 16 KB), restritas ao próprio usuário com perfil de gestão. Novo `src/services/licitacaoPreferenciasService.ts`. O monitor carrega favoritos e filtros da conta; na primeira visita, os filtros do navegador vão para a conta e os favoritos antigos aguardam a pessoa escolher entre importar e descartar (confirmação de titularidade); filtros são gravados 0,7 s após a digitação; favoritar atualiza na hora e desfaz se o banco recusar. `teste-0034.mjs` reproduz o SQL do PostgREST: sem duplicação, filtros no mesmo registro, gestor isolado do admin, gravação em nome de outro e transferência de preferências negadas, sem perfil e anônimo negados, validações de tamanho e formato, exclusão em cascata com o usuário, reversão e reaplicação. Teste 0033 repetido; TypeScript e ESLint sem erros. | Os 6 a mais provavelmente saíram do JSON único por terem sido suspensos ou revogados (o coletor antigo os descartava) e ainda têm prazo futuro na última versão; a primeira coleta pelo executor deve trazê-los com a situação oficial. Fortalecido um caso do teste que passava sem exercitar a regra. A tela não foi aberta no navegador: exige login de admin na base de produção. Os métodos do supabase-js foram conferidos pelo SQL equivalente, não executados. Próximo: 2.006. |
| H18 · 12/12/2026 | 0034 aplicada · 1.055/1.056/2.052 publicados · 2.006 parcial · REST público e PGlite | Equipe aplicou a 0034 e publicou (commit 1eeadcc em `origin/obra-aberta/fase-1`). Conferência pela API pública com a chave anônima: `licitacao_favoritos` responde 42501 (existe, acesso negado ao anônimo) e `licitacao_preferencias` responde 42703 a uma coluna inexistente (a tabela existe); antes da 0034 a resposta seria PGRST205. 2.006: `src/lib/licitacaoFiltros.ts` define o filtro comum (termos, fontes, localidade, modalidade, mês, municípios, órgãos/CNPJ, faixa de valor, prazo aberto, situação, UF, esfera, favoritos, datas de publicação e prazo), com leitura e validação da URL, geração de links e rótulos. Migração 0035 e `.down`: `licitacao_validar_filtro` recusa chave desconhecida, tipo errado, lista vazia e data inválida; `licitacao_oportunidades_filtradas` lê o filtro uma vez e aplica a regra numa única consulta; `licitacao_filtrar` serve o catálogo com as colunas de `licitacao_consulta`; `indicadores_licitacoes(p_filtro)` e `licitacao_monitor_pncp(p_filtro)` usam a mesma regra. Catálogo pesquisa pelo RPC e ganhou município, órgão/CNPJ, faixa de valor, prazo aberto e favoritos; o dashboard recebe os filtros da URL e cada barra abre o catálogo com o filtro mais o recorte; o monitor envia os filtros à rota, que os repassa ao banco (o navegador só reaplica prazo vencido e “apenas favoritos”, para resposta imediata), e passa os mesmos filtros ao dashboard e ao catálogo. `teste-0035.mjs` com os coletores reais: sem filtro, catálogo (800), indicadores e monitor (200) idênticos aos de antes; 7 combinações do catálogo iguais às consultas antigas; busca contém todos os resultados antigos e ignora acentos; total e cada barra dos indicadores batem com a listagem e com o catálogo aberto pelo clique; 10 combinações do monitor iguais ao filtro antigo do navegador, executado sobre a mesma lista; datas pelo dia de Brasília; valor, situação, prazo aberto, UF+esfera e favoritos por pessoa conferidos; 13 filtros malformados recusados; sem perfil vê vazio e anônimo é negado nas três funções; reversão devolve as funções anteriores. TypeScript e ESLint sem erros. | A primeira versão usava uma função SQL por linha e levava cerca de 7 s com 20 mil oportunidades no PGlite. A troca por uma consulta única com valores prontos baixou para 0,35–0,6 s (referência sem filtro: monitor 1,2 s, primeira página da visão 56 ms, indicadores 0,26 s). O catálogo filtrado materializa o resultado antes de paginar: custo aceito para 6 mil registros, a rever se passar de 50 mil. A busca do catálogo passou a ignorar acentos e a aceitar vários termos; o filtro de fontes exige todas as fontes indicadas, como antes. As telas não foram abertas no navegador: exigem login de admin na base de produção. Próximo: aplicar 0035 e publicar; em seguida 1.026. |
| H19 · 12/12/2026 | 0035 aplicada · 2.006 publicado · 1.026 parcial · REST público e PGlite | Equipe aplicou a 0035 e publicou (commit ab0d53e). Pela API pública com a chave anônima, `licitacao_filtrar`, `indicadores_licitacoes`, `licitacao_monitor_pncp` e `licitacao_oportunidades_filtradas` respondem 42501 à chamada com `p_filtro`: existem com a assinatura nova e negam o anônimo. 1.026: migração 0036 e `.down` acrescentam a `licitacao_coletas` inseridos, alterados, repetidos, rejeitados e rejeições por motivo. `confirmar_pagina_licitacoes` calcula as contagens na mesma instrução que grava as versões e confere que novos + alterados = versões gravadas; ganhou `p_rejeicoes` com padrão, então o código já publicado segue funcionando após a migração. Execuções anteriores, e uma pendente que já tinha páginas, ficam nulas (não medidas) em vez de mostrar número parcial. Coletores: PNCP conta descartes por identificador inválido, situação ausente e objeto ausente; TCE-RJ e Compras.gov.br deixam de derrubar a página inteira (e travar o cursor) por um registro sem identificação, que passa a ser rejeitado com motivo. Catálogo: tabela das 15 últimas execuções com páginas, lidos, novos, alterados, repetidos, rejeitados e motivos. `teste-0036.mjs` com os coletores reais e registros injetados: antigas não medidas; retomada após a migração pelo código anterior conclui sem contagem parcial; PNCP com 1 novo, 2 alterados, 194 repetidos (inclui duplicado na página) e 3 rejeitados por 3 motivos; Compras.gov.br 1 alterado e 2 rejeitados; TCE-RJ rejeita 1 e grava o resto; em todas, lidos = novos + alterados + repetidos e novos + alterados = versões gravadas; contagem acumulada através de falha e retomada; rejeições malformadas recusadas sem avançar a execução; usuário autenticado não confirma página; reversão e reaplicação. Testes 0031–0035 repetidos (os anteriores usam `clienteAnterior0036`, que chama como o código da época): todos passam. TypeScript e ESLint sem erros. | Na retomada, eu esperava que os rejeitados da véspera voltassem como alterados; estavam certos como repetidos, porque nunca foram gravados. Corrigida a expectativa do teste, não o código. Os testes antigos quebraram com o coletor novo (função de 5 argumentos inexistente antes da 0036); resolvido com o cliente da época. A tela não foi aberta no navegador. Próximo: aplicar 0036 e publicar; em seguida 1.027. |
| H20 · 12/12/2026 | 0036 aplicada · 1.026 publicado · 1.027 parcial · SQL Editor (equipe), REST público e PGlite | A primeira execução da 0036 no SQL Editor falhou com `syntax error at or near "v_inseridos"` na linha 1: o banco recebeu só um trecho, a partir do meio da função. Pela API pública, nada ficou aplicado (colunas novas 42703, função de 5 argumentos PGRST202, função antiga intacta). A equipe aplicou o arquivo inteiro e conferiu: 5 colunas novas, uma versão da função, assinatura com `p_rejeicoes jsonb`. Pela API, as chamadas com 4 e 5 argumentos resolvem (42501 ao anônimo). Commit 5e5bf5a com o 1.026 publicado. 1.027: `src/lib/licitacaoValidacao.ts` concentra as regras. Rejeita o registro (conta em `rejeicoes`): identificador fora do formato, CNPJ do controle PNCP com dígito errado, objeto vazio ou em branco, órgão ausente no PNCP (antes era erro de execução), `idCompra` não numérico, ano do TCE-RJ fora de 1990–2100. Descarta só o campo e mantém o registro (conta em `ajustes`): data impossível, fora de formato ou fora de 1990–2100; valor negativo, não numérico ou acima de R$ 1 trilhão; CNPJ do Compras.gov.br com dígito errado. Página com 10 ou mais registros e maioria rejeitada é recusada antes de gravar: a execução para com o erro e o cursor preservados. Migração 0037 e `.down`: coluna `ajustes` (nula nas execuções anteriores), `p_ajustes` com padrão e funções comuns para validar e somar contagens por motivo. Catálogo mostra a coluna "Campos descartados" com os motivos. `teste-0037.mjs`: 7 datas válidas e 9 inválidas, faixa de valor, dígitos do CNPJ e limite da página recusada; os 800 registros reais em cache aceitos sem ajuste e com versões idênticas às gravadas pelo código publicado antes (commit 5e5bf5a, extraído do git); registros inválidos injetados nas três fontes com rejeições e ajustes por motivo exatos, campo nulo e resto intacto na versão, `encerramento_em` nulo na oportunidade, lidos + rejeitados = recebidos; página 2 do PNCP toda sem identificador recusada com cursor na página 2 e retomada quando a fonte normaliza; execução pendente atravessa a migração sem ajuste parcial; código publicado sem `p_ajustes` funciona após a 0037; reversão e reaplicação. Testes 0031–0036 repetidos: todos passam (o 0036 usa `clienteAnterior0037`, e o identificador novo injetado passou a ter CNPJ válido). TypeScript e ESLint sem erros. | Para não gerar versões falsas de "alterado", dado válido sai do normalizador exatamente como antes (o Compras.gov.br mantém valor 0, datas mantêm o texto original). O teste do 1.026 precisou de dois ajustes por causa das regras novas: o motivo do Compras.gov.br agora é "identificador inválido" e o CNPJ inventado no teste foi trocado por um válido. Na página recusada, eu esperava nenhuma versão nova, mas a página 1, aceita antes da recusa, grava legitimamente; o teste passou a conferir que só ela gravou. A primeira versão do teste comparava o código atual consigo mesmo; corrigido para usar o código publicado. Datas incoerentes entre si (prazo antes da abertura) não são tratadas: ficam para o 1.039. Próximo: aplicar 0037 e publicar; em seguida 1.034. |
| H21 · 12/12/2026 | 0037 aplicada · 1.027 publicado · 1.034 parcial · SQL Editor (equipe), REST público e PGlite | Equipe aplicou a 0037 (coluna `ajustes`, uma versão da função, assinatura com `p_ajustes jsonb`) e publicou (commit 31f7f10). Pela API, a chamada com 6 argumentos resolve (42501 ao anônimo) e a coluna `ajustes` existe. 1.034: migração 0038 e `.down` com a visão `licitacao_coletas_situacao`, uma linha por fonte na ordem PNCP, Compras.gov.br, TCE-RJ: estado, última conclusão e referência, duração e defasagem em segundos, contagens da última execução e dados da pendente. Estados: com erro (pendente com erro registrado), parada (pendente sem avanço há 30 min), sem coleta, atrasada (sem conclusão há mais de 26 h; os crons são diários), em andamento e em dia, nessa precedência. Novo `src/components/licitacoes/SituacaoColetas.tsx`, sem estado, usado no servidor e no cliente: o quadro completo no catálogo ("Situação das coletas") e um aviso no dashboard (todas as fontes) e no monitor (PNCP), que só aparece quando alguma fonte não está em dia; a rota do monitor devolve também `coletas`. Sem a visão, as telas continuam funcionando. `teste-0038.mjs`: sem execuções, três fontes sem coleta; após coletas reais, as três em dia com duração, defasagem e contagens; duração de 30 min e defasagem de 4 h 30 min pelos instantes gravados; atrasada após 26 h; em andamento; erro com mensagem; parada após 30 min; erro prevalece sobre atraso; primeira execução sem conclusão anterior em andamento; sem perfil não vê execuções nem erros e anônimo é negado; formatação de duração; os dois componentes renderizados em HTML com as linhas reais da visão (estado, resumo, detalhes; o aviso some quando tudo está em dia); reversão e reaplicação. Testes 0031–0037 repetidos: todos passam. TypeScript e ESLint sem erros. | A primeira versão do teste criava um banco sem as migrações 0036 e 0037, das quais a visão depende; corrigido. Como os crons rodam uma vez por dia, uma execução que não termina nos 255 s fica pendente até o dia seguinte: o estado "parada" e a defasagem vão mostrar isso, e o 1.033 permite retomar na hora. As telas não foram abertas no navegador (exigem login de admin); os componentes foram renderizados no teste. Próximo: aplicar 0038 e publicar; em seguida 1.033. |
| H22 · 12/12/2026 | 0038 aplicada · 1.034 publicado · 1.033 parcial · SQL Editor (equipe) e PGlite | Equipe aplicou a 0038 e publicou (commit 040f745). Primeira leitura de `licitacao_coletas_situacao` em produção: PNCP sem coleta, como esperado, porque o executor do PNCP ainda não rodou (o cron é às 10h UTC); Compras.gov.br e TCE-RJ em dia, concluídos às 11h48 UTC em 50 s e 19 s, defasagem de cerca de 10 h. 1.033: migração 0039 e `.down` com `licitacao_sincronizacoes` (quem pediu, quando, fonte, resultado, erro e execução ligada), um pedido ativo por fonte garantido por índice, leitura só para admin e gestor, escrita só pela chave de serviço. `licitacao_abrir_sincronizacao` marca como interrompido o pedido sem resposta há mais de 6 min e recusa (55P03) se houver pedido ativo ou se a coleta da fonte avançou sem erro há menos de 2 min; `licitacao_fechar_sincronizacao` registra o resultado. Novo `src/lib/sincronizacaoManual.ts`, que usa o mesmo executor com cursor (retoma a pendente), e rota `POST /api/coletas/sincronizar` (sessão, papel admin ou gestor, corpo JSON obrigatório, fonte validada). Novo `BotaoSincronizar` em cada cartão do quadro do catálogo, com tempo decorrido e páginas e registros confirmados lidos a cada 3 s, e recarga do quadro ao terminar. `teste-0039.mjs` carrega a rota real com os clientes Supabase trocados por versões sobre o PGlite: sem sessão 401; sem perfil e funcionário 403; formulário e corpo sem tipo 415; fonte inválida e JSON quebrado 400; PNCP sincronizado pelo gestor (200 registros), registrado e ligado à execução, situação em dia; segundo pedido no dia responde "já concluída hoje" sem nova execução; pedido ativo na fonte 409; pedido esquecido há 7 min vira interrompido e libera; coleta do cron avançando 409; pendente com erro retomada na mesma execução; falha na página 2 responde 502 com a causa e a nova tentativa continua da página 2; permissões no banco; reversão e reaplicação. Testes 0031–0038 repetidos: todos passam. TypeScript e ESLint sem erros. | O quadro chegou a importar o botão de cliente, o que amarrava o componente puro ao cliente Supabase do navegador; trocado por uma propriedade de ação passada pelo catálogo. No teste, uma falha HTTP 503 injetada não interrompeu a coleta porque o coletor do PNCP refaz 429/502/503/504: comportamento correto; a falha simulada passou a ser HTTP 500. Limite: o executor só abre uma execução por fonte e dia, então a sincronização manual retoma ou faz a coleta do dia, mas não repete uma coleta já concluída; atualizar o PNCP várias vezes ao dia fica como candidato a item novo. A tela não foi aberta no navegador. Próximo: aplicar 0039, publicar e sincronizar o PNCP pela tela; em seguida 1.038. |
| H23 · 12/12/2026 | 0039 aplicada · 1.033 publicado · 1.038 parcial · SQL Editor (equipe), REST público, API do PNCP e PGlite | Equipe aplicou a 0039 (conferência `2, 0`) e publicou (commit 4cbba0a, com os arquivos do 1.033); pela API pública, `licitacao_sincronizacoes` responde 42501 ao anônimo. 1.038, levantamento na API real: `/contratacoes/atualizacao` aceita período por data de atualização, exige `codigoModalidadeContratacao` (sem ela, HTTP 403), aceita no máximo 50 por página (100 dá HTTP 400) e responde 204 quando não há nada. Os registros têm os mesmos campos de `/contratacoes/proposta`. Volume do RJ em 11/12: 14 concorrências eletrônicas, 242 pregões eletrônicos, 1 pregão presencial, 180 dispensas, 74 inexigibilidades, 8 credenciamentos, demais modalidades vazias; pregão em 7 dias: 1.216, em 60 dias: 6.213. Numa página real de pregões, 29 de 50 com prazo aberto e só 3 já no cache de propostas; situações vistas: divulgada, revogada e suspensa. Decisão: estender a execução diária do PNCP com uma segunda fase no mesmo cursor, depois das propostas abertas, que percorre as alterações de 12 modalidades (fica de fora a inexigibilidade, que não recebe propostas). Para não encher o catálogo com milhares de certames encerrados que nunca acompanhamos, só grava o que o catálogo já tem ou que ainda está com prazo aberto; os demais são contados por motivo em `ignorados` e não entram na regra de página recusada. Janela: um dia antes da última execução concluída (sobreposição), entre 30 dias e 1 dia antes da data, 3 dias sem histórico; fica no cursor, então uma retomada no dia seguinte usa a mesma janela. Modalidade vazia passa para a seguinte sem gravar página. Migração 0040 e `.down`: coluna `ignorados` (nula nas execuções anteriores) e `p_ignorados` com padrão. Catálogo: coluna "Fora do escopo" no histórico. Compras.gov.br não ganhou fase própria: consulta contratações publicadas no PNCP, e o catálogo concilia pela chave do controle PNCP (H14), então a alteração chega pela fase do PNCP; o TCE-RJ relê o ano inteiro a cada execução. `teste-0040.mjs` com a página real da consulta de alterações: limites da janela (sem histórico, sobreposição, piso de 30 dias, teto, virada de ano); primeira execução com 4 páginas de propostas e 13 consultas de alterações desde 09/12, 26 abertos novos gravados e 81 encerrados ignorados por motivo; segunda execução com janela desde 11/12 em que a revogação de um certame já encerrado e a suspensão de outro chegam ao catálogo com versão nova, um inválido é rejeitado e um repetido não grava; 30 ignorados e 12 inválidos aceita, 5 e 12 recusada; falha na página 2 da dispensa com cursor parado e retomada no dia seguinte da mesma página e com a janela original; execução pendente de antes do 1.038 conclui com a janela padrão; validação e soma de `p_ignorados`; código anterior funciona após a 0040; código novo sem a 0040 falha sem gravar; reversão e reaplicação. Testes 0031–0039 repetidos: todos passam (ajustados para o cursor com `desde`, a página da fase de alterações e o cliente sem `p_ignorados`). TypeScript e ESLint sem erros. | A primeira versão contava cada modalidade vazia como página (16 em vez de 4 no teste do 1.034); corrigido para pular as vazias. Também corrigido: os ignorados não entravam na conta da página recusada, o que recusaria uma página válida com poucos inválidos. Duas expectativas erradas no teste, não no código: a execução concluída guarda o cursor da última página, como desde a 0033, e a janela parte da última conclusão real (15/12, não 16/12). A bateria ficou mais lenta (cada coleta do PNCP espera 2,1 s entre as 12 consultas de alterações, como exige o limite de taxa). Estimativa em produção: 50 a 90 s a mais por dia, total abaixo dos 255 s; uma janela longa depois de dias sem cron continua na chamada seguinte. Limite conhecido: o TCE-RJ não relê o ano anterior, então uma alteração de dezembro feita em janeiro não chega. Próximo: aplicar 0040, publicar e conferir a primeira execução; em seguida 1.039. |
| H24 · 13/12/2026 | 0040 aplicada · 1.038 publicado · 1.039 parcial · SQL Editor (equipe), API do PNCP e PGlite | Equipe aplicou a 0040 (coluna `ignorados`, uma versão da função, assinatura terminando em `p_ignorados jsonb DEFAULT '{}'::jsonb`) e publicou (commit 67be979). 1.039, levantamento na API real: `/api/pncp/v1/orgaos/{cnpj}/compras/{ano}/{sequencial}/historico` lista cada manutenção com data, tipo (inclusão, retificação, exclusão), categoria (contratação, item, resultado, documento), documento e justificativa. Em 13 certames do RJ, as retificações da contratação trazem a justificativa do ato ("Fica a suspenso o pregão…", "Em razão da ocorrência de fatos supervenientes…", "Correção do horário final do prazo de envio de propostas", "Atualização das Margens de Preferência") com o horário igual ao `dataAtualizacao` do registro; a troca de edital aparece como exclusão do documento antigo e inclusão do novo no mesmo minuto. `/arquivos` lista os documentos com URL. Decisão: o evento nasce no banco, comparando cada versão nova com a anterior da mesma fonte (situação oficial, prazo, abertura, valor e objeto, ignorando diferenças de formato), e o ato vem depois do histórico do PNCP, na janela entre a atualização anterior e a nova. Assim vale para as três fontes, inclusive o histórico já gravado, e a consulta extra só acontece para os poucos certames que mudaram. Migração 0041 e `.down`: tabela `licitacao_eventos` (tipo, mudanças campo a campo, ocorrência, janela, ato, tentativas e erro), leitura para admin e gestor; `licitacao_comparar_versoes`; gatilho de instrução em `licitacao_versoes_fonte`; carga inicial de todo o histórico; `licitacao_eventos_recentes(p_filtro, p_dias, p_limite)` com o filtro comum, um evento por certame, tipo e dia (o mesmo ato pelo PNCP e pelo Compras.gov.br não duplica; prevalece o do PNCP) e favoritos primeiro; `licitacao_eventos_sem_ato` e `licitacao_registrar_ato` só para a chave de serviço. Novo `src/lib/licitacaoAtos.ts`: ao fim da coleta do PNCP, até 40 eventos dos últimos 14 dias sem ato consultam o histórico (2,1 s entre chamadas, um por certame, falha registrada no evento até 3 tentativas, sem desfazer a coleta); sem a 0041, não faz nada. `buscarPncp` extraído de `pncp.ts` para as novas tentativas em 429/502/503/504. Novo `EventosLicitacao.tsx`: painel "Alterações nos últimos 30 dias" no dashboard (contagem por tipo, favoritos primeiro, mudanças legíveis, justificativa, documentos com link, "sem ato" quando o histórico não traz) e selo "Suspensa em 07/12/2026" com resumo nas linhas do monitor. `teste-0041.mjs` com três certames reais e seus históricos reais (suspenso, revogado e com prazo prorrogado e edital trocado, todos em 07/12): 18 casos de comparação (cinco tipos, prazo vencido que volta a correr, formato, valor zero, versão sem situação); escolha do ato com justificativa, sistema, documentos e janelas; carga inicial gera os 3 eventos de um histórico gravado antes da 0041 e a coleta seguinte anexa os 3 atos sem repetir consultas; com a 0041 desde o início, o gatilho gera os mesmos eventos e atos na própria coleta; HTTP 500 no histórico de um certame fica registrado só nele e é resolvido na coleta seguinte; suspensão encerrada vira reabertura e ato ausente fica `{}`; leitura com favoritos primeiro, deduplicação PNCP e Compras.gov.br, filtro comum, período, sem perfil e anônimo; componentes renderizados em HTML; reversão sem tocar nas versões e reaplicação regerando os eventos. Testes 0031–0040 repetidos. TypeScript e ESLint sem erros. | O cliente falso dos testes devolvia só a primeira linha de funções que retornam tabela; passou a devolver a lista, como o PostgREST. No teste, a versão sintética do Compras.gov.br sem órgão e link virou a mais recente do certame e esvaziou esses campos na leitura: artefato do teste, corrigido montando a versão a partir da gravada pelo PNCP. Riscos que a conferência em produção precisa olhar: a carga inicial compara versões gravadas por normalizadores antigos, então uma mudança de formato que escape das regras apareceria como retificação falsa (as consultas por campo e a amostra no item 3f mostram isso); e certames do TCE-RJ geram eventos sem ato, porque o TCE-RJ não publica histórico. A tela não foi aberta no navegador. Próximo: aplicar 0041, publicar e conferir; depois, aceite do M1 e início do M2. |
| H25 · 13/12/2026 | 0041 aplicada · 1.039 publicado · correção do ato · SQL Editor (equipe), API do PNCP e PGlite | Equipe aplicou a 0041 e publicou (commit cf34158). Carga inicial em produção: 2 eventos, ambos retificações do PNCP com prazo e abertura alterados (29115474000160-1-000801/2026: prazo de 14/12 para 30/12; 37115383000153-1-000001/2027: prazo de 18/12 para 30/12), nenhuma retificação falsa por formato e nenhuma mudança de situação (a situação oficial só é gravada desde o 1.055). Os dois têm `ocorrido_em` igual ao instante da coleta de 12/12 10:18 UTC: as versões novas vieram do coletor anterior ao 1.055, sem data da fonte. Com isso, a busca do ato usaria a janela padrão de 2 dias antes do momento da consulta, que pode pegar ato de outra data. Correção em `licitacaoAtos.ts`, sem migração: sem a data da fonte, a janela termina no `ocorrido_em` do evento (lido do banco, com fuso) e olha 15 dias para trás; os documentos entram só se publicados até 1 dia antes do ato escolhido, para a janela larga não trazer os documentos originais do certame. Conferido com o histórico real dos 2 certames na API: "Necessidade de maior prazo para poder responder aos pedidos de esclarecimento ao edital." (11/12 16:08, Compras.gov.br, edital remarcado com link) e "Alteração da data em função de erro na data de publicação no DOU." (11/12 14:32, edital novo com link). `teste-0041.mjs` ganhou a leitura de instantes com fuso, a janela de 15 dias com histórico real e um evento de versões sem data da fonte com histórico relativo à data do teste (ato de 3 dias antes escolhido; o de 20 dias e o posterior à observação ficam de fora; só a troca de edital entra). Testes 0031–0041 repetidos. TypeScript e ESLint sem erros. | O defeito só afeta eventos cujas versões vieram do coletor antigo, todos da carga inicial; eventos novos têm a data da fonte. Se a coleta de hoje já consultou os 2 eventos com a janela antiga e gravou ato vazio, eles não voltam à fila sozinhos: o item 3f traz a liberação. Próximo: publicar a correção, conferir os atos e fazer o aceite do M1. |
| H26 · 13/12/2026 | Aceite do M1 · preparação · PGlite | Equipe publicou a correção da janela do ato (H25). Neste meio-tempo, a hospedagem passou para a Cloudflare em outra frente (commits 20d8a8a e a9111b2): `worker.ts` chama as mesmas rotas de coleta com o mesmo `CRON_SECRET` nos mesmos horários, e o coletor só usa `fetch`, temporizadores e `AbortSignal`, disponíveis com `nodejs_compat`; nada do 1.038 e do 1.039 depende da Vercel. Para o aceite do M1, novo `scripts/testes-licitacoes/aceite-m1.sql`, só leitura, com 18 verificações numa consulta (item, verificação, valor, esperado, ok): execução do PNCP concluída nas últimas 26 h e abaixo de 255 s (1.056); tentativas registradas (1.025); oportunidades abertas sem situação oficial e distribuição por situação (1.055); soma das contagens e fontes medidas (1.026); rejeitados por fonte e motivos (1.027); estado das fontes (1.034); fase de alterações e ignorados na última execução do PNCP (1.038); eventos por tipo, eventos sem ato consultado e atos encontrados (1.039); catálogo, indicadores e monitor pelo filtro comum (2.006); sincronizações manuais (1.033); usuários com favoritos e filtros na conta (2.052). Novo `teste-aceite-m1.mjs`: sem coleta, a consulta roda e reprova só o que depende dela; após duas coletas das três fontes com o código atual (dados reais em cache, uma suspensão real e seu histórico real), as 12 verificações com resultado passam (PNCP: 6 páginas, 230 lidos; 20 ignorados; 1 evento com ato); com uma soma de contagens adulterada, reprova exatamente a linha do 1.026. Roteiro de telas do aceite no ponto de retomada. | Primeira versão do teste esperava 13 verificações com resultado; são 12 (6 são informativas). Achado no teste: a fase de alterações traz para o catálogo certames abertos já suspensos, revogados ou anulados (14, 12 e 3 na amostra), o que é o comportamento pretendido do 1.055, mas o monitor e o catálogo listam esses certames junto com os divulgados; separar ou esconder por padrão fica como candidato no M3 (o filtro de situação do 2.006 já permite). Próximo: a equipe roda o aceite; com ele aprovado, 1.044. |
| H27 · 13/12/2026 | Aceite do M1 · primeira rodada · SQL Editor (equipe) | `aceite-m1.sql` em produção: passam soma das contagens (1.026), rejeitados de Compras.gov.br 0/715 e TCE-RJ 0/5.134 (1.027), atos pendentes (1.039) e catálogo = indicadores = 6.516 (2.006). Reprovam tudo o que depende do PNCP: nenhuma execução do PNCP em `licitacao_coletas` (1.056, 1.025, 1.038 sem valor; 1.034 "sem_coleta"), 1.150 oportunidades abertas do PNCP sem situação oficial (1.055; as mesmas 1.150 do monitor, todas gravadas pelo coletor anterior ao 1.056) e nenhuma sincronização manual (1.033). Os 2 eventos (1.039) vêm das versões gravadas pelo coletor antigo em 12/12 às 10:18 UTC; depois disso, nenhuma coleta do PNCP chegou ao banco. Diagnóstico: o executor novo do PNCP nunca rodou em produção. Ou o agendamento das 10h UTC não disparou desde a publicação do 1.056, ou a rota falhou antes de abrir a execução (sem linha em `licitacao_coletas`, a falha não fica registrada no banco). A migração da hospedagem para a Cloudflare, em andamento em outra frente, é uma causa provável para o agendamento. | Bloqueado até a primeira coleta do PNCP pelo código novo. Ação: "Sincronizar agora" no cartão do PNCP (mostra a causa na tela se falhar) e a consulta de diagnóstico das execuções por fonte e data. A conferência cumpriu seu papel: achou a lacuna antes do M2. |
| H28 · 13/12/2026 | Aceite do M1 · PNCP pela tela · garantia no agendamento · SQL Editor e tela (equipe), PGlite | "Sincronizar agora" no PNCP concluiu: 48 páginas, 1.472 lidos, 55 novos e 1.151 alterados (as versões antigas ganhando situação oficial e os campos do 1.055), 19:26–19:29 UTC, 2 min 32 s; cartão "Em dia". Execuções por fonte: Compras.gov.br e TCE-RJ rodaram pelo agendamento das 11h UTC em 12/12 e 13/12 (11:47); o PNCP não tem nenhuma execução pelo agendamento das 10h depois da publicação do 1.056 (12/12 20:47 UTC). A rota `/api/monitoramento-pncp` tem a mesma checagem de segredo da rota das 11h e a mesma função funcionou pela tela, então o defeito está no disparo das 10h. O domínio ainda aponta para o Wix e, pela decisão de levar tudo para a Cloudflare, o lado da Vercel não foi investigado. Correção: `/api/coletas-complementares` coleta também o PNCP. O executor garante que isso não duplica trabalho: com o PNCP concluído no dia, "já iniciada" sem consultar a fonte; parado com erro, retoma do cursor; duas chamadas sobre a mesma execução, uma conclui e a outra cede. `worker.ts` chama as mesmas rotas, então a garantia vale também na Cloudflare. Novo `teste-rotas-agendadas.mjs` com as rotas reais: segredo ausente ou errado 401; sem o agendamento das 10h, o das 11h coleta as três fontes e, repetido, não consulta nada; com o PNCP concluído às 10h, o das 11h só coleta as outras; PNCP parado na página 3 às 10h retomado às 11h; as duas rotas juntas sobre a mesma execução pendente: uma conclui, a outra responde "outra execução avançou", 200 lidos e 200 versões. Bateria 0031–0041, aceite e rotas repetida. TypeScript e ESLint sem erros. | A causa exata do agendamento das 10h fica sem confirmação; a garantia cobre o caso de qualquer forma. Duração: as três fontes em paralelo na chamada das 11h; o PNCP, a mais lenta, levou 152 s pela tela, abaixo dos 255 s do limite interno. Próximo: publicar e repetir o `aceite-m1.sql` (o PNCP já tem execução de hoje). |

**Modelo para a próxima entrada:** data e ID · estado · alteração/ambiente · teste e resultado · erro e tratamento (ou nenhum observado) · limitação/bloqueio · próximo ID e justificativa.
