// Teste do 2.090 (avisos de oportunidade nova e prazo próximo): regras puras e o robô inteiro contra o banco
// em PGlite com as migrações reais (filtro comum, Minhas licitações, 0068 e 0070), como service_role.
// Uso: node teste-alertas.mjs C:/Projetos/TyronGestão   (pasta com PGlite)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MIGRACOES_BASE, ADMIN, carregarTs, criarBanco, comoUsuario, migracao } from './apoio.mjs'

const repo = process.argv[2]
const ts = carregarTs(repo)
const A = await ts('src/lib/licitacaoAlertas.ts')
const G = await ts('src/lib/licitacaoGerarAlertas.ts')

// ── Regras puras ────────────────────────────────────────────────────────────
const AGORA = new Date('2026-12-15T09:00:00-03:00')
const h = n => new Date(AGORA.getTime() + n * 3_600_000).toISOString()
assert.equal(A.idLote(['b', 'a', 'a']), A.idLote(['a', 'b']))
assert.notEqual(A.idLote(['a', 'b']), A.idLote(['a', 'c']))
assert.equal(A.faixaPrazo(h(1), AGORA), '2'); assert.equal(A.faixaPrazo(h(48), AGORA), '2')
assert.equal(A.faixaPrazo(h(49), AGORA), '7'); assert.equal(A.faixaPrazo(h(168), AGORA), '7')
assert.equal(A.faixaPrazo(h(169), AGORA), null); assert.equal(A.faixaPrazo(h(-1), AGORA), null); assert.equal(A.faixaPrazo(h(0), AGORA), null)
assert.equal(A.quandoPrazo('2026-12-15T14:30:00-03:00', AGORA), 'hoje às 14:30')
assert.equal(A.quandoPrazo('2026-12-16T00:30:00-03:00', AGORA), 'amanhã às 00:30')
assert.equal(A.quandoPrazo('2026-12-20T10:00:00-03:00', AGORA), 'em 5 dias (20/12 às 10:00)')
assert.equal(A.quandoPrazo(A.fimDoDia('2026-12-16'), AGORA, true), 'amanhã')
assert.equal(A.quandoPrazo(A.fimDoDia('2026-12-19'), AGORA, true), 'em 4 dias (19/12)')
assert.equal(A.fimDoDia('2026-12-16'), '2026-12-17T02:59:59.000Z')
assert.deepEqual(A.ETAPAS_ANTES_DO_ENVIO, ['nova', 'favoritada', 'em_analise', 'aguardando_decisao', 'analise_tecnica', 'analise_financeira', 'documentacao', 'orcamento', 'proposta_preparada'])
assert.equal(A.resumoNovas([], AGORA), null)
const op = (chave, horas, objeto = 'Reforma ' + chave, extra = {}) => ({ chave, objeto, orgao: 'Prefeitura', localidade: 'Niterói', encerramento_em: '2026-12-30T13:00:00Z', primeira_observacao: h(horas), ...extra })
let r = A.resumoNovas([op('P-1', -2)], AGORA)
assert.equal(r.titulo, '1 oportunidade nova de engenharia com prazo aberto')
assert.equal(r.link, '/admin/licitacao/monitoramento/oportunidade?chave=P-1'); assert.equal(r.chave, 'P-1'); assert.equal(r.usuarios, null)
assert.equal(r.texto, 'Chegaram hoje:\n• Reforma P-1 (Niterói, prazo 30/12)')
const sete = Array.from({ length: 7 }, (_, i) => op(`P-${i}`, -(i + 1) * 10, i === 0 ? '  Obra   com\nespaços ' + 'x'.repeat(200) : undefined))
r = A.resumoNovas(sete, AGORA)
assert.equal(r.titulo, '7 oportunidades novas de engenharia com prazo aberto'); assert.equal(r.chave, null)
assert.match(r.texto, /^Chegaram desde 12\/12:\n• Obra com espaços x+…/); assert.match(r.texto, /\ne mais 2\.$/)
assert.equal(r.texto.split('\n').filter(l => l.startsWith('•')).length, 5)
assert.match(r.link, /^\/admin\/licitacao\/monitoramento\?.*abertas=1/); assert.match(r.link, /novas=3/)
assert.equal(A.resumoNovas([...sete].reverse(), AGORA).evento, r.evento, 'o mesmo lote, o mesmo evento')
console.log('regras: faixas de 48 h e 7 dias, "hoje/amanhã/em N dias" em Brasília, resumo com 5 nomes e link, mesmo lote = mesmo evento')

const U1 = 'u1', U2 = 'u2'
const L = (id, etapa, chave = null, data = null) => ({ id, titulo: 'Licitação ' + id, etapa, oportunidade_chave: chave, data_entrega: data })
const avisos = A.avisosPrazo(
  [op('F', -500, 'Pavimentação', { encerramento_em: h(30) }), op('G', -500, 'Drenagem', { encerramento_em: h(100) }),
   op('E', -500, 'Enviada', { encerramento_em: h(30) }), op('S', -500, null, { encerramento_em: h(30) })],
  [{ usuario_id: U2, chave: 'F' }, { usuario_id: U1, chave: 'F' }, { usuario_id: U1, chave: 'G' }, { usuario_id: U1, chave: 'fora' }, { usuario_id: U2, chave: 'S' }],
  [L('l-g', 'orcamento', 'G'), L('l-e', 'proposta_enviada', 'E'), L('l-m', 'documentacao', null, '2026-12-16'),
   L('l-v', 'vencida', null, '2026-12-16'), L('l-x', 'em_analise', 'sem-prazo-na-janela', '2026-12-16'), L('l-n', 'nova', null, null)], AGORA)
assert.deepEqual(avisos.map(a => [a.evento, a.usuarios]), [
  [`prazo:F:${h(30)}:2`, [U1, U2]],
  [`prazo:G:${h(100)}:7`, null],
  ['prazo:lic:l-m:2026-12-16:2', null],
  [`prazo:S:${h(30)}:2`, [U2]],
])
const [f, g, m, s] = avisos
assert.equal(f.titulo, 'Prazo amanhã às 15:00: Pavimentação'); assert.equal(f.link, '/admin/licitacao/monitoramento/oportunidade?chave=F')
assert.equal(f.texto, 'Propostas até 16/12 às 15:00 · Prefeitura · Niterói.\nNas suas favoritas.')
assert.equal(g.titulo, 'Prazo em 4 dias (19/12 às 13:00): Drenagem'); assert.equal(g.link, '/admin/licitacao/l-g'); assert.equal(g.licitacao, 'l-g')
assert.match(g.texto, /\nEm Minhas licitações \(Elaboração de orçamento\)\.$/)
assert.equal(m.titulo, 'Entrega amanhã: Licitação l-m'); assert.equal(m.link, '/admin/licitacao/l-m')
assert.equal(s.titulo, 'Prazo amanhã às 15:00: S', 'sem objeto, a chave')
console.log('prazos: favorita só a quem favoritou; em Minhas licitações para toda a gestão e uma vez só; enviada, vencida e fora da janela sem aviso; entrega cadastrada à mão')

// 2.091 · alterações
const ev = (id, chave, tipo, ocorrido, mudancas = [{ campo: 'situacao', anterior: 'Divulgada no PNCP', novo: 'Suspensa' }]) =>
  ({ id, chave, tipo, mudancas, ocorrido_em: ocorrido, objeto: 'Obra ' + chave, orgao: 'Prefeitura', localidade: 'Maricá' })
const antes = h(-24 * 10), ocorreu = h(-24 * 3)
const alt = A.avisosAlteracao([
  ev(1, 'A', 'suspensão', ocorreu),
  ev(2, 'A', 'suspensão', h(-24 * 3 + 1)),                                         // o mesmo ato pela outra fonte, no mesmo dia
  ev(3, 'B', 'retificação', ocorreu, [{ campo: 'prazo', anterior: '2026-12-20T10:00:00', novo: '2027-01-08T10:00:00' }, { campo: 'valor', anterior: 1000, novo: 1500.5 }]),
  ev(4, 'C', 'revogação', ocorreu), ev(5, 'D', 'anulação', ocorreu), ev(6, 'Z', 'reabertura', ocorreu),
], [
  { usuario_id: U1, chave: 'A', criado_em: antes }, { usuario_id: U2, chave: 'A', criado_em: h(-1) },   // U2 favoritou depois: já viu
  { usuario_id: U2, chave: 'B', criado_em: antes }, { usuario_id: U1, chave: 'D', criado_em: h(-24 * 3 + 20) },  // dentro do dia de folga
], [
  L('l-b', 'em_disputa', 'B'), L('l-c', 'perdida', 'C'), { ...L('l-z', 'orcamento', 'Z'), created_at: h(-1) },
])
assert.deepEqual(alt.map(a => [a.evento, a.usuarios]), [
  [`alteracao:A:suspensão:${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date(ocorreu))}`, [U1]],
  [`alteracao:B:retificação:${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date(ocorreu))}`, null],
  [`alteracao:D:anulação:${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date(ocorreu))}`, [U1]],
])
const [aA, aB] = alt
assert.equal(aA.titulo, 'Suspensa: Obra A'); assert.equal(aA.tipo, 'alteracao')
assert.equal(aA.texto, 'Situação: Divulgada no PNCP → Suspensa\nPublicada em 12/12 · Prefeitura · Maricá.\nNas suas favoritas.')
assert.equal(aA.link, '/admin/licitacao/monitoramento/oportunidade?chave=A&aba=historico')
assert.equal(aB.titulo, 'Retificada: Obra B'); assert.equal(aB.licitacao, 'l-b')
assert.equal(aB.texto.replace(/\u00a0/g, ' '), 'Prazo de propostas: 20/12/2026, 10:00 → 08/01/2027, 10:00\nValor estimado: R$ 1.000,00 → R$ 1.500,50\nPublicada em 12/12 · Prefeitura · Maricá.\nEm Minhas licitações (Em disputa).')
console.log('alterações: favorita a quem favoritou antes; em Minhas licitações em qualquer etapa até perder ou descartar, para toda a gestão; mesmo ato pelas duas fontes, um aviso; quem passou a acompanhar depois não recebe')

// 2.092 · resultado e documento a vencer
const G1 = 'g1', G2 = 'g2', G3 = 'g3'
const mov = (id, lic, para, autor, motivo = null, de = 'em_disputa') => ({ id, licitacao_id: lic, de, para, motivo, autor, em: '2026-12-14T15:00:00Z' })
const res2 = A.avisosResultado([
  mov(10, 'l-w', 'vencida', G1), mov(11, 'l-p', 'perdida', null, '  Preço   acima do vencedor '), mov(12, 'l-d', 'vencida', G1),
  mov(14, 'l-w', 'perdida', G2),               // perdida e depois corrigida para vencida: só a vencida
], [
  { ...L('l-w', 'vencida'), orgao: 'Prefeitura de Maricá', valor_contratado: '1234567.8' },
  { ...L('l-p', 'perdida'), valor_proposta: 99000 },
  L('l-d', 'em_analise'),                      // marcada como vencida por engano e voltou: nada
  L('l-s', 'vencida'),
], [G1, G2])
assert.deepEqual(res2.map(a => [a.evento, a.usuarios]), [['resultado:10', [G2]], ['resultado:11', null]], 'quem marcou não recebe; sem autor, toda a gestão; resultado desfeito, nada')
const [rw, rp] = res2
assert.equal(rw.titulo, 'Ganhamos: Licitação l-w'); assert.equal(rw.tipo, 'resultado'); assert.equal(rw.link, '/admin/licitacao/l-w')
assert.equal(rw.texto.replace(/\u00a0/g, ' '), 'Marcada como vencida em 14/12 · Prefeitura de Maricá.\nValor contratado: R$ 1.234.567,80.')
assert.equal(rp.titulo, 'Perdida: Licitação l-p')
assert.equal(rp.texto.replace(/\u00a0/g, ' '), 'Marcada como perdida em 14/12.\nNossa proposta: R$ 99.000,00.\nMotivo: Preço acima do vencedor')
assert.equal(A.avisosResultado([mov(15, 'l-s', 'vencida', G3)], [L('l-s', 'vencida')], [G1, G2]).length, 1, 'autor fora da gestão: todos recebem')
assert.deepEqual(A.avisosResultado([mov(13, 'l-s', 'vencida', G1)], [L('l-s', 'vencida')], [G1]), [], 'só quem marcou na gestão: ninguém a avisar')
assert.deepEqual(A.avisosResultado([mov(16, 'l-s', 'vencida', G1, null, null)], [L('l-s', 'vencida')], [G1, G2]), [], 'cadastrada já vencida: histórico, sem aviso')

assert.equal(A.diasAte('2026-12-15', AGORA), 0); assert.equal(A.diasAte('2026-12-16', AGORA), 1); assert.equal(A.diasAte('2026-12-01', AGORA), -14)
assert.deepEqual([[-1, 0], [0, 0], [7, 0], [8, 0], [30, 0], [31, 0], [60, 60], [61, 60], [67, 60], [68, 60]].map(([d, r]) => A.faixaDocumento(d, r)),
  ['vencido', 'urgente', 'urgente', 'antecedencia', 'antecedencia', null, 'urgente', 'antecedencia', 'antecedencia', null])
const doc = (id, validade, renovar = 0, extra = {}) => ({ id, nome: 'Certidão ' + id, categoria: 'Habilitação', orgao: 'Receita Federal', numero: '123', tem_validade: true, data_validade: validade, dias_renovar: renovar, ...extra })
const ds = A.avisosDocumento([
  doc('a', '2026-10-03', 180),                  // vencida há 73 dias (o documento real de 15/12)
  doc('b', '2026-12-16'), doc('c', '2027-01-10', 10), doc('d', '2027-01-09', 30), doc('e', '2027-03-01'),
  doc('f', null), doc('g', '2026-12-20', 0, { tem_validade: false }), doc('h', '2026-12-25', 0, { numero: null, orgao: '  ' }),
], AGORA)
assert.deepEqual(ds.map(a => a.evento), ['documento:a:2026-10-03:vencido', 'documento:b:2026-12-16:urgente', 'documento:c:2027-01-10:antecedencia',
  'documento:d:2027-01-09:urgente', 'documento:h:2026-12-25:antecedencia'])
const porId = Object.fromEntries(ds.map(a => [a.evento.split(':')[1], a]))
assert.equal(porId.a.titulo, 'Vencido: Certidão a')
assert.equal(porId.a.texto, 'Venceu em 03/10/2026 (há 73 dias). O órgão leva 180 dias para emitir: solicite a renovação já.\nHabilitação · Receita Federal · nº 123')
assert.equal(porId.b.titulo, 'Vence amanhã: Certidão b'); assert.equal(porId.b.texto, 'Vence em 16/12/2026 (amanhã).\nHabilitação · Receita Federal · nº 123')
assert.equal(porId.c.titulo, 'Vence em 26 dias: Certidão c'); assert.match(porId.c.texto, /^Vence em 10\/01\/2027 \(em 26 dias\)\. O órgão leva 10 dias para emitir\.\n/)
assert.equal(porId.d.titulo, 'Sem tempo para renovar: Certidão d')
assert.match(porId.d.texto, /^Vence em 09\/01\/2027 \(em 25 dias\)\. O órgão leva 30 dias para emitir: não há tempo hábil, providencie já\.\n/)
assert.equal(porId.h.texto, 'Vence em 25/12/2026 (em 10 dias).\nHabilitação')
assert.ok(ds.every(a => a.usuarios === null && a.tipo === 'documento' && a.link === '/admin/acervotecnico'))
console.log('resultado: aviso ao resto da gestão, com valor ou motivo; desfeito, nada; documentos: vencido, sem tempo hábil, com antecedência (régua da tela do Acervo), sem validade fora')

// 2.093 · erro e recuperação de fonte
const sf = (fonte, estado, ultima, extra = {}) => ({ fonte, estado, ultima_conclusao: ultima, pendente_desde: null, pendente_erro: null, ...extra })
const ONTEM = '2026-12-14T11:47:50Z'
let fs = A.avisosFonte([
  sf('PNCP', 'em_dia', '2026-12-15T11:03:00Z'), sf('Compras.gov.br', 'sem_coleta', null), sf('TCE-RJ', 'erro', ONTEM, { pendente_erro: '  HTTP 503   no TCE ' }),
], [], AGORA)
assert.deepEqual(fs.map(a => a.evento), [`fonte:TCE-RJ:problema:${ONTEM}`], 'em dia e sem coleta não avisam')
assert.equal(fs[0].titulo, 'Coleta do TCE-RJ com erro'); assert.equal(fs[0].usuarios, null); assert.equal(fs[0].link, '/admin/licitacao/monitoramento/fontes')
assert.equal(fs[0].texto, 'Última coleta concluída em 14/12 às 08:47 (há 24 h).\nErro: HTTP 503 no TCE\nEnquanto isso, oportunidades novas e alterações dessa fonte podem faltar na Central.')
// O mesmo incidente com outro estado no dia seguinte: o mesmo evento (o banco não repete).
assert.equal(A.avisosFonte([sf('TCE-RJ', 'atrasada', ONTEM)], [], AGORA)[0].evento, fs[0].evento)
assert.match(A.avisosFonte([sf('TCE-RJ', 'atrasada', ONTEM)], [], AGORA)[0].texto, /não concluiu no prazo de 26 horas/)
assert.match(A.avisosFonte([sf('TCE-RJ', 'parada', ONTEM, { pendente_desde: '2026-12-15T11:01:00Z' })], [], AGORA)[0].texto, /Começou em 15\/12 às 08:01 e parou sem registrar erro\./)
assert.equal(A.avisosFonte([sf('PNCP', 'erro', null)], [], AGORA)[0].evento, 'fonte:PNCP:problema:nunca')
// Recuperação: nova conclusão depois do incidente avisado; uma vez; incidentes antigos não.
const HOJE = '2026-12-15T11:50:00Z', avisado = [`fonte:TCE-RJ:problema:${ONTEM}`, 'fonte:TCE-RJ:problema:2026-12-01T11:00:00Z', 'fonte:TCE-RJ:recuperada:2026-12-01T11:00:00Z']
fs = A.avisosFonte([sf('TCE-RJ', 'em_dia', HOJE)], avisado, AGORA)
assert.deepEqual(fs.map(a => a.evento), [`fonte:TCE-RJ:recuperada:${ONTEM}`])
assert.equal(fs[0].titulo, 'Coleta do TCE-RJ voltou a funcionar')
assert.equal(fs[0].texto, 'Concluída em 15/12 às 08:50; a anterior tinha sido em 14/12 às 08:47.\nConfira na tela de Fontes se algum dia ficou sem coleta.')
assert.deepEqual(A.avisosFonte([sf('TCE-RJ', 'em_dia', HOJE)], [...avisado, `fonte:TCE-RJ:recuperada:${ONTEM}`], AGORA), [], 'recuperação uma vez')
assert.deepEqual(A.avisosFonte([sf('TCE-RJ', 'em_andamento', ONTEM)], avisado, AGORA), [], 'sem conclusão nova, ainda não recuperou')
assert.deepEqual(A.avisosFonte([sf('PNCP', 'em_dia', HOJE)], avisado, AGORA), [], 'o incidente de outra fonte não conta')
assert.equal(A.avisosFonte([sf('PNCP', 'em_dia', HOJE)], ['fonte:PNCP:problema:nunca'], AGORA)[0].texto.split('\n')[0], 'Concluída em 15/12 às 08:50.')
console.log('fontes: um aviso por incidente (erro, parada ou atrasada), mesmo mudando de estado; recuperação uma vez, com a conclusão anterior; em dia e sem coleta sem aviso')

// ── O robô contra o banco ───────────────────────────────────────────────────
const GESTOR = '00000000-0000-0000-0000-000000000003', FUNC = '00000000-0000-0000-0000-000000000004'
const db = await criarBanco(repo, [...MIGRACOES_BASE, '0031_licitacao_oportunidades.sql', '0032_licitacao_campos_oficiais.sql',
  '0033_pncp_executor_monitor.sql', '0034_licitacao_favoritos_preferencias.sql', '0035_licitacao_filtro_comum.sql',
  '0036_licitacao_coletas_contagens.sql', '0037_licitacao_validacao_ajustes.sql', '0038_licitacao_coletas_situacao.sql',
  '0039_licitacao_sincronizacao_manual.sql', '0040_licitacao_coletas_ignorados.sql', '0041_licitacao_eventos.sql'])
await db.exec(`
  insert into auth.users values ('${GESTOR}', 'g@x'), ('${FUNC}', 'f@x');
  insert into public.profiles values ('${GESTOR}', 'gestor'), ('${FUNC}', 'funcionario');
  create function public.is_staff() returns boolean language sql stable security definer set search_path = '' as
    $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','gestor','funcionario')) $$;
  grant execute on function public.is_staff() to authenticated;
  create table public.licitacoes (id uuid primary key default gen_random_uuid(), user_id uuid, titulo text not null,
    orgao text, local text, valor_estimado numeric, data_entrega date, data_disputa date, hora_disputa text,
    status text not null default 'analise' check (status in ('analise','preparacao','enviada','ganhou','perdeu')),
    modalidade text, processo text, lote text, plataforma text, responsavel text, observacoes text,
    created_at timestamptz not null default now());
  alter table public.licitacoes enable row level security;
  grant select, insert, update, delete on public.licitacoes to authenticated, service_role;
  create policy equipe_tudo on public.licitacoes for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
  -- Acervo técnico: tabela anterior às migrações; só as colunas que o robô lê (validade em texto ISO, como a API devolve).
  create table public.acervo_documentos (id uuid primary key default gen_random_uuid(), nome text, categoria text, orgao text,
    numero text, tem_validade boolean, data_validade text, dias_renovar integer);
  grant select on public.acervo_documentos to service_role;`)
for (const m of ['0043_licitacoes_resultado.sql', '0044_licitacao_vinculo_oportunidade.sql', '0046_licitacao_filtros_completos.sql',
  '0049_licitacao_mapa.sql', '0050_licitacao_sede_raio.sql', '0051_licitacao_etapas_kanban.sql', '0063_licitacao_filtro_alteracoes.sql',
  '0064_licitacao_filtro_interno.sql', '0068_licitacao_notificacoes.sql', '0070_licitacao_novas_anunciadas.sql',
  '0072_licitacao_notificacoes_acervo.sql']) await db.exec(migracao(repo, m))

const oportunidade = (chave, objeto, primeiraHoras, prazoHoras) => db.query(`insert into public.licitacao_oportunidades
  (chave, fontes, dados, atualizada, primeira_observacao, objeto, orgao, localidade, uf, encerramento_em, busca)
  values ($1, array['PNCP'], '{}', now(), now() + make_interval(hours => $3), $2, 'Prefeitura de Teste', 'Niterói', 'RJ',
    case when $4::int is null then null else now() + make_interval(hours => $4::int) end, to_tsvector('portuguese', 'x'))`,
  [chave, objeto, primeiraHoras, prazoHoras])
await oportunidade('N1', 'Reforma da escola municipal', -1, 240)
await oportunidade('N2', 'Obras de drenagem no centro', -72, 240)
await oportunidade('VELHA', 'Reforma antiga', -240, 240)             // vista há 10 dias: não é nova
await oportunidade('PAPEL', 'Aquisição de papel', -1, 240)           // nova, mas fora do recorte de engenharia
await oportunidade('FECHADA', 'Reforma encerrada', -1, -5)           // nova, mas sem prazo aberto
await oportunidade('F1', 'Pavimentação da rua A', -500, 30)
await oportunidade('F2', 'Construção de creche', -500, 120)
await oportunidade('F3', 'Reforma do posto (já enviada)', -500, 120)
await oportunidade('F4', 'Reforma longe', -500, 480)
await oportunidade('F5', 'Reforma vencida', -500, -2)
const fav = (u, c) => db.query(`insert into public.licitacao_favoritos (usuario_id, chave) values ($1, $2)`, [u, c])
await fav(GESTOR, 'F1'); await fav(FUNC, 'F1'); await fav(ADMIN, 'F2'); await fav(GESTOR, 'F2'); await fav(GESTOR, 'F4'); await fav(GESTOR, 'F5')
await db.query(`insert into public.licitacoes (titulo, etapa, oportunidade_chave) values ('Creche', 'orcamento', 'F2'), ('Posto', 'proposta_enviada', 'F3')`)
const amanha = (await db.query(`select ((now() at time zone 'America/Sao_Paulo')::date + 1)::text d`)).rows[0].d
await db.query(`insert into public.licitacoes (titulo, etapa, data_entrega) values ('Cadastro à mão', 'documentacao', $1)`, [amanha])

function clienteServico(db) {
  const rodar = async (sql, params) => { await db.exec('set role service_role'); try { return (await db.query(sql, params)).rows } finally { await db.exec('reset role') } }
  const erro = e => ({ data: null, error: { message: e.message, code: e.code } })
  const montar = origem => {
    const f = []; let cols = '*', lim = null
    const where = n => f.length ? ' where ' + f.map(([c, o]) => o === 'is null' ? `${c} is null` : `${c} ${o}${o === '= any' ? `($${++n})` : ` $${++n}`}`).join(' and ') : ''
    const params = () => f.filter(([, o]) => o !== 'is null').map(([, , v]) => v)
    const q = {
      select(c) { cols = c ?? '*'; return q }, limit(n) { lim = n; return q },
      eq(c, v) { f.push([c, '=', v]); return q }, in(c, v) { f.push([c, '= any', v]); return q },
      gt(c, v) { f.push([c, '>', v]); return q }, lte(c, v) { f.push([c, '<=', v]); return q }, lt(c, v) { f.push([c, '<', v]); return q },
      is(c) { f.push([c, 'is null']); return q },
      async executar() {
        try {
          if (origem.delete) { await rodar(`delete from public.${origem.tabela}${where(0)}`, params()); return { data: null, error: null } }
          if (origem.upsert) {
            for (const linha of origem.upsert) {
              const k = Object.keys(linha)
              await rodar(`insert into public.${origem.tabela}(${k}) values(${k.map((_, i) => '$' + (i + 1))}) on conflict (${origem.opcoes.onConflict}) do nothing`, Object.values(linha))
            }
            return { data: null, error: null }
          }
          if (origem.rpc) {
            const k = Object.keys(origem.args)
            const chamada = `public.${origem.rpc}(${k.map((c, i) => `${c} => $${i + 1}`)})`
            const vals = k.map(c => origem.args[c] !== null && typeof origem.args[c] === 'object' && !Array.isArray(origem.args[c]) ? JSON.stringify(origem.args[c]) : origem.args[c])
            const conjunto = (await db.query(`select bool_or(proretset) c from pg_proc where proname = $1`, [origem.rpc])).rows[0].c
            if (!conjunto) return { data: (await rodar(`select ${chamada} r`, vals))[0].r, error: null }
            const linhas = await rodar(`select ${cols} from ${chamada}${where(k.length)}${lim ? ` limit ${lim}` : ''}`, [...vals, ...params()])
            // Conjunto de um valor só (setof uuid): a API devolve a lista dos valores, não objetos.
            const escalar = linhas.length && Object.keys(linhas[0]).length === 1 && Object.keys(linhas[0])[0] === origem.rpc
            return { data: escalar ? linhas.map(x => x[origem.rpc]) : linhas, error: null }
          }
          return { data: await rodar(`select ${cols} from public.${origem.tabela}${where(0)}${lim ? ` limit ${lim}` : ''}`, params()), error: null }
        } catch (e) { return erro(e) }
      },
      then(ok, nao) { return q.executar().then(ok, nao) },
    }
    return q
  }
  return {
    rpc: (nome, args = {}) => montar({ rpc: nome, args }),
    from: tabela => ({
      select: c => montar({ tabela }).select(c),
      upsert: (linhas, opcoes) => montar({ tabela, upsert: linhas, opcoes }),
      delete: () => montar({ tabela, delete: true }),
    }),
  }
}
const servico = clienteServico(db)
const recebidas = async u => (await comoUsuario(db, u, 'authenticated', () => db.query(
  'select tipo, titulo, texto, link, chave from public.licitacao_notificacoes order by tipo, titulo'))).rows

let res = await G.gerarAlertas(servico)
assert.deepEqual(res.falhas, [])
// Primeira rodada (registro vazio): N2, vista há 3 dias, fica registrada sem aviso; só N1 (1 hora) entra no resumo.
assert.deepEqual([res.novas, res.registradas], [1, 1], 'N1 avisada, N2 registrada (VELHA, PAPEL e FECHADA fora)')
// Prazos: F1 (favorita do gestor, 30 h), F2 (em Minhas licitações, 5 dias, para toda a gestão), entrega cadastrada amanhã.
assert.equal(res.prazos, 3)
const doGestor = await recebidas(GESTOR), doAdmin = await recebidas(ADMIN)
assert.deepEqual(doGestor.map(n => n.titulo), [
  '1 oportunidade nova de engenharia com prazo aberto', 'Entrega amanhã: Cadastro à mão',
  doGestor[2].titulo, doGestor[3].titulo])
assert.match(doGestor[2].titulo, /^Prazo (amanhã às \d\d:\d\d|em 2 dias \(.+\)): Pavimentação da rua A$/, '30 horas: amanhã ou depois, conforme a hora do teste')
assert.match(doGestor[3].titulo, /^Prazo em 5 dias \(.+\): Construção de creche$/)
assert.match(doGestor[0].texto, /^Chegaram (hoje|desde \d\d\/\d\d):\n• Reforma da escola municipal \(Niterói, prazo \d\d\/\d\d\)$/)
assert.equal(doGestor[0].link, '/admin/licitacao/monitoramento/oportunidade?chave=N1')
assert.match(doGestor[3].link, /^\/admin\/licitacao\/[0-9a-f-]{36}$/, 'em Minhas licitações, o link vai para o cadastro')
assert.deepEqual(doAdmin.map(n => n.titulo).filter(t => !/Pavimentação/.test(t)).length, 3)
assert.ok(!doAdmin.some(n => /Pavimentação/.test(n.titulo)), 'a favorita do gestor não vai para o admin')
assert.deepEqual(await recebidas(FUNC), [], 'funcionário não recebe, mesmo com favorita')
assert.equal(res.entregues, 2 + 1 + 2 + 2, 'novas (2 pessoas), F1 (gestor), F2 (2), entrega (2)')
assert.deepEqual((await db.query(`select chave from public.licitacao_novas_anunciadas order by chave`)).rows.map(x => x.chave), ['N1', 'N2'])
console.log('robô: na primeira rodada, só as novas das últimas 24 h; prazos das favoritas, de Minhas licitações e da entrega cadastrada; funcionário fora')

// Registro com mais de 60 dias é apagado; registro já existente desliga a regra da primeira rodada.
await db.query(`insert into public.licitacao_novas_anunciadas (chave, anunciada_em) values ('MUITO-ANTIGA', now() - interval '90 days')`)
await oportunidade('N4', 'Saneamento: obras de esgoto', -50, 240)   // vista há 50 h, depois da primeira rodada: entra no resumo
res = await G.gerarAlertas(servico)
assert.deepEqual([res.novas, res.registradas, res.entregues], [1, 0, 2])
assert.equal(Number((await db.query(`select count(*) n from public.licitacao_novas_anunciadas where chave = 'MUITO-ANTIGA'`)).rows[0].n), 0, 'registro antigo apagado')
console.log('depois da primeira rodada, a janela de 7 dias vale inteira; registro com mais de 60 dias apagado')

// Rodar de novo (a outra coleta do dia, ou a mesma repetida) não repete nada.
res = await G.gerarAlertas(servico)
assert.deepEqual([res.novas, res.registradas, res.prazos, res.entregues, res.falhas], [0, 0, 3, 0, []])
// Uma nova chega depois: um resumo só com ela, que leva direto à oportunidade.
await oportunidade('N3', 'Manutenção predial do fórum', 0, 300)
res = await G.gerarAlertas(servico)
assert.deepEqual([res.novas, res.entregues], [1, 2])
const n3 = (await recebidas(GESTOR)).find(n => n.chave === 'N3')
assert.equal(n3.titulo, '1 oportunidade nova de engenharia com prazo aberto'); assert.equal(n3.link, '/admin/licitacao/monitoramento/oportunidade?chave=N3')
// Retificação muda o prazo da F1: aviso novo com o prazo novo.
await db.query(`update public.licitacao_oportunidades set encerramento_em = encerramento_em + interval '3 hours' where chave = 'F1'`)
res = await G.gerarAlertas(servico)
assert.equal(res.entregues, 1)
assert.equal((await recebidas(GESTOR)).filter(n => /Pavimentação/.test(n.titulo)).length, 2)
// Três dias e meio depois, a F2 entra na faixa de 2 dias: segundo aviso, para toda a gestão.
res = await G.gerarAlertas(servico, new Date(Date.now() + 3.5 * 86_400_000))
assert.equal((await recebidas(ADMIN)).filter(n => /Construção de creche/.test(n.titulo)).length, 2)
console.log('repetição não duplica; nova depois vira resumo próprio; prazo retificado e a faixa de 2 dias geram aviso novo')

// Alterações vindas da coleta: as versões da fonte geram o evento (0041); o robô avisa quem acompanha.
const versao = (id, observada, dados) => db.query(`insert into public.licitacao_versoes_fonte(fonte, identificador, observada_em, dados) values ('PNCP', $1, $2, $3)`,
  [id, observada, JSON.stringify({ id, objeto: 'Obra de contenção ' + id, prazo: '2027-05-01T10:00:00', valor: 500000, ...dados })])
const ID_S = '12345678000195-1-000101/2026', ID_R = '12345678000195-1-000102/2026', ID_P = '12345678000195-1-000103/2026'
const dias = n => new Date(Date.now() + n * 86_400_000).toISOString()
const fonteBrasilia = n => new Date(Date.now() + n * 86_400_000 - 3 * 3_600_000).toISOString().slice(0, 19)
for (const id of [ID_S, ID_R, ID_P]) await versao(id, dias(-20), { situacaoId: 1, situacao: 'Divulgada no PNCP', atualizadaFonte: fonteBrasilia(-20) })
await versao(ID_S, dias(-1), { situacaoId: 4, situacao: 'Suspensa', atualizadaFonte: fonteBrasilia(-2) })
await versao(ID_R, dias(-1), { situacaoId: 1, situacao: 'Divulgada no PNCP', prazo: '2027-06-01T10:00:00', atualizadaFonte: fonteBrasilia(-2) })
await versao(ID_P, dias(-1), { situacaoId: 2, situacao: 'Revogada', atualizadaFonte: fonteBrasilia(-2) })
const chaveDe = async id => (await db.query(`select chave from public.licitacao_fonte_atual where identificador = $1`, [id])).rows[0].chave
const [CS, CR, CP] = [await chaveDe(ID_S), await chaveDe(ID_R), await chaveDe(ID_P)]
assert.equal(Number((await db.query(`select count(*) n from public.licitacao_eventos`)).rows[0].n), 3)
await db.query(`insert into public.licitacao_favoritos (usuario_id, chave, criado_em) values ($1, $2, now() - interval '10 days'), ($3, $2, now())`, [GESTOR, CS, ADMIN])
await db.query(`insert into public.licitacoes (titulo, etapa, oportunidade_chave) values ('Contenção R', 'em_disputa', $1), ('Contenção P', 'perdida', $2)`, [CR, CP])
await db.query(`update public.licitacoes set created_at = now() - interval '10 days' where titulo like 'Contenção%'`)
res = await G.gerarAlertas(servico)
assert.deepEqual(res.falhas, []); assert.equal(res.alteracoes, 2)
assert.equal(res.entregues, 1 + 2, 'suspensão ao gestor; retificação à gestão; revogação da perdida, nada')
const altGestor = (await recebidas(GESTOR)).filter(n => n.tipo === 'alteracao'), altAdmin = (await recebidas(ADMIN)).filter(n => n.tipo === 'alteracao')
assert.deepEqual(altGestor.map(n => n.titulo), ['Retificada: Obra de contenção ' + ID_R, 'Suspensa: Obra de contenção ' + ID_S])
assert.deepEqual(altAdmin.map(n => n.titulo), ['Retificada: Obra de contenção ' + ID_R], 'o admin favoritou a suspensa depois dela: não recebe')
assert.match(altGestor[0].texto, /^Prazo de propostas: 01\/05\/2027, 10:00 → 01\/06\/2027, 10:00\nPublicada em \d\d\/\d\d · Niterói|^Prazo de propostas: 01\/05\/2027, 10:00 → 01\/06\/2027, 10:00\nPublicada em \d\d\/\d\d/)
assert.match(altGestor[0].texto, /\nEm Minhas licitações \(Em disputa\)\.$/)
assert.equal(altGestor[1].link, `/admin/licitacao/monitoramento/oportunidade?${new URLSearchParams({ chave: CS, aba: 'historico' })}`)
res = await G.gerarAlertas(servico)
assert.deepEqual([res.alteracoes, res.entregues], [2, 0], 'repetir não duplica')
console.log('alterações do banco: evento gerado pelas versões da fonte vira aviso a quem acompanha; perdida e quem favoritou depois ficam fora; repetir não duplica')

// Resultado e documento a vencer pelo robô.
const hojeBr = (await db.query(`select (now() at time zone 'America/Sao_Paulo')::date::text d`)).rows[0].d
const somar = async n => (await db.query(`select ($1::date + $2::int)::text d`, [hojeBr, n])).rows[0].d
await db.query(`insert into public.acervo_documentos (nome, categoria, orgao, numero, tem_validade, data_validade, dias_renovar) values
  ('CND federal', 'Habilitação', 'Receita Federal', '9', true, $1, 180), ('CRF do FGTS', 'Habilitação', 'Caixa', null, true, $2, 0),
  ('Contrato social', 'Societário', null, null, false, null, null), ('Balanço', 'Contábil', null, null, true, $3, 0)`,
  [await somar(-73), await somar(5), await somar(200)])
await comoUsuario(db, GESTOR, 'authenticated', () => db.query(`update public.licitacoes set etapa = 'vencida', valor_contratado = 480000 where titulo = 'Creche'`))
await comoUsuario(db, ADMIN, 'authenticated', () => db.query(`update public.licitacoes set etapa = 'perdida' where titulo = 'Posto'`))
assert.deepEqual((await db.query(`select l.titulo, m.autor from public.licitacao_movimentacoes m join public.licitacoes l on l.id = m.licitacao_id
  where m.de is not null and m.para in ('vencida','perdida') order by l.titulo`)).rows, [{ titulo: 'Creche', autor: GESTOR }, { titulo: 'Posto', autor: ADMIN }], 'a 0051 registra quem moveu')
res = await G.gerarAlertas(servico)
assert.deepEqual(res.falhas, []); assert.deepEqual([res.resultados, res.documentos], [2, 2])
assert.equal(res.entregues, 1 + 1 + 2 * 2, 'vencida ao admin (o gestor marcou); perdida ao gestor (o admin marcou); dois documentos à gestão')
const ultimos = async (u, tipo) => (await recebidas(u)).filter(n => n.tipo === tipo).map(n => n.titulo)
assert.deepEqual(await ultimos(ADMIN, 'resultado'), ['Ganhamos: Creche'])
assert.deepEqual(await ultimos(GESTOR, 'resultado'), ['Perdida: Posto'], 'quem marcou não é avisado; a Contenção P, cadastrada já perdida, não avisa')
assert.deepEqual(await ultimos(GESTOR, 'documento'), ['Vence em 5 dias: CRF do FGTS', 'Vencido: CND federal'])
assert.equal((await recebidas(ADMIN)).find(n => n.tipo === 'documento').link, '/admin/acervotecnico', 'a 0072 aceita o link do Acervo')
res = await G.gerarAlertas(servico)
assert.deepEqual([res.resultados, res.documentos, res.entregues], [2, 2, 0], 'repetir não duplica')
// Documento renovado: validade nova, aviso só quando chegar a faixa de novo.
await db.query(`update public.acervo_documentos set data_validade = $1 where nome = 'CND federal'`, [await somar(365)])
res = await G.gerarAlertas(servico)
assert.deepEqual([res.documentos, res.entregues], [1, 0])
console.log('resultado e documento pelo robô: o resultado vai a quem não marcou; cadastro já com resultado não avisa; documentos vencido e a vencer com link do Acervo; repetir não duplica; renovado sai')

// 0072: a lista da gestão é só do robô; o link externo segue barrado; reverter tira os links do Acervo e reaplicar volta.
await assert.rejects(comoUsuario(db, ADMIN, 'authenticated', () => db.query('select public.licitacao_gestao()')), /permission denied/)
await assert.rejects(db.query(`insert into public.licitacao_notificacoes (usuario_id, tipo, evento, titulo, link) values ($1, 'aviso', 'x', 'x', '/admin/obras')`, [ADMIN]), /link_check/)
await db.exec(migracao(repo, '0072_licitacao_notificacoes_acervo.down.sql'))
assert.equal(Number((await db.query(`select count(*) n from public.licitacao_notificacoes where link like '/admin/acervotecnico%'`)).rows[0].n), 0)
assert.ok(Number((await db.query(`select count(*) n from public.licitacao_notificacoes where tipo = 'documento' and link is null`)).rows[0].n) > 0, 'os avisos ficam, sem link')
await db.exec(migracao(repo, '0072_licitacao_notificacoes_acervo.sql'))
console.log('0072: gestão só para o robô; link fora da Central e do Acervo barrado; reverter e reaplicar conferidos')

// Fonte pelo robô, com a view da tela de Fontes (0038).
await db.query(`insert into public.licitacao_coletas (fonte, referencia, iniciada, atualizada, concluida)
  values ('TCE-RJ', current_date - 2, now() - interval '31 hours', now() - interval '30 hours', now() - interval '30 hours')`)
assert.equal((await db.query(`select estado from public.licitacao_coletas_situacao where fonte = 'TCE-RJ'`)).rows[0].estado, 'atrasada')
res = await G.gerarAlertas(servico)
assert.deepEqual([res.fontes, res.entregues, res.falhas], [1, 2, []], 'atrasada: aviso à gestão (admin e gestor)')
await db.query(`insert into public.licitacao_coletas (fonte, referencia, iniciada, atualizada, erro) values ('TCE-RJ', current_date, now() - interval '2 hours', now() - interval '1 hour', 'HTTP 503')`)
assert.equal((await db.query(`select estado from public.licitacao_coletas_situacao where fonte = 'TCE-RJ'`)).rows[0].estado, 'erro')
res = await G.gerarAlertas(servico)
assert.deepEqual([res.fontes, res.entregues], [1, 0], 'o mesmo incidente com erro: sem aviso novo')
await db.query(`update public.licitacao_coletas set concluida = now(), atualizada = now(), erro = null where referencia = current_date and fonte = 'TCE-RJ'`)
res = await G.gerarAlertas(servico)
assert.deepEqual([res.fontes, res.entregues], [1, 2], 'recuperada: aviso à gestão')
assert.deepEqual(await ultimos(GESTOR, 'fonte'), ['Coleta do TCE-RJ atrasada', 'Coleta do TCE-RJ voltou a funcionar'])
assert.deepEqual(await ultimos(FUNC, 'fonte'), [], 'funcionário não recebe')
res = await G.gerarAlertas(servico)
assert.deepEqual([res.fontes, res.entregues], [0, 0], 'depois da recuperação, nada')
console.log('fonte pelo robô: atrasada avisa; erro no mesmo incidente não repete; conclusão nova avisa a recuperação uma vez')

// Sem a 0070, as novas param com o motivo; os prazos seguem.
await db.exec(migracao(repo, '0070_licitacao_novas_anunciadas.down.sql'))
await db.query(`update public.licitacao_oportunidades set encerramento_em = encerramento_em + interval '1 hour' where chave = 'F2'`)
res = await G.gerarAlertas(servico)
assert.deepEqual(res.falhas, ['registro das novas avisadas: falta migração no banco'])
assert.equal(res.entregues, 2, 'prazo novo da F2 entregue à gestão')
// Sem a 0068, tudo para com o motivo, sem exceção.
await db.exec(migracao(repo, '0068_licitacao_notificacoes.down.sql'))
res = await G.gerarAlertas(servico)
assert.ok(res.falhas.length >= 1 && res.falhas.every(f => /falta migração no banco/.test(f)), JSON.stringify(res.falhas))
assert.equal(res.entregues, 0)
console.log('sem a 0070, só as novas param; sem a 0068, nada é entregue e o motivo aparece')

// As duas coletas diárias chamam o robô ao terminar, sem deixar a falha dele derrubar a coleta.
for (const rota of ['src/app/api/coletas-complementares/route.ts', 'src/app/api/monitoramento-pncp/route.ts']) {
  const texto = readFileSync(`${repo}/${rota}`, 'utf8')
  assert.match(texto, /const alertas = await gerarAlertasDaColeta\(db\)/, rota)
}
const gerar = readFileSync(`${repo}/src/lib/licitacaoGerarAlertas.ts`, 'utf8')
assert.match(gerar, /export async function gerarAlertasDaColeta[\s\S]*try \{[\s\S]*catch \(e\)/)
console.log('as duas rotas da coleta diária chamam o robô no fim; erro do robô não derruba a coleta')

console.log('OK — todos os testes passaram')
