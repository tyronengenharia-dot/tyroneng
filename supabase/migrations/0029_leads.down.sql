-- Reverte 0029_leads.sql (apaga os pedidos de orçamento gravados).
begin;
drop function if exists public.registrar_lead(text, text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb, text);
drop table if exists public.leads;
commit;
