-- Reverte 0061_arquivos_privados.sql: os buckets voltam a públicos.
-- Os links gravados continuam no formato /api/arquivo/<bucket>/<caminho>: a rota
-- também funciona com bucket público, então nada quebra. (Voltar ao link público
-- antigo exigiria o endereço do projeto, que o banco não sabe.)
begin;
update storage.buckets set public = true where id in ('comprovantes', 'documentos', 'acervo', 'receipts', 'diario de obra');
commit;
