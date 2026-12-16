-- 0069 — Obras do site editadas no admin (item 6.01)
--
-- Antes: as obras do site (/obras, destaque da home, páginas de serviço e o
-- depoimento da home) eram escritas no código, em src/content/cases.ts. Agora
-- ficam no banco e o admin edita em /admin/site/obras.
--
--   * public.site_obras: uma linha por obra. O rascunho pode ficar incompleto.
--     Para PUBLICAR, todos os campos do modelo de case (brief 6.5), a capa e a
--     autorização do cliente são obrigatórios (site_obras_completa_para_publicar).
--   * O site continua estático: na publicação, o build lê as obras publicadas com
--     a chave anon. O anon lê só obra publicada e só as colunas do site; a
--     autorização e os carimbos de quem editou ficam de fora.
--   * Bucket PÚBLICO site-obras: fotos já reduzidas e regravadas pelo navegador,
--     o que apaga a localização (GPS). Caminho <obra_id>/<id>.jpg. Só o admin
--     envia e apaga. As fotos antigas da Magari continuam em /public (src com /).
--   * public.site_estado (uma linha): quando o conteúdo publicado mudou e quando a
--     publicação foi pedida pela última vez. A tela mostra "alterações não
--     publicadas" quando a mudança é mais nova que o pedido.
--   * site_obras_fotos_uso(): espaço usado e fotos soltas (decisão de 14/12/2026:
--     guardar só o que foi pedido, com o espaço visível e limpeza).
--   * Só o papel admin lê e grava (is_admin_tyron, da 0065).
--   * A Magari Cucina entra como primeira obra publicada, com os dados que estavam
--     em src/content/cases.ts. O site no ar não muda.
--
-- Idempotente. Se o SQL Editor responder "must be owner of table objects", crie a
-- policy site_obras_fotos_admin pela tela Storage > Policies com a mesma regra.
-- Reverter: 0069_site_obras.down.sql (apaga as obras do site; os arquivos do
-- bucket ficam).

begin;

-- 1. Só o papel admin. Igual à 0065; repetida aqui para esta migration não
--    depender da ordem em que as duas forem aplicadas.
create or replace function public.is_admin_tyron()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
     where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function public.is_admin_tyron() from public, anon;
grant execute on function public.is_admin_tyron() to authenticated, service_role;

-- 2. Formato das fotos: {src, alt, largura, altura, posicao?}.
--    src = caminho no bucket site-obras (<uuid>/<uuid>.jpg) ou, nas fotos antigas,
--    um arquivo de /public (/site/obras/<pasta>/<arquivo>.jpg).
--    posicao = ponto da foto que fica visível no corte (CSS object-position).
--    Uma condição por IF: o SQL não garante a ordem de avaliação de um AND.
create or replace function public.site_foto_valida(p jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if jsonb_typeof(p) is distinct from 'object' then return false; end if;
  if jsonb_typeof(p->'src') is distinct from 'string' then return false; end if;
  if jsonb_typeof(p->'alt') is distinct from 'string' then return false; end if;
  if jsonb_typeof(p->'largura') is distinct from 'number' then return false; end if;
  if jsonb_typeof(p->'altura') is distinct from 'number' then return false; end if;
  if (p->>'src') !~ '^(/site/obras/[a-z0-9_-]+/[a-z0-9_-]+\.jpg|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg)$' then
    return false;
  end if;
  if char_length(p->>'alt') > 300 then return false; end if;
  if (p->>'largura')::numeric not between 1 and 20000 then return false; end if;
  if (p->>'altura')::numeric not between 1 and 20000 then return false; end if;
  if p ? 'posicao' then
    if jsonb_typeof(p->'posicao') is distinct from 'string' then return false; end if;
    if (p->>'posicao') !~ '^[a-z0-9%. ]{1,30}$' then return false; end if;
  end if;
  return true;
end;
$$;

-- Galeria: {antes: [...], durante: [...], depois: [...]}, até 30 fotos em cada.
create or replace function public.site_galeria_valida(p jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_grupo text;
begin
  if jsonb_typeof(p) is distinct from 'object' then return false; end if;
  if exists (select 1 from jsonb_object_keys(p) k where k not in ('antes', 'durante', 'depois')) then return false; end if;
  foreach v_grupo in array array['antes', 'durante', 'depois'] loop
    if jsonb_typeof(p->v_grupo) is distinct from 'array' then return false; end if;
    if jsonb_array_length(p->v_grupo) > 30 then return false; end if;
    if exists (select 1 from jsonb_array_elements(p->v_grupo) f where not public.site_foto_valida(f)) then return false; end if;
  end loop;
  return true;
end;
$$;

-- 3. Estado da publicação (uma linha só)
create table if not exists public.site_estado (
  id                    boolean primary key default true constraint site_estado_uma_linha check (id),
  alterado_em           timestamptz,
  publicacao_pedida_em  timestamptz,
  publicacao_pedida_por uuid
);
insert into public.site_estado (id) values (true) on conflict (id) do nothing;
comment on table public.site_estado is '6.01 · Quando o conteúdo publicado do site mudou e quando a publicação foi pedida pela última vez.';

-- 4. Obras do site
create table if not exists public.site_obras (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null,
  nome                text not null,
  tipo                text not null default 'Residencial',
  categoria           text not null default '',
  cidade              text not null default '',
  bairro              text not null default '',
  ano                 text not null default '',
  resumo              text not null default '',
  escopo              text not null default '',
  prazo_previsto      text not null default '',
  prazo_realizado     text not null default '',
  aditivos_pct        text not null default '',
  area_m2             text not null default '',
  desafio             text not null default '',
  solucao             text not null default '',
  projeto_arquitetura text not null default '',
  credito_fotos       text not null default '',
  depoimento_texto    text not null default '',
  depoimento_autor    text not null default '',
  depoimento_local    text not null default '',
  capa                jsonb,
  galeria             jsonb not null default '{"antes": [], "durante": [], "depois": []}'::jsonb,
  autorizacao         text not null default '',
  publicada           boolean not null default false,
  ordem               integer not null default 0,
  criado_em           timestamptz not null default now(),
  criado_por          uuid default auth.uid(),
  atualizado_em       timestamptz not null default now(),
  atualizado_por      uuid,
  constraint site_obras_slug_unico unique (slug),
  -- Endereço /obras/<slug>. "nova", "previa" e UUID são caminhos do sistema (src/proxy.ts).
  constraint site_obras_slug check (
    char_length(slug) between 3 and 80
    and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and slug not in ('nova', 'previa')
    and slug !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  constraint site_obras_nome check (char_length(btrim(nome)) between 2 and 80),
  constraint site_obras_tipo check (tipo in ('Residencial', 'Comercial')),
  constraint site_obras_ano check (ano = '' or ano ~ '^(19|20)[0-9]{2}$'),
  -- Nada em R$ (decisão de 11/12/2026): prazo, aditivos em % e área em m²
  constraint site_obras_numeros check (
    char_length(prazo_previsto) <= 30 and char_length(prazo_realizado) <= 30
    and (aditivos_pct = '' or aditivos_pct ~ '^-?[0-9]{1,3}(,[0-9]{1,2})?%$')
    and (area_m2 = '' or area_m2 ~ '^[0-9]{1,3}(\.?[0-9]{3})*(,[0-9]{1,2})?$')),
  constraint site_obras_tamanhos check (
    char_length(categoria) <= 60 and char_length(cidade) <= 60 and char_length(bairro) <= 60
    and char_length(resumo) <= 300 and char_length(escopo) <= 800
    and char_length(desafio) <= 2000 and char_length(solucao) <= 2000
    and char_length(projeto_arquitetura) <= 120 and char_length(credito_fotos) <= 120
    and char_length(depoimento_texto) <= 1200 and char_length(depoimento_autor) <= 80
    and char_length(depoimento_local) <= 120 and char_length(autorizacao) <= 1000),
  constraint site_obras_capa check (capa is null or public.site_foto_valida(capa)),
  constraint site_obras_galeria check (public.site_galeria_valida(galeria)),
  constraint site_obras_depoimento check (depoimento_texto = '' or (depoimento_autor <> '' and depoimento_local <> '')),
  -- Brief: "nunca invente dados". Obra publicada tem tudo e tem a autorização do cliente.
  constraint site_obras_completa_para_publicar check (not publicada or (
    categoria <> '' and cidade <> '' and bairro <> '' and ano <> '' and resumo <> '' and escopo <> ''
    and prazo_previsto <> '' and prazo_realizado <> '' and aditivos_pct <> '' and area_m2 <> ''
    and desafio <> '' and solucao <> '' and capa is not null and autorizacao <> ''))
);
create index if not exists site_obras_ordem_idx on public.site_obras (ordem, criado_em);
comment on table public.site_obras is '6.01 · Obras do portfólio do site (/obras). Editadas em /admin/site/obras; o build do site lê as publicadas.';
comment on column public.site_obras.autorizacao is 'Quem autorizou mostrar a obra, como e quando. Interno: nunca vai para o site.';

-- 5. Limpa os textos, carimba quem e quando (pelo banco) e põe obra nova no fim da lista
create or replace function public.tg_site_obras_ajustar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.slug := lower(btrim(new.slug));
  new.nome := btrim(new.nome);
  new.categoria := btrim(new.categoria);
  new.cidade := btrim(new.cidade);
  new.bairro := btrim(new.bairro);
  new.ano := btrim(new.ano);
  new.resumo := btrim(new.resumo);
  new.escopo := btrim(new.escopo);
  new.prazo_previsto := btrim(new.prazo_previsto);
  new.prazo_realizado := btrim(new.prazo_realizado);
  new.aditivos_pct := btrim(new.aditivos_pct);
  new.area_m2 := btrim(new.area_m2);
  new.desafio := btrim(new.desafio);
  new.solucao := btrim(new.solucao);
  new.projeto_arquitetura := btrim(new.projeto_arquitetura);
  new.credito_fotos := btrim(new.credito_fotos);
  new.depoimento_texto := btrim(new.depoimento_texto);
  new.depoimento_autor := btrim(new.depoimento_autor);
  new.depoimento_local := btrim(new.depoimento_local);
  new.autorizacao := btrim(new.autorizacao);
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  if tg_op = 'INSERT' then
    new.criado_em := now();
    new.criado_por := auth.uid();
    if new.ordem = 0 then
      new.ordem := coalesce((select max(o.ordem) from public.site_obras o), 0) + 1;
    end if;
  else
    new.criado_em := old.criado_em;
    new.criado_por := old.criado_por;
  end if;
  return new;
end;
$$;
revoke all on function public.tg_site_obras_ajustar() from public, anon, authenticated;

drop trigger if exists ajustar on public.site_obras;
create trigger ajustar before insert or update on public.site_obras
  for each row execute function public.tg_site_obras_ajustar();

-- 6. Mudança no que o site mostra (obra publicada antes ou depois) marca o site
--    como alterado. Rascunho e autorização não contam: o site não muda com eles.
create or replace function public.tg_site_obras_estado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fora constant text[] := array['autorizacao', 'atualizado_em', 'atualizado_por', 'criado_por'];
  v_antes jsonb;
  v_depois jsonb;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    if old.publicada then v_antes := to_jsonb(old) - v_fora; end if;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    if new.publicada then v_depois := to_jsonb(new) - v_fora; end if;
  end if;
  if v_antes is distinct from v_depois then
    update public.site_estado set alterado_em = now() where id;
  end if;
  return null;
end;
$$;
revoke all on function public.tg_site_obras_estado() from public, anon, authenticated;

drop trigger if exists estado on public.site_obras;
create trigger estado after insert or update or delete on public.site_obras
  for each row execute function public.tg_site_obras_estado();

-- 7. Acesso. Admin faz tudo; o anon (build do site) lê obra publicada.
alter table public.site_obras enable row level security;
drop policy if exists site_obras_admin on public.site_obras;
create policy site_obras_admin on public.site_obras for all to authenticated
  using ((select public.is_admin_tyron()))
  with check ((select public.is_admin_tyron()));
drop policy if exists site_obras_publicadas on public.site_obras;
create policy site_obras_publicadas on public.site_obras for select to anon
  using (publicada);

revoke all on public.site_obras from public, anon, authenticated;
grant select, insert, update, delete on public.site_obras to authenticated;
-- Só as colunas que o site mostra (sem autorização e sem quem editou)
grant select (id, slug, nome, tipo, categoria, cidade, bairro, ano, resumo, escopo,
  prazo_previsto, prazo_realizado, aditivos_pct, area_m2, desafio, solucao,
  projeto_arquitetura, credito_fotos, depoimento_texto, depoimento_autor, depoimento_local,
  capa, galeria, publicada, ordem, criado_em) on public.site_obras to anon;

alter table public.site_estado enable row level security;
drop policy if exists site_estado_admin_le on public.site_estado;
create policy site_estado_admin_le on public.site_estado for select to authenticated
  using ((select public.is_admin_tyron()));
revoke all on public.site_estado from public, anon, authenticated;
grant select on public.site_estado to authenticated;

-- 8. Pedido de publicação: o servidor chama o gatilho da Cloudflare e registra aqui.
create or replace function public.site_registrar_publicacao()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.site_estado;
begin
  if not public.is_admin_tyron() then
    raise exception 'Só o administrador publica o site' using errcode = '42501';
  end if;
  update public.site_estado
     set publicacao_pedida_em = now(), publicacao_pedida_por = auth.uid()
   where id
  returning * into v;
  return to_jsonb(v);
end;
$$;
revoke all on function public.site_registrar_publicacao() from public, anon;
grant execute on function public.site_registrar_publicacao() to authenticated;

-- 9. Ordem da lista (a primeira obra publicada é o destaque da home). RLS vale.
create or replace function public.site_obras_reordenar(p_ids uuid[])
returns void
language sql
volatile
set search_path = ''
as $$
  update public.site_obras o
     set ordem = x.n
    from unnest(p_ids) with ordinality as x(id, n)
   where o.id = x.id and o.ordem is distinct from x.n;
$$;
revoke all on function public.site_obras_reordenar(uuid[]) from public, anon;
grant execute on function public.site_obras_reordenar(uuid[]) to authenticated;

-- 10. Fotos: bucket público (são do site), só JPEG (o navegador já converte), até 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-obras', 'site-obras', true, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists site_obras_fotos_admin on storage.objects;
create policy site_obras_fotos_admin on storage.objects for all to authenticated
  using (bucket_id = 'site-obras' and (select public.is_admin_tyron()))
  with check (bucket_id = 'site-obras' and (select public.is_admin_tyron()));

-- Espaço usado e fotos soltas (arquivo que nenhuma obra usa: foto trocada ou
-- removida, obra apagada, envio sem salvar). Ignora a última hora, para não pegar
-- envio em andamento. A tela só limpa com o site publicado, para o site no ar não
-- perder uma foto que ainda mostra.
create or replace function public.site_obras_fotos_uso()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_usados text[];
begin
  if not public.is_admin_tyron() then
    raise exception 'Só o administrador' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct s.src), '{}') into v_usados
    from (
      select o.capa->>'src' src from public.site_obras o where o.capa is not null
      union all
      select f->>'src'
        from public.site_obras o,
             jsonb_array_elements(coalesce(o.galeria->'antes', '[]'::jsonb)
                               || coalesce(o.galeria->'durante', '[]'::jsonb)
                               || coalesce(o.galeria->'depois', '[]'::jsonb)) f
    ) s
   where s.src is not null;

  return (
    with arq as (
      select o.name, coalesce((o.metadata->>'size')::bigint, 0) bytes, o.created_at
        from storage.objects o
       where o.bucket_id = 'site-obras'
    ), soltas as (
      select * from arq where not (arq.name = any(v_usados)) and arq.created_at < now() - interval '1 hour'
    )
    select jsonb_build_object(
      'bytes',        (select coalesce(sum(bytes), 0) from arq),
      'arquivos',     (select count(*) from arq),
      'soltas',       coalesce((select jsonb_agg(name order by name) from soltas), '[]'::jsonb),
      'soltas_bytes', (select coalesce(sum(bytes), 0) from soltas)
    )
  );
end;
$$;
revoke all on function public.site_obras_fotos_uso() from public, anon;
grant execute on function public.site_obras_fotos_uso() to authenticated;

-- 11. Magari Cucina: os dados que estavam em src/content/cases.ts.
--     Autorização: Leonardo (sócio), por WhatsApp em 12/12/2026.
insert into public.site_obras (
  slug, nome, tipo, categoria, cidade, bairro, ano, resumo, escopo,
  prazo_previsto, prazo_realizado, aditivos_pct, area_m2, desafio, solucao,
  projeto_arquitetura, credito_fotos, depoimento_texto, depoimento_autor, depoimento_local,
  capa, galeria, autorizacao, publicada, ordem
) values (
  'magari-cucina', 'Magari Cucina', 'Comercial', 'Restaurante', 'Niterói', 'Icaraí', '2026',
  'Retrofit completo de um prédio antigo em Icaraí, transformado em restaurante com cozinha industrial. Entregue sem aditivos.',
  'Retrofit completo do edifício: elétrica e instalações hidrossanitárias refeitas, cozinha industrial e acabamentos que misturam o moderno e o rústico, com detalhes da cultura italiana.',
  '214 dias', '220 dias', '0%', '306,93',
  'Toda reforma é um tiro no escuro: você vê a maquiagem por fora, mas não o que está escondido atrás de cada parede. Num prédio antigo, mais ainda. Era preciso transformar essa edificação num ambiente extremamente limpo e organizado para uma cozinha industrial, sem demolir nem danificar detalhes construtivos que precisavam ficar.',
  'Toda a elétrica foi refeita para acompanhar o aumento de carga da cozinha, e todas as instalações hidrossanitárias foram refeitas. Os detalhes construtivos originais foram protegidos e reaproveitados durante a obra. Com o projeto da Balsa Arquitetura bem resolvido, não houve nenhum aditivo de contrato; a entrega saiu 6 dias depois da data prevista.',
  'Balsa Arquitetura', '',
  'O Rodrigo (Tyron Engenharia) entregou exatamente o que o projeto da Balsa Arquitetura pretendia. Por mais que fosse uma grande obra e surgisse uma surpresa, o Rodrigo estava sempre à frente para resolver. Muito feliz pela entrega, e agora é tocar o restaurante.',
  'Leonardo', 'sócio do Magari Cucina, Icaraí',
  '{"src": "/site/obras/magari/capa-fachada.jpg", "alt": "Fachada do Magari Cucina, sobrado de esquina pintado de verde, com portas e janelas de esquadria escura", "largura": 2400, "altura": 3200, "posicao": "center 60%"}'::jsonb,
  '{
    "antes": [
      {"src": "/site/obras/magari/antes-fachada.jpg", "alt": "Antes: o sobrado da esquina com a fachada descascada e as portas de enrolar fechadas", "largura": 1125, "altura": 2000},
      {"src": "/site/obras/magari/antes-demolicao.jpg", "alt": "Antes: demolição interna, com entulho de tijolos no salão", "largura": 1500, "altura": 2000},
      {"src": "/site/obras/magari/antes-parede-tijolos.jpg", "alt": "Antes: parede de tijolos antiga revelada durante a demolição", "largura": 1500, "altura": 2000}
    ],
    "durante": [
      {"src": "/site/obras/magari/durante-cozinha.jpg", "alt": "Durante: cozinha industrial com piso e paredes revestidos em cerâmica branca", "largura": 1500, "altura": 2000},
      {"src": "/site/obras/magari/durante-forno.jpg", "alt": "Durante: forno de pizza instalado e revestido com pastilhas", "largura": 1125, "altura": 2000, "posicao": "center 75%"},
      {"src": "/site/obras/magari/durante-pendentes.jpg", "alt": "Durante: luminárias pendentes no pé-direito duplo, ainda com andaime", "largura": 1125, "altura": 2000},
      {"src": "/site/obras/magari/durante-forro.jpg", "alt": "Durante: forro decorativo em relevo no corredor", "largura": 1500, "altura": 2000},
      {"src": "/site/obras/magari/durante-cobertura.jpg", "alt": "Durante: estrutura metálica e cobertura de vidro do terraço", "largura": 1125, "altura": 2000},
      {"src": "/site/obras/magari/durante-piso.jpg", "alt": "Durante: assentamento do piso cerâmico", "largura": 1500, "altura": 2000}
    ],
    "depois": [
      {"src": "/site/obras/magari/depois-salao.jpg", "alt": "Depois: salão com mesas redondas, escada de madeira e o bar ao fundo", "largura": 960, "altura": 1280},
      {"src": "/site/obras/magari/depois-parede-tijolos.jpg", "alt": "Depois: mesa junto à parede de tijolos antiga, mantida aparente", "largura": 960, "altura": 1280},
      {"src": "/site/obras/magari/depois-pendentes.jpg", "alt": "Depois: pendentes de vidro, forro em relevo e jardineira sobre a parede de tijolos", "largura": 960, "altura": 1280},
      {"src": "/site/obras/magari/depois-bar.jpg", "alt": "Depois: bar com bancada de pedra escura e prateleira de garrafas iluminada", "largura": 960, "altura": 1280},
      {"src": "/site/obras/magari/depois-mezanino.jpg", "alt": "Depois: salão visto do mezanino, com mesa redonda de pedra e plantas pendentes", "largura": 960, "altura": 1280}
    ]
  }'::jsonb,
  'Leonardo (sócio), por WhatsApp em 12/12/2026: uso total em marketing do nome e das fotos do Magari. Print guardado com o Rodrigo.',
  true, 1
)
on conflict (slug) do nothing;

-- O conteúdo acima é o que já está no ar: conta como publicado.
update public.site_estado
   set alterado_em = coalesce(alterado_em, now()),
       publicacao_pedida_em = coalesce(publicacao_pedida_em, now())
 where id;

commit;
