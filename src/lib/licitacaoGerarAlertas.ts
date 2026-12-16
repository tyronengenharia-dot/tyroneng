// 2.090 a 2.093 · Robô dos avisos de oportunidade nova, prazo próximo, alteração, resultado, documento a vencer e fonte, chamado ao fim de cada coleta diária
// (/api/monitoramento-pncp e /api/coletas-complementares) com o cliente de serviço. As regras estão em
// licitacaoAlertas.ts; a entrega é `licitacao_notificar` (0068), que não repete o mesmo evento para a
// mesma pessoa, então rodar duas vezes no dia não duplica nada.
import type { SupabaseClient } from '@supabase/supabase-js'
import { filtroParaBanco } from '@/lib/licitacaoFiltros'
import { faltaEstrutura } from '@/lib/licitacaoLeituras'
import {
  DIAS_PROCURA_ALTERACOES, DIAS_PROCURA_NOVAS, FILTRO_NOVAS, avisosAlteracao, avisosDocumento, avisosFonte, avisosPrazo, avisosResultado, resumoNovas,
  type Aviso, type DocumentoAlerta, type EventoAlerta, type FavoritoAlerta, type LicitacaoAlerta, type MovimentacaoAlerta, type SituacaoFonte, type OportunidadeAlerta,
} from '@/lib/licitacaoAlertas'

const COLUNAS = 'chave,objeto,orgao,localidade,encerramento_em,primeira_observacao'
const LOTE = 150   // chaves por consulta `in` (o endereço da consulta tem limite de tamanho)
const GUARDA_DIAS = 60

export interface ResultadoAlertas {
  novas: number          // novas ainda não avisadas encontradas nesta rodada
  registradas: number    // na primeira rodada, as vistas há mais de 24 h, registradas sem aviso
  prazos: number         // avisos de prazo montados (cada um pode ir a várias pessoas)
  alteracoes: number     // avisos de alteração montados
  resultados: number     // avisos de resultado montados
  documentos: number     // avisos de documento a vencer montados
  fontes: number         // avisos de erro ou recuperação de fonte montados
  entregues: number      // notificações criadas (sem contar as que já existiam)
  falhas: string[]
}

type Erro = { code?: string; message?: string } | null

async function emLotes<T>(chaves: string[], ler: (lote: string[]) => PromiseLike<{ data: T[] | null; error: Erro }>): Promise<{ data: T[]; error: Erro }> {
  const data: T[] = []
  for (let i = 0; i < chaves.length; i += LOTE) {
    const r = await ler(chaves.slice(i, i + LOTE))
    if (r.error) return { data, error: r.error }
    data.push(...(r.data ?? []))
  }
  return { data, error: null }
}

async function entregar(db: SupabaseClient, a: Aviso): Promise<number> {
  const { data, error } = await db.rpc('licitacao_notificar', {
    p_usuarios: a.usuarios, p_tipo: a.tipo, p_evento: a.evento, p_titulo: a.titulo,
    p_texto: a.texto, p_chave: a.chave, p_licitacao: a.licitacao, p_link: a.link,
  })
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  return Number(data ?? 0)
}

const descrever = (parte: string, e: Erro) => `${parte}: ${faltaEstrutura(e) ? 'falta migração no banco' : e?.message ?? 'erro'}`

export async function gerarAlertas(db: SupabaseClient, agora = new Date()): Promise<ResultadoAlertas> {
  const r: ResultadoAlertas = { novas: 0, registradas: 0, prazos: 0, alteracoes: 0, resultados: 0, documentos: 0, fontes: 0, entregues: 0, falhas: [] }

  // Oportunidades novas: as do recorte, vistas pela primeira vez nos últimos dias, ainda não avisadas.
  const candidatas = await db.rpc('licitacao_oportunidades_filtradas',
    { p_filtro: filtroParaBanco({ ...FILTRO_NOVAS, novasDias: DIAS_PROCURA_NOVAS }) }).select(COLUNAS).limit(2000)
  if (candidatas.error) r.falhas.push(descrever('novas', candidatas.error))
  else {
    const lista = (candidatas.data ?? []) as unknown as OportunidadeAlerta[]
    const [ja, algum] = await Promise.all([
      emLotes<{ chave: string }>(lista.map(o => o.chave), lote => db.from('licitacao_novas_anunciadas').select('chave').in('chave', lote)),
      db.from('licitacao_novas_anunciadas').select('chave').limit(1),
    ])
    if (ja.error || algum.error) r.falhas.push(descrever('registro das novas avisadas', ja.error ?? algum.error))
    else {
      const avisadas = new Set(ja.data.map(x => x.chave))
      let novas = lista.filter(o => !avisadas.has(o.chave))
      // Primeira rodada (registro vazio): o que já estava na Central há mais de 24 h não é novidade para ninguém
      // (em 15/12/2026, as 160 abertas de engenharia, quase todas da carga inicial de 11/12). Ficam registradas
      // sem aviso; só as das últimas 24 h entram no primeiro resumo.
      if (!(algum.data ?? []).length) {
        const corte = agora.getTime() - 86_400_000
        const antigas = novas.filter(o => Date.parse(o.primeira_observacao ?? '') < corte)
        if (antigas.length) {
          const marca = await db.from('licitacao_novas_anunciadas')
            .upsert(antigas.map(o => ({ chave: o.chave, anunciada_em: agora.toISOString() })), { onConflict: 'chave', ignoreDuplicates: true })
          if (marca.error) { r.falhas.push(descrever('registro das novas avisadas', marca.error)); return r }
          r.registradas = antigas.length
          novas = novas.filter(o => !antigas.includes(o))
        }
      }
      r.novas = novas.length
      const aviso = resumoNovas(novas, agora)
      if (aviso) {
        try {
          r.entregues += await entregar(db, aviso)
          // Só depois de entregue: se a marcação falhar, a próxima rodada avisa de novo (nunca some um aviso).
          const marca = await db.from('licitacao_novas_anunciadas')
            .upsert(novas.map(o => ({ chave: o.chave, anunciada_em: agora.toISOString() })), { onConflict: 'chave', ignoreDuplicates: true })
          if (marca.error) r.falhas.push(descrever('registro das novas avisadas', marca.error))
        } catch (e) { r.falhas.push(descrever('aviso das novas', e as Erro)) }
      }
      const limpeza = await db.from('licitacao_novas_anunciadas').delete()
        .lt('anunciada_em', new Date(agora.getTime() - GUARDA_DIAS * 86_400_000).toISOString())
      if (limpeza.error) r.falhas.push(descrever('limpeza do registro das novas', limpeza.error))
    }
  }

  // Fontes: a situação de cada coleta (0038), a mesma da tela de Fontes, e os avisos de fonte já gravados nos
  // últimos 30 dias (para avisar um incidente uma vez e a recuperação dele uma vez).
  const [situacao, deFontesJa] = await Promise.all([
    db.from('licitacao_coletas_situacao').select('fonte,estado,ultima_conclusao,pendente_desde,pendente_erro'),
    db.from('licitacao_notificacoes').select('evento').eq('tipo', 'fonte')
      .gt('criada_em', new Date(agora.getTime() - 30 * 86_400_000).toISOString()).limit(5000),
  ])
  const deFonte = situacao.error || deFontesJa.error ? []
    : avisosFonte((situacao.data ?? []) as SituacaoFonte[], [...new Set(((deFontesJa.data ?? []) as { evento: string }[]).map(x => x.evento))], agora)
  if (situacao.error || deFontesJa.error) r.falhas.push(descrever('situação das fontes', situacao.error ?? deFontesJa.error))
  r.fontes = deFonte.length

  // Documentos do Acervo técnico com validade: não dependem do resto, então não param com ele.
  const docs = await db.from('acervo_documentos').select('id,nome,categoria,orgao,numero,tem_validade,data_validade,dias_renovar')
    .lte('data_validade', new Date(agora.getTime() + 400 * 86_400_000).toISOString().slice(0, 10)).limit(5000)
  // Fontes e documentos não dependem do resto: entregues mesmo se a leitura das licitações falhar.
  const independentes = [...deFonte, ...(docs.error ? [] : avisosDocumento((docs.data ?? []) as DocumentoAlerta[], agora))]
  if (docs.error) r.falhas.push(descrever('documentos a vencer', docs.error))
  r.documentos = independentes.length - deFonte.length

  // O que a equipe acompanha: favoritas de cada pessoa e Minhas licitações (as regras escolhem as etapas).
  const [favoritos, licitacoes, eventos, movimentacoes, gestao] = await Promise.all([
    db.from('licitacao_favoritos').select('usuario_id,chave,criado_em').limit(20000),
    db.from('licitacoes').select('id,titulo,etapa,oportunidade_chave,data_entrega,created_at,orgao,valor_proposta,valor_contratado').limit(5000),
    db.rpc('licitacao_eventos_recentes', { p_filtro: {}, p_dias: DIAS_PROCURA_ALTERACOES, p_limite: 500 })
      .select('id,chave,tipo,mudancas,ocorrido_em,objeto,orgao,localidade'),
    // Resultados marcados nos últimos 14 dias (cobre coleta que falhou).
    db.from('licitacao_movimentacoes').select('id,licitacao_id,de,para,motivo,autor,em').in('para', ['vencida', 'perdida'])
      .gt('em', new Date(agora.getTime() - DIAS_PROCURA_ALTERACOES * 86_400_000).toISOString()).limit(1000),
    db.rpc('licitacao_gestao'),   // 0072
  ])
  if (favoritos.error || licitacoes.error) {
    r.falhas.push(descrever('prazos, alterações e resultados', favoritos.error ?? licitacoes.error))
    await entregarTodos(db, independentes, r)
    return r
  }
  const favs = (favoritos.data ?? []) as FavoritoAlerta[]
  const lics = (licitacoes.data ?? []) as LicitacaoAlerta[]
  const chaves = [...new Set([...favs.map(f => f.chave), ...lics.map(l => l.oportunidade_chave).filter((c): c is string => !!c)])]
  const ops = await emLotes<OportunidadeAlerta>(chaves, lote => db.from('licitacao_oportunidades').select(COLUNAS).in('chave', lote)
    .gt('encerramento_em', agora.toISOString()).lte('encerramento_em', new Date(agora.getTime() + 7 * 86_400_000).toISOString()))
  const avisos = [...independentes]
  if (ops.error) r.falhas.push(descrever('prazos', ops.error))
  else { const dePrazo = avisosPrazo(ops.data, favs, lics, agora); r.prazos = dePrazo.length; avisos.push(...dePrazo) }
  // Alteração: suspensão, revogação, anulação, reabertura e retificação publicadas nos últimos 14 dias.
  if (eventos.error) r.falhas.push(descrever('alterações', eventos.error))
  else {
    const lista = (eventos.data ?? []) as unknown as EventoAlerta[]
    // A função devolve no máximo 500 (eram 16 em 14 dias em 15/12/2026): no teto, algum aviso pode ter ficado de fora.
    if (lista.length >= 500) r.falhas.push('alterações: mais de 500 em 14 dias; parte pode não ter sido avisada')
    const deAlteracao = avisosAlteracao(lista, favs, lics)
    r.alteracoes = deAlteracao.length
    avisos.push(...deAlteracao)
  }
  if (movimentacoes.error || gestao.error) r.falhas.push(descrever('resultados', movimentacoes.error ?? gestao.error))
  else {
    const deResultado = avisosResultado((movimentacoes.data ?? []) as MovimentacaoAlerta[], lics,
      ((gestao.data ?? []) as unknown[]).map(String))
    r.resultados = deResultado.length
    avisos.push(...deResultado)
  }
  await entregarTodos(db, avisos, r)
  return r
}

async function entregarTodos(db: SupabaseClient, avisos: Aviso[], r: ResultadoAlertas) {
  for (const a of avisos) {
    try { r.entregues += await entregar(db, a) } catch (e) { r.falhas.push(descrever(`${a.tipo} ${a.chave ?? a.licitacao ?? a.evento}`, e as Erro)) }
  }
}

/** Para as rotas de coleta: os avisos nunca derrubam a coleta; a falha aparece no log e na resposta. */
export async function gerarAlertasDaColeta(db: SupabaseClient): Promise<ResultadoAlertas | { falhas: string[] }> {
  try {
    const r = await gerarAlertas(db)
    if (r.falhas.length) console.error('Avisos da Central com falha', r.falhas)
    return r
  } catch (e) {
    console.error('Avisos da Central não gerados', e)
    return { falhas: [e instanceof Error ? e.message : String(e)] }
  }
}
