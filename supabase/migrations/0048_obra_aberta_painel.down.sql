-- =============================================================================
-- 0048 (reverter) — Obra Aberta: painel do cliente
--
-- Apaga as tabelas do painel (acessos, decisões e configuração: os dados delas
-- se perdem), as colunas visivel_cliente e as funções painel_*, e devolve as
-- 6 RPCs de planilha/medição ao corpo original (SEM a checagem de equipe).
-- =============================================================================

begin;

drop function if exists public.painel_decidir(uuid, boolean, text);
drop function if exists public.painel_obra(uuid);
drop function if exists public.painel_minhas_obras();
drop function if exists public.painel_email_autorizado(text);
drop function if exists public.painel_email_atual();
drop table if exists bastidores.painel_pedidos_codigo;

drop table if exists public.obra_decisoes;
drop function if exists public.tg_obra_decisoes_trava();
drop table if exists public.obra_acessos;
drop table if exists public.obra_painel;

alter table public.diarios_obra drop column if exists visivel_cliente;
alter table public.documentos   drop column if exists visivel_cliente;

-- RPCs originais (0001, 0003, 0005)
create or replace function public.fechar_venda(p_obra_id uuid) returns void
language plpgsql security definer as $$
begin
  update planilhas
     set status = 'fechada', fechado_em = now()
   where obra_id = p_obra_id and tipo = 'venda' and status = 'rascunho';
  if not found then
    raise exception 'Venda inexistente ou já fechada para a obra %', p_obra_id;
  end if;
end;
$$;
alter function public.fechar_venda(uuid) reset search_path;

create or replace function public.aprovar_custo_planejado(p_obra_id uuid, p_aprovado_por uuid default null)
returns void language plpgsql security definer as $$
begin
  update planilhas
     set status = 'aprovada', aprovado_em = now(), aprovado_por = p_aprovado_por
   where obra_id = p_obra_id and tipo = 'custo_planejado' and status = 'rascunho';
  if not found then
    raise exception 'Custo Planejado inexistente ou não está em rascunho (obra %)', p_obra_id;
  end if;

  update planilhas
     set status = 'liberada'
   where obra_id = p_obra_id and tipo = 'custo_real';
end;
$$;
alter function public.aprovar_custo_planejado(uuid, uuid) reset search_path;

create or replace function public.criar_aditivo(p_obra_id uuid) returns uuid
language plpgsql security definer as $$
declare
  v_venda_status text;
  v_num          int;
  v_id           uuid;
begin
  select status into v_venda_status
    from planilhas where obra_id = p_obra_id and tipo = 'venda';

  if v_venda_status is distinct from 'fechada' then
    raise exception 'Aditivo só pode ser criado após o fechamento da Venda (status: %)',
      coalesce(v_venda_status, 'inexistente');
  end if;

  select coalesce(max(aditivo_numero), 0) + 1 into v_num
    from planilhas where obra_id = p_obra_id and tipo = 'aditivo';

  insert into planilhas (obra_id, tipo, aditivo_numero, status)
       values (p_obra_id, 'aditivo', v_num, 'rascunho')
    returning id into v_id;

  return v_id;
end;
$$;
alter function public.criar_aditivo(uuid) reset search_path;

create or replace function public.fechar_aditivo(p_planilha_id uuid) returns void
language plpgsql security definer as $$
begin
  update planilhas
     set status = 'fechada', fechado_em = now()
   where id = p_planilha_id and tipo = 'aditivo' and status = 'rascunho';
  if not found then
    raise exception 'Aditivo inexistente ou já fechado (%)', p_planilha_id;
  end if;
end;
$$;
alter function public.fechar_aditivo(uuid) reset search_path;

create or replace function public.criar_boletim_medicao(
  p_obra_id uuid,
  p_periodo text default null,
  p_data    date default current_date
) returns uuid
language plpgsql security definer as $$
declare
  v_venda_status text;
  v_num          int;
  v_id           uuid;
begin
  select status into v_venda_status
    from planilhas where obra_id = p_obra_id and tipo = 'venda';

  if v_venda_status is distinct from 'fechada' then
    raise exception 'Medição só pode ser emitida após o fechamento da Venda (status: %)',
      coalesce(v_venda_status, 'inexistente');
  end if;

  select coalesce(max(numero), 0) + 1 into v_num
    from medicao_boletins where obra_id = p_obra_id;

  insert into medicao_boletins (obra_id, numero, periodo, data_medicao)
       values (p_obra_id, v_num, p_periodo, p_data)
    returning id into v_id;

  return v_id;
end;
$$;
alter function public.criar_boletim_medicao(uuid, text, date) reset search_path;

create or replace function public.reabrir_custo_planejado(
  p_obra_id           uuid,
  p_apagar_custo_real boolean default false
) returns void
language plpgsql security definer as $$
declare
  v_plan_id  uuid;
  v_real_id  uuid;
  v_real_qtd int;
begin
  select id into v_plan_id
    from planilhas
   where obra_id = p_obra_id and tipo = 'custo_planejado' and status = 'aprovada';
  if not found then
    raise exception 'Custo Planejado não está aprovado — nada a reabrir (obra %)', p_obra_id;
  end if;

  select id into v_real_id
    from planilhas
   where obra_id = p_obra_id and tipo = 'custo_real';

  select count(*) into v_real_qtd
    from planilha_itens
   where obra_id = p_obra_id and tipo = 'custo_real';

  if v_real_qtd > 0 and not p_apagar_custo_real then
    raise exception
      'O Custo Real possui % item(ns) que serão apagados. Confirme a exclusão para reabrir.', v_real_qtd
      using errcode = 'check_violation';
  end if;

  if v_real_id is not null then
    delete from planilha_itens
     where obra_id = p_obra_id and tipo = 'custo_real';
    delete from planilha_categorias
     where obra_id = p_obra_id and tipo = 'custo_real';
    update planilhas set status = 'bloqueada' where id = v_real_id;
  end if;

  update planilhas
     set status = 'rascunho', aprovado_em = null, aprovado_por = null
   where id = v_plan_id;
end;
$$;
alter function public.reabrir_custo_planejado(uuid, boolean) reset search_path;

drop function if exists public.tyron_exigir_equipe();

commit;
