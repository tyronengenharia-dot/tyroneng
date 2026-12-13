-- 1.044 · Categorias e subcategorias editáveis da triagem de licitações.
-- Dois níveis: categoria principal → subcategoria. A gestão (admin e gestor) edita por funções que
-- validam e dão mensagens legíveis; a leitura é da gestão e do service_role (classificação, 1.046).
-- Toda alteração entra em licitacao_criterios_alteracoes; o número da alteração serve de versão dos
-- critérios: o 1.047 grava essa versão em cada classificação para saber o que reclassificar.

create table public.licitacao_categorias (
  id bigint generated always as identity primary key,
  pai_id bigint references public.licitacao_categorias(id) on delete restrict,
  nome text not null check (nome = btrim(nome) and char_length(nome) between 2 and 80),
  descricao text check (descricao is null or (descricao = btrim(descricao) and char_length(descricao) between 1 and 500)),
  ordem integer not null default 0 check (ordem between 0 and 9999),
  ativa boolean not null default true,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  check (pai_id is null or pai_id <> id)
);
comment on table public.licitacao_categorias is
  '1.044 · Categorias (pai_id nulo) e subcategorias (pai_id de uma categoria principal) da triagem.';
-- Nome único no mesmo nível, sem diferenciar acentos e maiúsculas.
create unique index licitacao_categorias_nome on public.licitacao_categorias
  (coalesce(pai_id, 0), public.licitacao_sem_acento(nome));
create index licitacao_categorias_pai on public.licitacao_categorias (pai_id) where pai_id is not null;

create table public.licitacao_criterios_alteracoes (
  versao bigint generated always as identity primary key,
  alterada_em timestamptz not null default now(),
  autor uuid,
  objeto text not null check (objeto in ('categoria')),
  registro_id bigint not null,
  operacao text not null check (operacao in ('inclusão', 'alteração', 'exclusão')),
  antes jsonb,
  depois jsonb,
  check ((operacao = 'inclusão') = (antes is null) and (operacao = 'exclusão') = (depois is null))
);
comment on table public.licitacao_criterios_alteracoes is
  '1.044 · Histórico dos critérios de triagem. versao cresce a cada alteração; max(versao) é a versão vigente.';

-- Dois níveis e subcategoria ativa só dentro de categoria principal ativa, também para escrita direta
-- do service_role (carga do vocabulário, 1.045).
create function public.licitacao_validar_categoria()
returns trigger language plpgsql set search_path = '' as $$
declare v_pai public.licitacao_categorias;
begin
  if new.pai_id is not null then
    select * into v_pai from public.licitacao_categorias where id = new.pai_id;
    if v_pai.id is null then
      raise exception 'Categoria principal não encontrada.' using errcode = '23503';
    end if;
    if v_pai.pai_id is not null then
      raise exception 'Uma subcategoria só pode ficar dentro de uma categoria principal.' using errcode = '23514';
    end if;
    if tg_op = 'UPDATE' and exists (select 1 from public.licitacao_categorias f where f.pai_id = new.id) then
      raise exception '"%" tem subcategorias: mova ou exclua as subcategorias antes de colocá-la dentro de outra categoria.', new.nome
        using errcode = '23514';
    end if;
    if new.ativa and not v_pai.ativa then
      raise exception 'Ative a categoria "%" antes de ativar ou incluir subcategorias nela.', v_pai.nome using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger validar before insert or update on public.licitacao_categorias
  for each row execute function public.licitacao_validar_categoria();

create function public.licitacao_registrar_criterio()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(old) - 'atualizada_em' = to_jsonb(new) - 'atualizada_em' then
    return null;
  end if;
  insert into public.licitacao_criterios_alteracoes (autor, objeto, registro_id, operacao, antes, depois)
  values (auth.uid(), tg_argv[0], coalesce(new.id, old.id),
    case tg_op when 'INSERT' then 'inclusão' when 'UPDATE' then 'alteração' else 'exclusão' end,
    case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;
create trigger registrar after insert or update or delete on public.licitacao_categorias
  for each row execute function public.licitacao_registrar_criterio('categoria');

alter table public.licitacao_categorias enable row level security;
alter table public.licitacao_criterios_alteracoes enable row level security;
revoke all on public.licitacao_categorias, public.licitacao_criterios_alteracoes from public, anon, authenticated;
grant select on public.licitacao_categorias, public.licitacao_criterios_alteracoes to authenticated;
grant select, insert, update, delete on public.licitacao_categorias to service_role;
grant select on public.licitacao_criterios_alteracoes to service_role;
create policy leitura_gestao on public.licitacao_categorias for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));
create policy leitura_gestao on public.licitacao_criterios_alteracoes for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));

-- Inclui (p_id nulo) ou altera. Desativar uma categoria principal desativa as subcategorias.
create function public.licitacao_salvar_categoria(p_id bigint, p_pai_id bigint, p_nome text,
  p_descricao text default null, p_ordem integer default 0, p_ativa boolean default true)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_nome text := regexp_replace(btrim(coalesce(p_nome, '')), '\s+', ' ', 'g');
  v_descricao text := nullif(btrim(coalesce(p_descricao, '')), '');
  v_id bigint;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'gestor')) then
    raise exception 'Acesso restrito à gestão.' using errcode = '42501';
  end if;
  if char_length(v_nome) not between 2 and 80 then
    raise exception 'O nome deve ter de 2 a 80 caracteres.' using errcode = '22023';
  end if;
  if char_length(v_descricao) > 500 then
    raise exception 'A descrição deve ter até 500 caracteres.' using errcode = '22023';
  end if;
  if p_id is not null and p_pai_id = p_id then
    raise exception 'Uma categoria não pode ficar dentro dela mesma.' using errcode = '22023';
  end if;
  if p_ordem is null or p_ordem not between 0 and 9999 then
    raise exception 'A ordem deve ser um número de 0 a 9999.' using errcode = '22023';
  end if;
  -- Edições são raras: uma por vez evita que duas mudanças simultâneas criem um terceiro nível.
  lock table public.licitacao_categorias in share row exclusive mode;
  if p_id is null then
    insert into public.licitacao_categorias (pai_id, nome, descricao, ordem, ativa)
    values (p_pai_id, v_nome, v_descricao, p_ordem, coalesce(p_ativa, true)) returning id into v_id;
  else
    if p_ativa is false then
      update public.licitacao_categorias set ativa = false, atualizada_em = now() where pai_id = p_id and ativa;
    end if;
    update public.licitacao_categorias
    set pai_id = p_pai_id, nome = v_nome, descricao = v_descricao, ordem = p_ordem, ativa = coalesce(p_ativa, true),
      atualizada_em = now()
    where id = p_id returning id into v_id;
    if v_id is null then
      raise exception 'Categoria não encontrada. Atualize a página.' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'Já existe "%" neste nível (o nome não diferencia acentos nem maiúsculas).', v_nome using errcode = '23505';
end $$;

create function public.licitacao_excluir_categoria(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare v_nome text;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'gestor')) then
    raise exception 'Acesso restrito à gestão.' using errcode = '42501';
  end if;
  lock table public.licitacao_categorias in share row exclusive mode;
  select nome into v_nome from public.licitacao_categorias where id = p_id;
  if v_nome is null then
    raise exception 'Categoria não encontrada. Atualize a página.' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.licitacao_categorias where pai_id = p_id) then
    raise exception '"%" tem subcategorias: exclua ou mova as subcategorias antes.', v_nome using errcode = '23514';
  end if;
  begin
    delete from public.licitacao_categorias where id = p_id;
  exception when foreign_key_violation or restrict_violation then
    -- Termos e classificações (1.046–1.047) vão referenciar a categoria: o histórico fica, ela é desativada.
    raise exception '"%" já é usada na triagem: desative em vez de excluir.', v_nome using errcode = '23503';
  end;
end $$;

revoke all on function public.licitacao_validar_categoria(), public.licitacao_registrar_criterio(),
  public.licitacao_salvar_categoria(bigint, bigint, text, text, integer, boolean),
  public.licitacao_excluir_categoria(bigint) from public, anon, authenticated;
grant execute on function public.licitacao_salvar_categoria(bigint, bigint, text, text, integer, boolean),
  public.licitacao_excluir_categoria(bigint) to authenticated;
