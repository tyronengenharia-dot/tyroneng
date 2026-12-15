-- 0061 — Arquivos sensíveis em bucket privado (item 1.5.03)
--
-- Antes: comprovantes, documentos, acervo e receipts eram buckets PÚBLICOS. Quem
-- tivesse o link (e-mail encaminhado, print, histórico do navegador) abria o
-- comprovante de pagamento ou o documento para sempre, sem login.
--
-- Depois:
--   * os quatro buckets ficam privados. Ler continua sendo só da equipe (policy
--     equipe_arquivos, 0028);
--   * os links gravados no banco passam de
--       https://<projeto>.supabase.co/storage/v1/object/public/<bucket>/<caminho>
--     para
--       /api/arquivo/<bucket>/<caminho>
--     A rota confere a sessão e redireciona para uma URL assinada de 5 minutos.
--     As telas não mudam: usam o mesmo campo;
--   * a conversão percorre TODAS as colunas de texto e JSON das tabelas do schema
--     public (comprovante_url, anexo_url, arquivo_url, avatar_url…). Em texto, só
--     converte quando o campo inteiro é o link; em JSON, cada link dentro dele.
--     Links de fora (Google Drive etc.) e textos que só citam um link não mudam;
--   * durante a troca, os gatilhos da tabela ficam desligados (as travas de
--     auditoria não deixariam mudar uma linha fechada; o link continua apontando
--     para o mesmo arquivo). Depois são religados só os que estavam ligados.
--   * "diario de obra" (sem uso no código) só fica privado se estiver vazio. Com
--     arquivos, continua público e a migration avisa: foto antiga de diário pode
--     estar no painel do cliente, que só lê o bucket obra-fotos.
--
-- ORDEM: publicar no Worker o código com a rota /api/arquivo ANTES de aplicar.
-- Com o código antigo, os links convertidos dariam 404.
--
-- Rodar no SQL Editor. As mensagens (NOTICE) dizem quantos links mudaram por coluna.
-- Idempotente. Reverter: 0061_arquivos_privados.down.sql (os buckets voltam a
-- públicos; os links continuam pela rota, que também funciona com bucket público).

begin;

do $$
declare
  c record;
  g text;
  gatilhos text[];
  n bigint;
  total bigint := 0;
  achou constant text := '/storage/v1/object/public/(comprovantes|documentos|acervo|receipts)/';
begin
  for c in
    select col.table_name, col.column_name, col.data_type
      from information_schema.columns col
      join information_schema.tables tb
        on tb.table_schema = col.table_schema and tb.table_name = col.table_name and tb.table_type = 'BASE TABLE'
     where col.table_schema = 'public'
       and col.data_type in ('text', 'character varying', 'jsonb', 'json')
     order by col.table_name, col.column_name
  loop
    execute format('select count(*) from public.%I where %I::text ~ %L', c.table_name, c.column_name, achou) into n;
    continue when n = 0;

    select coalesce(array_agg(t.tgname::text), '{}') into gatilhos
      from pg_trigger t
     where t.tgrelid = format('public.%I', c.table_name)::regclass and not t.tgisinternal and t.tgenabled = 'O';
    foreach g in array gatilhos loop
      execute format('alter table public.%I disable trigger %I', c.table_name, g);
    end loop;

    if c.data_type in ('jsonb', 'json') then
      execute format(
        'update public.%I set %I = regexp_replace(%I::text, %L, %L, %L)::%s where %I::text ~ %L',
        c.table_name, c.column_name, c.column_name,
        'https://[^/"]+/storage/v1/object/public/(comprovantes|documentos|acervo|receipts)/', '/api/arquivo/\1/', 'g',
        c.data_type, c.column_name, achou);
    else
      execute format(
        'update public.%I set %I = regexp_replace(%I, %L, %L) where %I ~ %L',
        c.table_name, c.column_name, c.column_name,
        '^https://[^/]+/storage/v1/object/public/(comprovantes|documentos|acervo|receipts)/', '/api/arquivo/\1/',
        c.column_name, '^https://[^/]+' || achou);
    end if;
    get diagnostics n = row_count;
    total := total + n;

    foreach g in array gatilhos loop
      execute format('alter table public.%I enable trigger %I', c.table_name, g);
    end loop;

    raise notice '[0061] %.%: % link(s) convertido(s)', c.table_name, c.column_name, n;
  end loop;
  raise notice '[0061] total: % link(s) convertido(s)', total;
end;
$$;

update storage.buckets set public = false where id in ('comprovantes', 'documentos', 'acervo', 'receipts');

do $$
begin
  if exists (select 1 from storage.buckets where id = 'diario de obra') then
    if exists (select 1 from storage.objects where bucket_id = 'diario de obra') then
      raise notice '[0061] bucket "diario de obra" tem arquivos: continua público (ver item 1.5.03 no plano)';
    else
      update storage.buckets set public = false where id = 'diario de obra';
      raise notice '[0061] bucket "diario de obra" vazio: agora privado';
    end if;
  end if;
end;
$$;

commit;
