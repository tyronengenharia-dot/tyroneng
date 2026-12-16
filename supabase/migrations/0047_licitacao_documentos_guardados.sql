-- =============================================================================
-- 0047 · Documentos guardados sob pedido e espaço usado (1.041, 2.059; decisão da Tyron em 14/12/2026)
--
-- A Central só guarda cópia dos documentos das licitações em que alguém pediu "Guardar documentos".
-- O PNCP apaga o arquivo substituído (HTTP 422); a cópia guardada antes da troca preserva a versão.
-- Cada arquivo guardado é uma linha (uma por versão: mesmo documento com conteúdo novo = outro SHA-256)
-- e um objeto no bucket privado `licitacoes` do Supabase Storage, servido só pela rota da Central.
-- A tela Armazenamento soma o espaço de TODOS os buckets do projeto (é o total que conta no plano),
-- compara com o limite definido pelo admin e sugere o que apagar.
--
-- Pode ser rodada de novo. Se o SQL Editor responder "must be owner of table objects", crie a
-- policy `licitacoes_gestao` pela tela Storage > Policies com a mesma regra.
-- Reverter: 0047_licitacao_documentos_guardados.down.sql (não apaga os arquivos do bucket).
-- =============================================================================

begin;

-- Bucket privado: sem URL pública; até 50 MB por arquivo (o maior da amostra do PNCP tinha 25 MB).
insert into storage.buckets (id, name, public, file_size_limit)
values ('licitacoes', 'licitacoes', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists licitacoes_gestao on storage.objects;
create policy licitacoes_gestao on storage.objects for all to authenticated
  using (bucket_id = 'licitacoes'
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')))
  with check (bucket_id = 'licitacoes'
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));

-- Pedido de guarda: enquanto existir, a coleta diária guarda os documentos novos da licitação.
create table if not exists public.licitacao_guardas (
  chave text primary key check (char_length(chave) between 1 and 300),
  pedida_por uuid default auth.uid(),
  pedida_em timestamptz not null default now(),
  verificada_em timestamptz,
  erro text check (char_length(erro) <= 500)
);

create table if not exists public.licitacao_documentos_guardados (
  id bigint generated always as identity primary key,
  chave text not null check (char_length(chave) between 1 and 300),
  identificador text not null check (identificador ~ '^\d{14}-\d-\d{1,6}/\d{4}$'),
  sequencial integer not null check (sequencial between 1 and 99999),
  titulo text not null check (char_length(titulo) between 1 and 300),
  tipo text check (char_length(tipo) <= 120),
  nome_arquivo text not null check (char_length(nome_arquivo) between 1 and 200),
  tipo_conteudo text not null check (char_length(tipo_conteudo) between 1 and 120),
  bytes bigint not null check (bytes >= 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  caminho text not null unique check (caminho ~ '^pncp/\d{14}-\d{4}-\d{1,6}/\d{1,5}-[0-9a-f]{12}(\.[a-z0-9]{2,4})?$'),
  publicado_em timestamptz,
  -- Quando a Central viu que o PNCP retirou ou substituiu o documento (a cópia continua aqui).
  retirado_em timestamptz,
  guardado_em timestamptz not null default now(),
  guardado_por uuid default auth.uid(),
  unique (identificador, sequencial, sha256)
);
create index if not exists licitacao_documentos_guardados_chave on public.licitacao_documentos_guardados (chave);

-- Limite de espaço do projeto (uma linha). Padrão: 1 GB, o do plano gratuito do Supabase.
create table if not exists public.licitacao_armazenamento (
  id smallint primary key default 1 check (id = 1),
  limite_bytes bigint not null default 1073741824 check (limite_bytes between 104857600 and 10995116277760),
  alterado_em timestamptz not null default now(),
  alterado_por uuid default auth.uid()
);
insert into public.licitacao_armazenamento (id) values (1) on conflict (id) do nothing;

-- Quem mudou o limite e quando (o padrão das colunas só vale na criação da linha).
create or replace function public.licitacao_armazenamento_alterado()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.alterado_em := now();
  new.alterado_por := auth.uid();
  return new;
end $$;
drop trigger if exists alterado on public.licitacao_armazenamento;
create trigger alterado before update on public.licitacao_armazenamento
  for each row execute function public.licitacao_armazenamento_alterado();

alter table public.licitacao_guardas enable row level security;
alter table public.licitacao_documentos_guardados enable row level security;
alter table public.licitacao_armazenamento enable row level security;
revoke all on public.licitacao_guardas, public.licitacao_documentos_guardados, public.licitacao_armazenamento from anon, authenticated;
grant select, insert, update, delete on public.licitacao_guardas to authenticated;
grant select, insert, update, delete on public.licitacao_documentos_guardados to authenticated;
grant select, update on public.licitacao_armazenamento to authenticated;
grant all on public.licitacao_guardas, public.licitacao_documentos_guardados, public.licitacao_armazenamento to service_role;

drop policy if exists gestao on public.licitacao_guardas;
create policy gestao on public.licitacao_guardas for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));
drop policy if exists gestao on public.licitacao_documentos_guardados;
create policy gestao on public.licitacao_documentos_guardados for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));
drop policy if exists leitura_gestao on public.licitacao_armazenamento;
create policy leitura_gestao on public.licitacao_armazenamento for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')));
drop policy if exists limite_admin on public.licitacao_armazenamento;
create policy limite_admin on public.licitacao_armazenamento for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

-- Espaço usado por bucket (todo o projeto), limite e arquivos da Central sem registro (órfãos, até 500).
-- Lê storage.objects, que não é exposto pela API: por isso segurança definida, só gestão ou serviço.
create or replace function public.licitacao_uso_armazenamento()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'gestor')) then
    raise exception 'Acesso restrito à gestão.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'limite', (select a.limite_bytes from public.licitacao_armazenamento a where a.id = 1),
    'buckets', coalesce((select jsonb_agg(jsonb_build_object('bucket', x.bucket_id, 'bytes', x.bytes, 'arquivos', x.arquivos)
        order by x.bytes desc, x.bucket_id)
      from (select o.bucket_id, sum(coalesce((o.metadata->>'size')::bigint, 0))::bigint bytes, count(*)::int arquivos
            from storage.objects o group by o.bucket_id) x), '[]'::jsonb),
    'orfaos', (select jsonb_build_object('bytes', coalesce(sum(coalesce((o.metadata->>'size')::bigint, 0)), 0)::bigint,
        'arquivos', count(*)::int,
        'caminhos', coalesce((array_agg(o.name order by o.name))[1:500], '{}'))
      from storage.objects o
      where o.bucket_id = 'licitacoes'
        and not exists (select 1 from public.licitacao_documentos_guardados d where d.caminho = o.name))
  );
end $$;
revoke all on function public.licitacao_uso_armazenamento() from public, anon;
grant execute on function public.licitacao_uso_armazenamento() to authenticated, service_role;

-- Uma linha por licitação com pedido de guarda ou arquivos guardados, para a tela de limpeza.
create or replace view public.licitacao_guardados_resumo with (security_invoker = true) as
with chaves as (
  select g.chave from public.licitacao_guardas g
  union select d.chave from public.licitacao_documentos_guardados d
)
select c.chave, o.objeto, o.orgao, o.encerramento_em,
  g.chave is not null as guardando, g.pedida_em, g.verificada_em, g.erro,
  l.status,
  coalesce(d.arquivos, 0) as arquivos, coalesce(d.bytes, 0) as bytes,
  coalesce(d.substituidos, 0) as substituidos, coalesce(d.bytes_substituidos, 0) as bytes_substituidos,
  d.ultimo_guardado
from chaves c
left join public.licitacao_guardas g on g.chave = c.chave
left join public.licitacao_oportunidades o on o.chave = c.chave
left join lateral (select x.status from public.licitacoes x where x.oportunidade_chave = c.chave limit 1) l on true
left join lateral (
  select count(*)::int arquivos, sum(dg.bytes)::bigint bytes,
    (count(*) filter (where dg.retirado_em is not null))::int substituidos,
    coalesce(sum(dg.bytes) filter (where dg.retirado_em is not null), 0)::bigint bytes_substituidos,
    max(dg.guardado_em) ultimo_guardado
  from public.licitacao_documentos_guardados dg where dg.chave = c.chave
) d on true;
revoke all on public.licitacao_guardados_resumo from anon;
grant select on public.licitacao_guardados_resumo to authenticated, service_role;

commit;
