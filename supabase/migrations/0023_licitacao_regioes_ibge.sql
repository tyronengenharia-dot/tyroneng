-- IBGE, Divisão Regional do Brasil de 2017. Fonte consultada em 11/12/2026:
-- https://servicodados.ibge.gov.br/api/v1/localidades/estados/33/municipios
begin;
create table if not exists public.licitacao_regioes_intermediarias (
  codigo integer primary key check (codigo between 1000 and 9999),
  nome text not null check (trim(nome) <> '')
);
create table if not exists public.licitacao_regioes_imediatas (
  codigo integer primary key check (codigo between 100000 and 999999),
  nome text not null check (trim(nome) <> ''),
  intermediaria integer not null references public.licitacao_regioes_intermediarias(codigo),
  check (codigo / 10000 = intermediaria / 100)
);
alter table public.licitacao_regioes_intermediarias enable row level security;
revoke all on public.licitacao_regioes_intermediarias from anon, authenticated;
grant select on public.licitacao_regioes_intermediarias to authenticated, service_role;
drop policy if exists leitura_gestao on public.licitacao_regioes_intermediarias;
create policy leitura_gestao on public.licitacao_regioes_intermediarias for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));
alter table public.licitacao_regioes_imediatas enable row level security;
revoke all on public.licitacao_regioes_imediatas from anon, authenticated;
grant select on public.licitacao_regioes_imediatas to authenticated, service_role;
drop policy if exists leitura_gestao on public.licitacao_regioes_imediatas;
create policy leitura_gestao on public.licitacao_regioes_imediatas for select to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin','gestor')));
insert into public.licitacao_regioes_intermediarias (codigo,nome) values
  (3301, 'Rio de Janeiro'),
  (3302, 'Volta Redonda - Barra Mansa'),
  (3303, 'Petrópolis'),
  (3304, 'Campos dos Goytacazes'),
  (3305, 'Macaé - Rio das Ostras - Cabo Frio')
on conflict (codigo) do update set nome=excluded.nome;
insert into public.licitacao_regioes_imediatas (codigo,nome,intermediaria) values
  (330001, 'Rio de Janeiro', 3301),
  (330002, 'Angra dos Reis', 3301),
  (330003, 'Rio Bonito', 3301),
  (330004, 'Volta Redonda - Barra Mansa', 3302),
  (330005, 'Resende', 3302),
  (330006, 'Valença', 3302),
  (330007, 'Petrópolis', 3303),
  (330008, 'Nova Friburgo', 3303),
  (330009, 'Três Rios - Paraíba do Sul', 3303),
  (330010, 'Campos dos Goytacazes', 3304),
  (330011, 'Itaperuna', 3304),
  (330012, 'Santo Antônio de Pádua', 3304),
  (330013, 'Cabo Frio', 3305),
  (330014, 'Macaé - Rio das Ostras', 3305)
on conflict (codigo) do update set nome=excluded.nome, intermediaria=excluded.intermediaria;

alter table public.licitacao_municipios add column if not exists regiao_imediata integer
  references public.licitacao_regioes_imediatas(codigo) check (regiao_imediata / 10000 = codigo_uf);
update public.licitacao_municipios m set regiao_imediata=v.imediata
from (values
  (3300100, 330002),
  (3300159, 330012),
  (3300209, 330013),
  (3300225, 330007),
  (3300233, 330013),
  (3300258, 330013),
  (3300308, 330004),
  (3300407, 330004),
  (3300456, 330001),
  (3300506, 330008),
  (3300605, 330011),
  (3300704, 330013),
  (3300803, 330003),
  (3300902, 330012),
  (3300936, 330014),
  (3300951, 330009),
  (3301009, 330010),
  (3301108, 330008),
  (3301157, 330010),
  (3301207, 330008),
  (3301306, 330014),
  (3301405, 330014),
  (3301504, 330008),
  (3301603, 330008),
  (3301702, 330001),
  (3301801, 330004),
  (3301850, 330001),
  (3301876, 330013),
  (3301900, 330001),
  (3302007, 330001),
  (3302056, 330010),
  (3302106, 330012),
  (3302205, 330011),
  (3302254, 330005),
  (3302270, 330001),
  (3302304, 330011),
  (3302403, 330014),
  (3302452, 330008),
  (3302502, 330001),
  (3302601, 330001),
  (3302700, 330001),
  (3302809, 330004),
  (3302858, 330001),
  (3302908, 330006),
  (3303005, 330012),
  (3303104, 330011),
  (3303203, 330001),
  (3303302, 330001),
  (3303401, 330008),
  (3303500, 330001),
  (3303609, 330001),
  (3303708, 330009),
  (3303807, 330002),
  (3303856, 330006),
  (3303906, 330007),
  (3303955, 330004),
  (3304003, 330004),
  (3304102, 330011),
  (3304110, 330005),
  (3304128, 330005),
  (3304144, 330001),
  (3304151, 330014),
  (3304201, 330005),
  (3304300, 330003),
  (3304409, 330004),
  (3304508, 330006),
  (3304524, 330014),
  (3304557, 330001),
  (3304607, 330008),
  (3304706, 330012),
  (3304755, 330010),
  (3304805, 330010),
  (3304904, 330001),
  (3305000, 330010),
  (3305109, 330001),
  (3305133, 330011),
  (3305158, 330007),
  (3305208, 330013),
  (3305307, 330008),
  (3305406, 330009),
  (3305505, 330001),
  (3305554, 330001),
  (3305604, 330003),
  (3305703, 330008),
  (3305752, 330001),
  (3305802, 330007),
  (3305901, 330008),
  (3306008, 330009),
  (3306107, 330006),
  (3306156, 330011),
  (3306206, 330006),
  (3306305, 330004)
) as v(municipio,imediata)
where m.codigo_ibge=v.municipio and m.regiao_imediata is distinct from v.imediata;
commit;
