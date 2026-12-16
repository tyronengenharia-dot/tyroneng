-- 0052 não tem volta: a versão anterior de licitacao_mover (SQLSTATE 40001) fazia o PostgREST repetir a
-- transação sem parar. Para desfazer o Kanban inteiro, use 0051_licitacao_etapas_kanban.down.sql.
select 1;
