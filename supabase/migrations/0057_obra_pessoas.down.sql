-- Reverte a 0057 (titular convida e remove pessoas). Os acessos continuam;
-- quem foi removido pelo titular segue desativado.
drop function if exists public.painel_convite_enviado(uuid);
drop function if exists public.painel_convite_preparar(uuid);
drop function if exists public.painel_remover_pessoa(uuid);
drop function if exists public.painel_convidar(uuid, text, text, text);
drop function if exists public.painel_pessoas(uuid);
drop function if exists public.painel_titular(uuid);
drop table if exists bastidores.painel_convites;
alter table public.obra_acessos drop column if exists removido_por;
alter table public.obra_acessos drop column if exists removido_em;
alter table public.obra_acessos drop column if exists convidado_por;
