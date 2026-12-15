-- Desfaz a 0059: apaga os custos lançados e a marca de prazo interno (as tarefas ficam, como tarefas comuns),
-- e volta a função de ajuste das tarefas à versão da 0054.
begin;
drop table if exists public.licitacao_custos;
drop function if exists public.licitacao_custos_ajustar();
drop index if exists public.licitacao_tarefas_marco_unico;
alter table public.licitacao_tarefas drop constraint if exists licitacao_tarefas_marco;
alter table public.licitacao_tarefas drop column if exists marco;
create or replace function public.licitacao_tarefas_ajustar()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.titulo := btrim(new.titulo);
  if new.responsavel is not null and not public.licitacao_eh_da_equipe(new.responsavel) then
    raise exception 'O responsável precisa ser alguém da equipe.' using errcode = '23514', constraint = 'licitacao_tarefas_responsavel_equipe';
  end if;
  if tg_op = 'INSERT' then
    new.concluida_em := null; new.concluida_por := null;
    return new;
  end if;
  new.licitacao_id := old.licitacao_id;
  new.criada_por := old.criada_por;
  new.criada_em := old.criada_em;
  if new.concluida_em is null then
    new.concluida_por := null;
  elsif old.concluida_em is null then
    new.concluida_em := now(); new.concluida_por := auth.uid();
  else
    new.concluida_em := old.concluida_em; new.concluida_por := old.concluida_por;
  end if;
  return new;
end $$;
commit;
