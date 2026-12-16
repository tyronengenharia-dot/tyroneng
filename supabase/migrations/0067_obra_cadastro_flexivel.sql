-- 0067 · Cadastro de obra mais leve e mais situações.
--
-- Pedido do Rodrigo (15/12/2026): a obra nasce no primeiro contato, antes do
-- briefing e do orçamento. Valor e datas só existem depois. E a obra precisa
-- de situações para a vida toda, não só andamento/concluída/atrasada.
--
--   1. obras.budget e obras.start_date deixam de ser obrigatórios.
--   2. obras.status passa a aceitar:
--        orcamento · a_iniciar · andamento · pausada · atrasada · concluida · cancelada
--
-- A tabela obras veio do esquema inicial, fora das migrations; não se sabe se
-- status é texto com check, enum ou texto livre. Esta migration trata os três
-- casos e pode rodar mais de uma vez.
-- Não depende de deploy (o código antigo só grava as situações antigas).
-- Reverter: 0067_obra_cadastro_flexivel.down.sql.

-- 1. Valor e datas opcionais ------------------------------------------------------------
alter table public.obras alter column budget drop not null;
alter table public.obras alter column start_date drop not null;

-- 2. Situações ------------------------------------------------------------------------------
do $$
declare
  v_tipo  text;
  v_esq   text;
  c       record;
  v       text;
begin
  select c2.udt_schema, c2.udt_name into v_esq, v_tipo
    from information_schema.columns c2
   where c2.table_schema = 'public' and c2.table_name = 'obras' and c2.column_name = 'status';

  if exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
              where t.typname = v_tipo and n.nspname = v_esq and t.typtype = 'e') then
    -- status é um enum: acrescenta os valores que faltam
    foreach v in array array['orcamento', 'a_iniciar', 'andamento', 'pausada', 'atrasada', 'concluida', 'cancelada'] loop
      execute format('alter type %I.%I add value if not exists %L', v_esq, v_tipo, v);
    end loop;
  else
    -- status é texto: troca qualquer check antigo de status pelo novo
    for c in
      select conname from pg_constraint
       where conrelid = 'public.obras'::regclass and contype = 'c'
         and pg_get_constraintdef(oid) ilike '%status%'
    loop
      execute format('alter table public.obras drop constraint %I', c.conname);
    end loop;
    alter table public.obras add constraint obras_status_valido
      check (status in ('orcamento', 'a_iniciar', 'andamento', 'pausada', 'atrasada', 'concluida', 'cancelada'));
  end if;
end $$;
