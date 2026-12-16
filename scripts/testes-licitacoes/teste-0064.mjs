// Teste da 0064 (2.050 · filtro por situação interna: fora de Minhas licitações, fase da etapa ou resultado).
// A tabela licitacoes é anterior às migrações; é montada como no teste da 0051.
// Uso: node teste-0064.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { MIGRACOES_BASE, ADMIN, SEM_PERFIL, carregarTs, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const FUNCIONARIO = '00000000-0000-0000-0000-000000000004'
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql', '0041_licitacao_eventos.sql'])
await db.exec(`
  insert into auth.users values ('${FUNCIONARIO}', 'f@x');
  insert into public.profiles values ('${FUNCIONARIO}', 'funcionario');
  create function public.is_staff() returns boolean language sql stable security definer set search_path = '' as
    $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','gestor','funcionario')) $$;
  grant execute on function public.is_staff() to authenticated;
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), user_id uuid, titulo text not null,
    orgao text, local text, valor_estimado numeric, data_entrega date, data_disputa date, hora_disputa text,
    status text not null default 'analise' check (status in ('analise','preparacao','enviada','ganhou','perdeu')),
    modalidade text, processo text, lote text, plataforma text, responsavel text, observacoes text,
    created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated;
  create policy equipe_tudo on public.licitacoes for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));`)
for (const m of ['0043_licitacoes_resultado.sql', '0044_licitacao_vinculo_oportunidade.sql', '0046_licitacao_filtros_completos.sql',
  '0049_licitacao_mapa.sql', '0050_licitacao_sede_raio.sql', '0051_licitacao_etapas_kanban.sql', '0063_licitacao_filtro_alteracoes.sql']) {
  await db.exec(migracao(repo, m))
}

// Oportunidades: livre (fora), e uma por situação em Minhas licitações.
const SITUACAO = { livre: null, nova: 'nova', analise: 'analise_tecnica', orc: 'orcamento', disputa: 'em_recurso', ganha: 'vencida', perdida: 'perdida', descartada: 'descartada' }
for (const [id, etapa] of Object.entries(SITUACAO)) {
  await db.query(`insert into public.licitacao_versoes_fonte(fonte,identificador,observada_em,dados) values ('PNCP',$1,'2026-12-10T10:00:00Z',$2)`,
    [id, { id, objeto: (id === 'orc' ? 'Reforma ' : 'Serviço ') + id, municipio: 'X', modalidade: 'PREGÃO', publicada: '2026-12-01' }])
  if (etapa) await db.query(`insert into public.licitacoes (titulo, etapa, oportunidade_chave) values ($1, $2, $3)`, ['Cadastro ' + id, etapa, id])
}
// Um cadastro manual (sem oportunidade) não muda nada.
await db.query(`insert into public.licitacoes (titulo, etapa) values ('Manual', 'em_disputa')`)

const chaves = async (filtro, usuario = ADMIN) => (await comoUsuario(db, usuario, 'authenticated',
  () => db.query('select chave from public.licitacao_oportunidades_filtradas($1) order by chave', [filtro]))).rows.map(r => r.chave)
const erro = async filtro => { try { await chaves(filtro); return null } catch (e) { return [e.code, e.message] } }
const ANTIGOS = [{}, { termos: ['reforma'] }, { alteracoesDias: 30 }, { raioKm: 1000 }]
const antes = []; for (const f of ANTIGOS) antes.push(await chaves(f))
assert.equal(antes[0].length, 8)
assert.equal((await erro({ interno: ['fora'] }))?.[0], '22023')   // antes da 0064: chave desconhecida

const subir = () => db.exec(migracao(repo, '0064_licitacao_filtro_interno.sql'))
await subir(); await subir()
for (const [i, f] of ANTIGOS.entries()) assert.deepEqual(await chaves(f), antes[i], JSON.stringify(f))
console.log('aplicação repetível; filtros antigos devolvem o mesmo que antes')

assert.deepEqual(await chaves({ interno: ['fora'] }), ['livre'])
assert.deepEqual(await chaves({ interno: ['entrada'] }), ['nova'])
assert.deepEqual(await chaves({ interno: ['analise'] }), ['analise'])
assert.deepEqual(await chaves({ interno: ['preparacao'] }), ['orc'])
assert.deepEqual(await chaves({ interno: ['disputa'] }), ['disputa'])
assert.deepEqual(await chaves({ interno: ['vencida'] }), ['ganha'])
assert.deepEqual(await chaves({ interno: ['perdida'] }), ['perdida'])
assert.deepEqual(await chaves({ interno: ['descartada'] }), ['descartada'])
assert.deepEqual(await chaves({ interno: ['fora', 'descartada'] }), ['descartada', 'livre'])
assert.deepEqual(await chaves({ interno: ['entrada', 'analise', 'preparacao', 'disputa'] }), ['analise', 'disputa', 'nova', 'orc'])
assert.deepEqual(await chaves({ interno: ['preparacao'], termos: ['reforma'] }), ['orc'])
assert.deepEqual(await chaves({ interno: ['preparacao'], termos: ['serviço'] }), [])
console.log('fora, cada fase e cada resultado; vários juntos; combina com os outros filtros')

// Mover no Kanban muda o resultado na hora; desligar a oportunidade a devolve para "fora".
await db.query(`update public.licitacoes set etapa = 'proposta_enviada' where oportunidade_chave = 'orc'`)
assert.deepEqual(await chaves({ interno: ['preparacao'] }), [])
assert.deepEqual(await chaves({ interno: ['disputa'] }), ['disputa', 'orc'])
await db.query(`update public.licitacoes set oportunidade_chave = null where oportunidade_chave = 'perdida'`)
assert.deepEqual(await chaves({ interno: ['fora'] }), ['livre', 'perdida'])
console.log('segue a etapa atual do Kanban e a ligação com a oportunidade')

// Toda etapa da 0051 cai numa opção do filtro, com a mesma fase da tela (licitacaoKanban.ts).
const K = await carregarTs(repo)('src/lib/licitacaoKanban.ts')
const F = await carregarTs(repo)('src/lib/licitacaoFiltros.ts')
for (const e of K.ETAPAS) {
  await db.query(`update public.licitacoes set etapa = $1, oportunidade_chave = 'nova' where titulo = 'Cadastro nova'`, [e.id])
  const esperado = e.fase === 'resultado' ? e.id : e.fase
  assert.equal(K.situacaoInternaDaEtapa(e.id), esperado, e.id)
  assert.ok((await chaves({ interno: [esperado] })).includes('nova'), e.id)
}
console.log(`as ${K.ETAPAS.length} etapas caem na mesma opção no banco e na tela`)

for (const f of [{ interno: [] }, { interno: ['analise_tecnica'] }, { interno: 'fora' }, { interno: [1] }, { interno: ['Fora'] }]) {
  assert.equal((await erro(f))?.[0], '22023', JSON.stringify(f))
}
console.log('valores inválidos recusados com 22023')

assert.deepEqual(await chaves({ interno: ['fora'] }, SEM_PERFIL), [])
console.log('sem perfil não vê nada')

const descer = () => db.exec(migracao(repo, '0064_licitacao_filtro_interno.down.sql'))
await descer(); await descer()
for (const [i, f] of ANTIGOS.entries()) assert.deepEqual(await chaves(f), antes[i], JSON.stringify(f))
assert.match((await erro({ interno: ['fora'] }))?.[1] ?? '', /chave desconhecida/)
await subir()
assert.deepEqual(await chaves({ interno: ['fora'] }), ['livre', 'perdida'])
console.log('down repetível volta à 0063; reaplicação devolve o filtro')

// Tela: URL, objeto do banco e rótulos.
const ler = q => F.lerFiltro(new URLSearchParams(q))
assert.deepEqual(ler('interno=fora,xx,disputa,fora'), { interno: ['fora', 'disputa'] })
assert.deepEqual(ler('interno=analise&interno=vencida'), { interno: ['analise', 'vencida'] })
assert.deepEqual(ler('interno=toString'), {})
const f = ler('busca=reforma&interno=fora,descartada')
assert.deepEqual(F.lerFiltro(F.filtroParaParams(f)), f)
assert.deepEqual(F.filtroParaBanco(f), { termos: ['reforma'], interno: ['fora', 'descartada'] })
const rotulo = q => F.descreverFiltro(ler(q)).find(r => /Minhas licitações/.test(r))
assert.equal(rotulo('interno=fora'), 'Ainda não levadas para Minhas licitações')
assert.equal(rotulo('interno=analise,disputa'), 'Em Minhas licitações: em análise ou em disputa')
assert.equal(rotulo('interno=fora,descartada'), 'Ainda não levadas para Minhas licitações ou descartadas')
console.log('tela: URL lida e gravada, objeto do banco e rótulos legíveis')

console.log('OK — todos os testes passaram')
