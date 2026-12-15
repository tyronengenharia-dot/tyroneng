-- Reverte a 0056 (entrega da obra no painel). Apaga os dados da entrega.
drop function if exists public.painel_entrega_receber(uuid, text);
drop function if exists public.painel_entrega(uuid);
drop table if exists public.obra_entrega_sistemas;
drop table if exists public.obra_vistoria_pendencias;
drop table if exists public.obra_entrega;
drop function if exists public.tg_obra_entrega_trava();
drop function if exists public.obra_entrega_manutencoes_ok(jsonb);
drop function if exists public.obra_entrega_garantias_ok(jsonb);
