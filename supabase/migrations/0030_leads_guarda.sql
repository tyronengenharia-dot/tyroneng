-- 0030 — Guarda dos pedidos do site: apaga, a cada pedido novo, os que têm mais
-- de 12 meses e não viraram obra (status <> 'ganho'). Só troca o corpo de
-- `registrar_lead`; permissões continuam as da 0029.
-- Reverter: 0030_leads_guarda.down.sql (volta o corpo da 0029)

begin;

create or replace function public.registrar_lead(
  p_nome text,
  p_whatsapp text,
  p_email text,
  p_tipo_obra text,
  p_local text,
  p_metragem text,
  p_prazo_inicio text,
  p_investimento text,
  p_tem_projeto text,
  p_mensagem text,
  p_consentimento boolean,
  p_origem_pagina text,
  p_referrer text,
  p_utm jsonb,
  p_ip_hash text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_whatsapp text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_id uuid;
begin
  if p_consentimento is not true then
    raise exception 'consentimento obrigatório' using errcode = '22023';
  end if;

  if (select count(*) from public.leads
       where whatsapp = v_whatsapp and criado_em > now() - interval '10 minutes') >= 3
  or (p_ip_hash is not null and (select count(*) from public.leads
       where ip_hash = p_ip_hash and criado_em > now() - interval '1 hour') >= 5)
  or (select count(*) from public.leads where criado_em > now() - interval '1 hour') >= 60
  then
    raise exception 'muitos pedidos, tente mais tarde' using errcode = 'P0429';
  end if;

  insert into public.leads (
    nome, whatsapp, email, tipo_obra, local, metragem, prazo_inicio, investimento,
    tem_projeto, mensagem, consentimento_em, origem_pagina, referrer, utm, ip_hash
  ) values (
    btrim(p_nome), v_whatsapp, nullif(lower(btrim(p_email)), ''), p_tipo_obra, btrim(p_local),
    nullif(btrim(p_metragem), ''), p_prazo_inicio, p_investimento, nullif(p_tem_projeto, ''),
    nullif(btrim(p_mensagem), ''), now(), left(p_origem_pagina, 300), left(p_referrer, 500),
    p_utm, p_ip_hash
  )
  returning id into v_id;

  -- Guarda (decisão de 11/12/2026): pedido que não virou obra é apagado
  -- 12 meses após o envio. Roda aqui, a cada pedido novo, para não precisar
  -- de agendador. Pedidos com status 'ganho' ficam.
  delete from public.leads
   where criado_em < now() - interval '12 months'
     and status <> 'ganho';

  return v_id;
end;
$$;

commit;
