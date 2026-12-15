-- Reverte 0060_obra_push.sql (avisos no celular). Apaga as inscrições dos aparelhos.
begin;

drop function if exists public.painel_push_resultado(uuid[], uuid[], uuid[]);
drop function if exists public.painel_push_marcar(uuid[]);
drop function if exists public.painel_push_pendentes(uuid);
drop function if exists public.painel_push_teste(text);
drop function if exists public.painel_push_cancelar(text);
drop function if exists public.painel_push_ativo(text);
drop function if exists public.painel_push_inscrever(text, text, text, text);

drop index if exists public.obra_avisos_push_pendentes;
alter table public.obra_avisos drop column if exists push_enviado_em;

drop table if exists public.painel_push;

commit;
