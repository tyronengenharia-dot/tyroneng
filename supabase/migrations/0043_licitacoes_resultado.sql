-- 2.018–2.019 · Minhas licitações: valor da proposta apresentada, valor contratado e data do resultado.
-- A tabela licitacoes é anterior às migrações do projeto; por isso tudo aqui pode ser rodado de novo
-- sem erro. O Painel soma o valor contratado das ganhas e o valor das propostas apresentadas.

alter table public.licitacoes
  add column if not exists valor_proposta numeric(15,2) check (valor_proposta is null or valor_proposta >= 0),
  add column if not exists valor_contratado numeric(15,2) check (valor_contratado is null or valor_contratado >= 0),
  add column if not exists resultado_em date;
comment on column public.licitacoes.valor_proposta is '2.018 · Valor da proposta que a Tyron apresentou.';
comment on column public.licitacoes.valor_contratado is '2.019 · Valor assinado no contrato, quando ganha.';
comment on column public.licitacoes.resultado_em is 'Data do resultado (ganha ou perdida). Preenchida ao mudar a etapa; pode ser corrigida.';

-- Ao passar para ganha ou perdida, guarda a data do resultado (Brasília) se não foi informada;
-- ao voltar para uma etapa em andamento, limpa a data.
create or replace function public.licitacoes_data_resultado()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status in ('ganhou', 'perdeu') then
    new.resultado_em := coalesce(new.resultado_em, (now() at time zone 'America/Sao_Paulo')::date);
  else
    new.resultado_em := null;
  end if;
  return new;
end $$;
revoke all on function public.licitacoes_data_resultado() from public, anon, authenticated;
drop trigger if exists data_resultado on public.licitacoes;
create trigger data_resultado before insert or update of status, resultado_em on public.licitacoes
  for each row execute function public.licitacoes_data_resultado();

-- Licitações decididas antes desta migração ficam sem data até a próxima edição, quando recebem a
-- data informada no formulário ou, em branco, a do dia.
