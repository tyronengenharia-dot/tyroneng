# Central de Inteligência em Licitações da Tyron

## Diagnóstico de 11/12/2026

O projeto usa Next.js, TypeScript, Tailwind e Supabase. O módulo de Licitações permite cadastro, disputa, status e checklist. O monitor já pagina a API do PNCP, repete consultas após falhas transitórias e grava o resultado pelo cron da Vercel. Favoritos e filtros pertencem ao navegador. O módulo de acervo já representa documentos, profissionais e validades. Agenda, propostas, orçamento, referências, contratos e obras já possuem rotas próprias.

O monitor consulta propostas abertas por UF da unidade do órgão e horizonte de 90 dias. Isso deixa fora parte do histórico e obras executadas no RJ por órgãos com unidade em outro estado. O município da unidade não comprova o local de execução. A data de abertura de propostas também não comprova a data da sessão pública. Usar atributos distintos, com fonte e grau de precisão.

A migração 0019 preserva a primeira observação e as alterações dos campos normalizados recebidos do PNCP. A comparação é feita no banco durante a mesma transação que atualiza a coleta. A chave reúne fonte, identificador e instante. A versão inicial vem da última coleta disponível. A base não permite reconstruir como era o edital antes desse instante. Uma alteração no conteúdo deve aparecer como alteração observada até que a publicação oficial confirme uma retificação.

## Matriz de implementação e critérios de aceite

| Fase | Requisitos e situação | Entrega verificável |
| --- | --- | --- |
| 1. Coleta e persistência | PNCP operacional. Histórico de versões iniciado. Compras.gov.br e TCE-RJ responderam a consultas públicas. Conectores periódicos adicionais, retrospectiva, filas e observabilidade pendentes. | Registrar por execução fonte, intervalo, páginas, lidos, inseridos, atualizados, rejeitados, erros e última sincronização completa. Retomar de um cursor confirmado. Repetir uma carga sem duplicar. Oferecer sincronização manual autenticada com trava de concorrência. |
| 1. Cobertura e deduplicação | A consulta atual usa a UF da unidade. Ainda falta cadastro dos 92 municípios, código IBGE, região e evidência do local de execução. | Publicar cobertura por fonte e município. Incluir caso real de órgão sediado fora do estado. Agrupar pelo controle PNCP quando confirmado. Preservar identificadores e documentos de todas as fontes. Encaminhar correspondências incertas para revisão. |
| 2. Dashboard e oportunidades | Há cards de oportunidades, filtros de objeto, município, órgão e mínimo, favoritos locais e link ao edital. | Criar pesquisa paginada e ordenada no servidor, pesquisas salvas, favoritos por usuário, filtros avançados e operações em lote. Validar que cada indicador e clique em gráfico retorna o mesmo conjunto da listagem. Apresentar dados sem valor estimado separadamente. |
| 2. Mapa, calendário e CRM | Há agenda, cadastro interno e checklist. Falta associar oportunidades públicas à participação da Tyron. | Implementar tabela, cards, lista, mapa, calendário e Kanban sobre a mesma consulta. Registrar movimentos, responsáveis e prazos. Permitir comparar local confirmado com centro municipal. O cálculo de raio depende da sede cadastrada. |
| 2. Página individual, alertas e relatórios | O detalhe atual atende ao cadastro interno. | Link permanente por oportunidade, documentos oficiais, histórico e decisões. Notificações somente no painel com preferências, leitura e arquivamento. Exportações PDF, Excel e CSV devem respeitar filtros e permissões. |
| 3. IA, documentação, acervo e aderência | Acervo, profissionais e controle de validade oferecem base para integração. Faltam requisitos estruturados, quantitativos e interpretação documental. | Vincular versão do arquivo, página ou item a cada requisito. Suportar revisão e documentos digitalizados. Comparar unidades e separar capacidade operacional de acervo profissional. Exibir critérios verificados, pendentes, pesos e cobertura da nota. |
| 4. Inteligência antecipada e comercial | Faltam PCA, resultados, concorrentes e contratos públicos vinculados aos certames. | Conectar PCA a edital com evidência. Manter vigências e aditivos. Calcular desconto por item ou lote comparável. Exibir taxa de sucesso apenas com denominador conhecido. Relacionar órgãos, empresas e séries históricas. |
| 4. Viabilidade e obra | Existem módulos de orçamento, referências, propostas e obras. Falta a transição da licitação pública para obra. | Simular custo, tributos, BDI, margem e capital de giro. Converter adjudicação ou contrato aprovado em obra uma única vez, preservando edital, orçamento, cronograma e documentos de origem. |
| 5. Expansão e comercialização | Capital, portais próprios, diários e plataformas privadas exigem avaliação individual. | Priorizar novas fontes pelas lacunas de cobertura. Registrar condições de acesso, atualização e testes. Antes de admitir outra construtora, isolar por empresa anotações, acervo, documentos, simulações, alertas e permissões. |

## Validação inicial de fontes

- PNCP já tem coleta diária em produção. O histórico introduzido guarda os campos usados pelo monitor. A coleta de documentos e eventos oficiais é uma entrega adicional.
- Compras.gov.br retornou 455 registros em 46 páginas na consulta de dispensas (código 6 do Compras.gov.br) entre 1 e 10 de dezembro de 2026 com UF RJ. A API exige modalidade e intervalo de publicação. Essa amostra pode incluir compras também publicadas no PNCP. [Documentação oficial](https://dadosabertos.compras.gov.br/swagger-ui/index.html)
- TCE-RJ retornou registros com ente, unidade, processo, número do edital, publicação, homologação, objeto e valor. Uma resposta de amostra trouxe registros históricos mesmo com parâmetro de limite. Validar a paginação e particionamento efetivamente aceitos antes de agendar cargas. A cobertura municipal do Tribunal exclui a capital. [API oficial](https://dados.tcerj.tc.br/api/v1/docs) · [Jurisdição](https://www.tcerj.tc.br/portalnovo/pagina/portal_de_dados_do_tce_rj)
- TCM-RJ, SIGA-RJ, diários, portais municipais e privados ainda exigem validação de acesso, granularidade e cobertura. A capital deve ter verificação própria também quando houver editais dela no PNCP.

## Ordem de liberação

Entregar primeiro ingestão com evidência por registro, histórico, identidade e recuperação de falhas. Em seguida, abrir dashboard e CRM usando as mesmas consultas e chaves. Introduzir análise documental após estabelecer versionamento dos anexos e permissões. Aprovar cada fase com uma amostra de licitações reais, inclusive fontes sobrepostas, orçamento sigiloso, alteração de prazo e dados ausentes.
## Entrega dos coletores complementares em 11/12/2026

O catálogo em /licitacao/monitoramento/catalogo permite consultar registros históricos e atuais por objeto e fonte, paginar os resultados e acessar a fonte oficial. O registro de execuções mostra páginas, linhas lidas, conclusão e erro. A rotina complementar tem agendamento diário às 11h UTC. Cada página confirma versões e cursor na mesma transação. Uma execução interrompida retoma o cursor persistido na próxima chamada.

Compras.gov.br consulta uma janela móvel de sete dias de publicação, por UF da unidade e pelos códigos configurados no coletor. O TCE-RJ percorre o exercício corrente por deslocamento. Abrangência histórica de anos anteriores, cadastro configurável de modalidades e cobertura por local de execução continuam pendentes. O catálogo reúne PNCP e Compras.gov.br pelo controle oficial quando presente. O TCE-RJ conserva seu identificador próprio e o link para a página de dados de onde veio o registro.

Na primeira carga complementar, o Compras.gov.br entregou 603 linhas em 19 páginas e o TCE-RJ entregou 5.134 em 11 páginas. A consulta ao catálogo identificou 246 certames com mais de uma fonte. Os totais incluem diferentes modalidades, objetos e situações.