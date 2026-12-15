-- Reverte a 0055 (avisos ao cliente por e-mail). Apaga a fila de avisos.
begin;

drop trigger if exists obra_aviso on public.diarios_obra;
drop trigger if exists obra_aviso on public.medicao_boletins;
drop trigger if exists obra_aviso on public.obra_decisoes;
drop function if exists public.tg_obra_aviso();
drop function if exists public.painel_avisos_pendentes(uuid, boolean);
drop function if exists public.painel_avisos_marcar(uuid[]);
drop function if exists public.painel_avisos_preferencia(uuid, boolean);
drop table if exists public.obra_avisos;
alter table public.obra_acessos drop column if exists avisos_email;

commit;
