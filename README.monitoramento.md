# Monitoramento de licitações

Acesse **Licitações → Monitoramento** como administrador ou gestor. O painel lista oportunidades do PNCP com propostas abertas no RJ e encerramento nos próximos 90 dias, inclusive suspensas, revogadas e anuladas, com o rótulo da situação oficial. Os filtros de município, órgão/CNPJ, termos e valor mínimo e os favoritos ficam salvos na conta de cada pessoa (`licitacao_preferencias` e `licitacao_favoritos`). Favoritos antigos, que ficavam só no navegador, só passam para a conta se a pessoa confirmar. Cada item abre o edital oficial no PNCP e, quando informado, o sistema onde ocorre a disputa.

## Como os dados chegam

- `/api/monitoramento-pncp` (agendamento diário às 10h UTC) coleta o PNCP; `/api/coletas-complementares` (11h UTC) coleta Compras.gov.br, TCE-RJ e, como garantia, o PNCP: se o PNCP já concluiu no dia, responde "já iniciada" sem consultar a fonte; se parou com erro, retoma do cursor. As três fontes usam o mesmo executor com cursor (`src/lib/coletasComplementares.ts`): cada página e suas versões são confirmadas na mesma transação, e uma execução interrompida é retomada da última página confirmada na chamada seguinte.
- As execuções ficam em `licitacao_coletas` (páginas, registros lidos, erro e conclusão) com a contagem de novos, alterados, repetidos e rejeitados por motivo, calculada na mesma transação de cada página; a tabela aparece em **Fontes e coletas → Execuções recentes**. Cada registro passa pelas regras de `src/lib/licitacaoValidacao.ts`: sem identificação utilizável, é rejeitado e contado sem derrubar a página; com data, valor ou CNPJ inválido, o campo é descartado, o registro é mantido e o descarte é contado em `ajustes`. Uma página em que a maioria dos registros é rejeitada é recusada inteira, porque isso indica mudança de formato na fonte: a execução para com o erro e o cursor preservados. O histórico fica em `licitacao_versoes_fonte`, e o estado corrente de cada certame em `licitacao_oportunidades`.
- `licitacao_coletas_situacao` resume cada fonte: em dia, em andamento, atrasada (sem conclusão há mais de 26 h), com erro, parada (pendente sem avanço há 30 min) ou sem coleta, com última conclusão, duração e defasagem. Fontes e coletas mostra o quadro; Indicadores e Oportunidades avisam quando alguma fonte não está em dia.
- A execução diária do PNCP tem duas fases no mesmo cursor: propostas com prazo aberto e, depois, alterações por data de atualização (`/contratacoes/atualizacao`, 12 modalidades, desde um dia antes da última execução concluída, no mínimo 30 dias e, sem histórico, 3). Das alterações, só grava certames que o catálogo já tem ou que ainda estão abertos; os outros são contados em `licitacao_coletas.ignorados` e aparecem no histórico como "Fora do escopo". O Compras.gov.br é coberto por essa fase, porque o catálogo concilia pelo controle PNCP; o TCE-RJ relê o ano corrente inteiro a cada execução.
- Alterações de certames (1.039): cada versão nova é comparada com a anterior da mesma fonte; mudança de situação oficial, prazo, abertura, valor ou objeto vira um evento em `licitacao_eventos` (suspensão, revogação, anulação, reabertura ou retificação). Ao fim da coleta do PNCP, até 40 eventos recentes buscam o ato oficial em `/orgaos/{cnpj}/compras/{ano}/{sequencial}/historico` (justificativa e documentos trocados). O dashboard mostra "Alterações nos últimos 30 dias", com favoritos primeiro, e o monitor mostra um selo na linha do certame.
- Admin e gestor podem sincronizar uma fonte na hora em **Fontes e coletas → Sincronizar agora** (`POST /api/coletas/sincronizar`). Usa o mesmo executor: retoma a execução pendente ou faz a do dia; uma coleta do dia já concluída não é repetida. Cada pedido fica em `licitacao_sincronizacoes`. Só um pedido por fonte de cada vez, e nenhum enquanto o cron estiver avançando a mesma fonte.
- O painel lê `licitacao_monitor_pncp(p_filtro)`. A tabela `monitoramento_pncp` é legado e não é mais gravada.

## Categorias da triagem

Categorias da triagem (1.044, migração 0042): `/admin/licitacao/monitoramento/categorias`. Todas as telas da Central têm no topo a barra de módulos (`CentralNav`, em `src/app/admin/licitacao/layout.tsx`). `/admin/licitacao` é o Painel geral (contas em `src/lib/licitacaoPainel.ts`); Minhas licitações fica em `/admin/licitacao/minhas`; a situação das fontes, em `/admin/licitacao/monitoramento/fontes`; o antigo dashboard, em Indicadores (`/admin/licitacao/monitoramento/dashboard`). Dois níveis, edição pela gestão por `licitacao_salvar_categoria` e `licitacao_excluir_categoria`; cada mudança fica em `licitacao_criterios_alteracoes`, cujo número é a versão dos critérios.

## Filtros

Oportunidades e Indicadores usam o mesmo filtro (`src/lib/licitacaoFiltros.ts`), levado de uma tela a outra pela URL e aplicado no banco por `licitacao_oportunidades_filtradas`. Oportunidades (`/admin/licitacao/monitoramento`, 2.037) é a única tela de procura: lê a função direto, com contagem, ordem e página no banco, em cards ou tabela; vista, ordem, colunas e página ficam em `src/lib/licitacaoOportunidades.ts`, e a última consulta de cada pessoa fica na preferência `oportunidades`. O antigo catálogo (`/monitoramento/catalogo`) redireciona para ela com os mesmos filtros. Cada oportunidade tem página própria em `/monitoramento/oportunidade?chave=` (visão geral, prazos e histórico de alterações e versões) e o botão "Levar para Minhas licitações", que chama `licitacao_levar_oportunidade` (migração 0044) e cria o cadastro uma única vez, ligado por `licitacoes.oportunidade_chave`. Indicadores lê `indicadores_licitacoes(p_filtro)`. Termos, municípios e órgãos aceitam vários valores separados por vírgula; vale qualquer um deles, sem diferenciar acentos e maiúsculas. Fontes exigem todas as indicadas. Datas são contadas pelo dia de Brasília. Um filtro com campo desconhecido ou valor inválido é recusado pelo banco; na URL, valores inválidos são ignorados.

## Ativação

1. Aplique as migrações de `supabase/migrations` em ordem no Supabase do projeto. Cada uma tem um `.down.sql` de reversão quando aplicável.
2. Configure `SUPABASE_SERVICE_ROLE_KEY` e `CRON_SECRET` como variáveis privadas de produção na Vercel.
3. Publique o código. O `vercel.json` agenda as coletas.
4. Confira as execuções no painel **Cron Jobs** da Vercel e em `licitacao_coletas`.

## Testes

`scripts/testes-licitacoes/` contém testes em PGlite com amostra real das fontes. Veja o cabeçalho de cada arquivo.

[Manual de consultas do PNCP](https://www.gov.br/pncp/pt-br/pncp/manuais/ManualPNCPAPIConsultasVerso1.0.pdf)
