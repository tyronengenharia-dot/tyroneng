-- Reverte a 0067. Só roda se nenhuma obra estiver sem valor/data ou numa situação
-- nova; ajuste essas obras antes (o próprio banco recusa se houver).
-- Se status for enum, os valores acrescentados ficam (Postgres não remove valor de enum).
alter table public.obras drop constraint if exists obras_status_valido;
alter table public.obras alter column budget set not null;
alter table public.obras alter column start_date set not null;
