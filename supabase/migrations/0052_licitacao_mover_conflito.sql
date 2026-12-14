-- 0052 · Corrige o conflito de licitacao_mover (0051).
-- A 0051 recusava com SQLSTATE 40001 quando outra pessoa já tinha movido a licitação. O PostgREST trata
-- 40001 como falha passageira e repete a transação sem parar: a tela ficava esperando, o banco gastava CPU
-- e a mudança antiga acabava aplicada quando a licitação voltava, por acaso, à etapa que a tela mostrava.
-- Agora o conflito usa PT409 (HTTP 409, sem repetição). As repetições que estiverem em curso passam a
-- chamar esta versão e param com 409. Pode ser rodado de novo.
begin;

-- 2.069, 2.070 · Move uma licitação de etapa. p_de é a etapa que a tela mostrava: se outra pessoa já
-- moveu, nada muda e o erro diz onde ela está. Descartar exige motivo (2.072). Mesma regra de acesso da
-- tabela (equipe). Conflito usa PT409 (HTTP 409): com 40001 o PostgREST repete a transação sem parar (corrigido
-- na 0052, que já está aqui para quem rodar este arquivo de novo).
create or replace function public.licitacao_mover(p_id text, p_de text, p_para text, p_motivo text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_atual text; v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
begin
  if public.licitacao_status_da_etapa(p_para) is null then
    raise exception 'Etapa inválida: %', p_para using errcode = '22023';
  end if;
  if p_para = 'descartada' and (v_motivo is null or char_length(v_motivo) < 3) then
    raise exception 'Diga o motivo do descarte.' using errcode = '22023';
  end if;
  if v_motivo is not null and char_length(v_motivo) > 1000 then
    raise exception 'Motivo longo demais (até 1000 caracteres).' using errcode = '22023';
  end if;
  select l.etapa into v_atual from public.licitacoes l where l.id::text = p_id;
  if not found then raise exception 'Licitação não encontrada.' using errcode = 'P0002'; end if;
  if v_atual is distinct from p_de then
    raise exception 'Outra pessoa já moveu esta licitação para "%".', v_atual using errcode = 'PT409', detail = v_atual;
  end if;
  if p_de = p_para then return jsonb_build_object('id', p_id, 'etapa', v_atual, 'mudou', false); end if;
  perform set_config('licitacao.motivo', coalesce(v_motivo, ''), true);
  update public.licitacoes l set etapa = p_para where l.id::text = p_id and l.etapa = p_de;
  if not found then
    select l.etapa into v_atual from public.licitacoes l where l.id::text = p_id;
    raise exception 'Outra pessoa já moveu esta licitação para "%".', v_atual using errcode = 'PT409', detail = v_atual;
  end if;
  perform set_config('licitacao.motivo', '', true);
  return jsonb_build_object('id', p_id, 'etapa', p_para, 'mudou', true);
end $$;
revoke all on function public.licitacao_mover(text, text, text, text) from public, anon;
grant execute on function public.licitacao_mover(text, text, text, text) to authenticated;

commit;
