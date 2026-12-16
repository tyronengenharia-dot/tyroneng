-- 2.090 · Oportunidades novas já avisadas na central de notificações (0068).
-- O robô, ao fim de cada coleta, junta as oportunidades novas ainda não avisadas num resumo e as
-- registra aqui; assim cada uma entra em um só resumo, mesmo que a coleta rode duas vezes no dia,
-- falhe e seja retomada, ou que uma oportunidade só fique visível depois de outra coleta terminar.
-- Só o robô (service_role) lê e grava; as linhas com mais de 60 dias são apagadas por ele.
begin;

create table public.licitacao_novas_anunciadas (
  chave text primary key check (length(btrim(chave)) between 1 and 200),
  anunciada_em timestamptz not null default now()
);
create index licitacao_novas_anunciadas_em on public.licitacao_novas_anunciadas (anunciada_em);

alter table public.licitacao_novas_anunciadas enable row level security;
revoke all on public.licitacao_novas_anunciadas from public, anon, authenticated;
grant select, insert, delete on public.licitacao_novas_anunciadas to service_role;

commit;
