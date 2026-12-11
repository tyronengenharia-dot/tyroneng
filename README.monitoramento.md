# Monitoramento de licitações

Acesse **Licitações → Monitoramento** como administrador ou gestor. O painel lista oportunidades do PNCP com propostas abertas no RJ e encerramento nos próximos 90 dias. Os filtros de município, órgão/CNPJ, termos e valor mínimo e os favoritos ficam no navegador. Cada item abre o edital oficial no PNCP.

## Ativação da coleta diária

1. Aplique `supabase/migrations/0018_monitoramento_pncp.sql` no Supabase do projeto.
2. Configure `SUPABASE_SERVICE_ROLE_KEY` e `CRON_SECRET` como variáveis privadas de produção na Vercel. Use um valor aleatório para o segredo do cron.
3. Publique o código na Vercel. O `vercel.json` agenda a coleta a partir das 07h no horário de Brasília. Até a primeira coleta persistida, o painel consulta o PNCP ao abrir.
4. Confira a execução no painel **Cron Jobs** da Vercel e confirme no site a data da coleta e a abertura de um edital. Uma coleta malsucedida preserva o último resultado.

[Manual de consultas do PNCP](https://www.gov.br/pncp/pt-br/pncp/manuais/ManualPNCPAPIConsultasVerso1.0.pdf)

