// 2.090 e 2.091 · Robô dos avisos de oportunidade nova, prazo próximo e alteração, chamado ao fim de cada coleta diária
// (/api/monitoramento-pncp e /api/coletas-complementares) com o cliente de serviço. As regras estão em
// licitacaoAlertas.ts; a entrega é `licitacao_notificar` (0068), que não repete o mesmo evento para a
// mesma pessoa, então rodar duas vezes no dia não duplica nada.
import type { SupabaseClient } from '@supabase/supabase-js'
import { filtroParaBanco } from '@/lib/licitacaoFiltros'
import { faltaEstrutura } from '@/lib/licitacaoLeituras'
import {
  DIAS_PROCURA_ALTERACOES, DIAS_PROCURA_NOVAS, FILTRO_NOVAS, avisosAlteracao, avisosPrazo, resumoNovas,
  type Aviso, type EventoAlerta, type FavoritoAlerta, type LicitacaoAlerta, type OportunidadeAlerta,
} from '@/lib/licitacaoAlertas'

const COLUNAS = 'chave,objeto,orgao,localidade,encerramento_em,primeira_observacao'
const LOTE = 150   // chaves por consulta `in` (o endereço da consulta tem limite de tamanho)
const GUARDA_DIAS = 60

export interface ResultadoAlertas {
  novas: number          // novas ainda não avisadas encontradas nesta rodada
  registradas: number    // na primeira rodada, as vistas há mais de 24 h, registradas sem aviso
  prazos: number         // avisos de prazo montados (cada um pode ir a várias pessoas)
  alteracoes: number     // avisos de alteração montados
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
  const r: ResultadoAlertas = { novas: 0, registradas: 0, prazos: 0, alteracoes: 0, entregues: 0, falhas: [] }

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

  // O que a equipe acompanha: favoritas de cada pessoa e Minhas licitações (as regras escolhem as etapas).
  const [favoritos, licitacoes, eventos] = await Promise.all([
    db.from('licitacao_favoritos').select('usuario_id,chave,criado_em').limit(20000),
    db.from('licitacoes').select('id,titulo,etapa,oportunidade_chave,data_entrega,created_at').limit(5000),
    db.rpc('licitacao_eventos_recentes', { p_filtro: {}, p_dias: DIAS_PROCURA_ALTERACOES, p_limite: 500 })
      .select('id,chave,tipo,mudancas,ocorrido_em,objeto,orgao,localidade'),
  ])
  if (favoritos.error || licitacoes.error) {
    r.falhas.push(descrever('prazos e alterações', favoritos.error ?? licitacoes.error))
    return r
  }
  const favs = (favoritos.data ?? []) as FavoritoAlerta[]
  const lics = (licitacoes.data ?? []) as LicitacaoAlerta[]
  const chaves = [...new Set([...favs.map(f => f.chave), ...lics.map(l => l.oportunidade_chave).filter((c): c is string => !!c)])]
  const ops = await emLotes<OportunidadeAlerta>(chaves, lote => db.from('licitacao_oportunidades').select(COLUNAS).in('chave', lote)
    .gt('encerramento_em', agora.toISOString()).lte('encerramento_em', new Date(agora.getTime() + 7 * 86_400_000).toISOString()))
  if (ops.error) { r.falhas.push(descrever('prazos', ops.error)); return r }
  const avisos = avisosPrazo(ops.data, favs, lics, agora)
  r.prazos = avisos.length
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
  for (const a of avisos) {
    try { r.entregues += await entregar(db, a) } catch (e) { r.falhas.push(descrever(`${a.tipo} ${a.chave ?? a.licitacao}`, e as Erro)) }
  }
  return r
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
