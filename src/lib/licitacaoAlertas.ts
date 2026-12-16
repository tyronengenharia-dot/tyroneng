// 2.090 · O que avisar na central de notificações (0068) sobre oportunidade nova e prazo próximo.
// Funções puras: o robô (licitacaoGerarAlertas.ts) lê o banco, chama estas regras e entrega.
//
// Oportunidade nova: um resumo por coleta para toda a gestão, com as oportunidades abertas de engenharia
// (o mesmo recorte das "novas" do Painel) que ainda não entraram em resumo nenhum (0070). Chegam de 2 a 25
// por dia (medido em 15/12/2026), então um aviso por oportunidade viraria ruído.
// Prazo próximo: só do que a equipe acompanha (as favoritas de cada pessoa e Minhas licitações antes do
// envio da proposta): um aviso a 7 dias e outro a 2 dias do fim do prazo de propostas. Das 160 abertas de
// engenharia, 49 vencem em 2 dias: avisar todas seria ruído.
// 2.091 · Alteração (suspensão, revogação, anulação, reabertura, retificação; detectadas desde o 1.039): também
// só do que a equipe acompanha, mas em qualquer etapa até perder ou descartar (uma suspensão na disputa importa).
import { ETAPAS } from '@/lib/licitacaoKanban'
import { TERMOS_ENGENHARIA, linkComFiltro, type FiltroLicitacoes } from '@/lib/licitacaoFiltros'
import { hojeBrasilia } from '@/lib/licitacaoTarefas'
import { paginaOportunidade } from '@/lib/licitacaoOportunidades'
import { resumoMudancas, type MudancaEvento, type TipoEvento } from '@/lib/licitacaoEventos'

const FUSO = 'America/Sao_Paulo'
const HORA = 3_600_000, DIA = 86_400_000
const BASE = '/admin/licitacao'

/** Recorte das oportunidades novas avisadas (até o 2.107 trazer o recorte de cada pessoa). */
export const FILTRO_NOVAS: FiltroLicitacoes = { abertas: true, termos: [...TERMOS_ENGENHARIA] }
/** Quantos dias para trás o robô procura novas ainda não avisadas (cobre coletas que falharam). */
export const DIAS_PROCURA_NOVAS = 7
/** Quantas aparecem pelo nome no resumo. */
export const NOVAS_NO_TEXTO = 5
/** Etapas de Minhas licitações em que o prazo de propostas ainda importa (antes do envio). */
export const ETAPAS_ANTES_DO_ENVIO: string[] = ETAPAS.filter(e => ['entrada', 'analise', 'preparacao'].includes(e.fase)).map(e => e.id)
/** Etapas em que a Tyron já não acompanha o certame: alteração não é mais avisada. */
export const ETAPAS_ENCERRADAS = ['perdida', 'descartada']
/** Quantos dias para trás o robô procura alterações (pela data de publicação na fonte). */
export const DIAS_PROCURA_ALTERACOES = 14

/** Uma notificação pronta para `licitacao_notificar`. Sem destinatários: toda a gestão. */
export interface OportunidadeAlerta {
  chave: string
  objeto: string | null
  orgao: string | null
  localidade: string | null
  encerramento_em: string | null
  primeira_observacao: string | null
}

export interface Aviso {
  usuarios: string[] | null
  tipo: 'nova' | 'prazo' | 'alteracao' | 'resultado' | 'documento' | 'fonte'
  evento: string
  titulo: string
  texto: string | null
  chave: string | null
  licitacao: string | null
  link: string | null
}

const cortar = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…')
const limpo = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()
const dataHora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  .format(new Date(iso)).replace(', ', ' às ')
const dataCurta = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' }).format(new Date(iso))
export const linkOportunidade = (chave: string) => paginaOportunidade(chave)

/** Identidade estável de um conjunto de chaves (o mesmo lote gera o mesmo evento, em qualquer ordem). */
export function idLote(chaves: string[]): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193
  for (const c of [...new Set(chaves)].sort()) {
    for (let i = 0; i < c.length; i++) {
      h1 = Math.imul(h1 ^ c.charCodeAt(i), 16777619) >>> 0
      h2 = Math.imul(h2 ^ c.charCodeAt(i), 2246822519) >>> 0
    }
    h1 = Math.imul(h1 ^ 0x2c, 16777619) >>> 0
  }
  return h1.toString(36) + h2.toString(36)
}

/** Resumo das oportunidades novas ainda não avisadas; nenhuma, nenhum aviso. */
export function resumoNovas(novas: OportunidadeAlerta[], agora = new Date()): Aviso | null {
  if (!novas.length) return null
  const ordem = [...novas].sort((a, b) => (b.primeira_observacao ?? '').localeCompare(a.primeira_observacao ?? '') || a.chave.localeCompare(b.chave))
  const n = ordem.length
  const desde = ordem.map(o => o.primeira_observacao).filter((d): d is string => !!d).sort()[0] ?? agora.toISOString()
  const dias = Math.min(30, Math.max(1, Math.ceil((agora.getTime() - Date.parse(desde)) / DIA)))
  const linhas = ordem.slice(0, NOVAS_NO_TEXTO).map(o => {
    const onde = [limpo(o.localidade), o.encerramento_em ? `prazo ${dataCurta(o.encerramento_em)}` : ''].filter(Boolean).join(', ')
    return `• ${cortar(limpo(o.objeto) || 'Sem objeto informado', 140)}${onde ? ` (${onde})` : ''}`
  })
  if (n > NOVAS_NO_TEXTO) linhas.push(`e mais ${n - NOVAS_NO_TEXTO}.`)
  const quando = hojeBrasilia(new Date(desde)) === hojeBrasilia(agora) ? 'Chegaram hoje' : `Chegaram desde ${dataCurta(desde)}`
  return {
    usuarios: null, tipo: 'nova', evento: `nova:${idLote(ordem.map(o => o.chave))}`,
    titulo: n === 1 ? '1 oportunidade nova de engenharia com prazo aberto' : `${n} oportunidades novas de engenharia com prazo aberto`,
    texto: `${quando}:\n${linhas.join('\n')}`,
    chave: n === 1 ? ordem[0].chave : null, licitacao: null,
    link: n === 1 ? linkOportunidade(ordem[0].chave) : linkComFiltro(`${BASE}/monitoramento`, { ...FILTRO_NOVAS, novasDias: dias }),
  }
}

/** Faixa do aviso de prazo: '2' até 48 horas, '7' de 48 horas a 7 dias; fora disso (ou vencido), nenhuma. */
export function faixaPrazo(prazo: string, agora = new Date()): '2' | '7' | null {
  const falta = Date.parse(prazo) - agora.getTime()
  if (!(falta > 0)) return null
  return falta <= 48 * HORA ? '2' : falta <= 7 * DIA ? '7' : null
}

/** "hoje às 10:00", "amanhã às 09:00" ou "em 5 dias (22/12 às 10:00)"; sem hora quando o prazo é só uma data. */
export function quandoPrazo(prazo: string, agora = new Date(), soData = false): string {
  const dias = Math.round((Date.parse(`${hojeBrasilia(new Date(prazo))}T12:00:00-03:00`) - Date.parse(`${hojeBrasilia(agora)}T12:00:00-03:00`)) / DIA)
  const hora = soData ? '' : ` às ${new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(new Date(prazo))}`
  if (dias <= 0) return `hoje${hora}`
  if (dias === 1) return `amanhã${hora}`
  return `em ${dias} dias (${soData ? dataCurta(prazo) : dataHora(prazo)})`
}

/** Fim do dia em Brasília para um prazo cadastrado só com a data (Minhas licitações sem oportunidade ligada). */
export const fimDoDia = (data: string) => new Date(Date.parse(`${data}T23:59:59-03:00`)).toISOString()

export interface LicitacaoAlerta {
  id: string
  titulo: string | null
  etapa: string | null
  oportunidade_chave: string | null
  data_entrega: string | null
  created_at?: string | null
  orgao?: string | null
  valor_proposta?: number | string | null
  valor_contratado?: number | string | null
}

/** Favorita de uma pessoa; `criado_em` decide se uma alteração já era conhecida quando ela favoritou. */
export interface FavoritoAlerta { usuario_id: string; chave: string; criado_em?: string | null }

/** Avisos de prazo das favoritas de cada pessoa e de Minhas licitações antes do envio.
 *  Uma oportunidade favoritada e também em Minhas licitações vira um aviso só, para toda a gestão. */
export function avisosPrazo(
  oportunidades: OportunidadeAlerta[], favoritos: { usuario_id: string; chave: string }[],
  licitacoes: LicitacaoAlerta[], agora = new Date(),
): Aviso[] {
  const porChave = new Map(oportunidades.map(o => [o.chave, o]))
  const ativas = licitacoes.filter(l => l.etapa && ETAPAS_ANTES_DO_ENVIO.includes(l.etapa))
  const emMinhas = new Map(ativas.filter(l => l.oportunidade_chave && porChave.has(l.oportunidade_chave)).map(l => [l.oportunidade_chave!, l]))
  const quemFavoritou = new Map<string, Set<string>>()
  for (const f of favoritos) {
    if (!porChave.has(f.chave)) continue
    if (!quemFavoritou.has(f.chave)) quemFavoritou.set(f.chave, new Set())
    quemFavoritou.get(f.chave)!.add(f.usuario_id)
  }
  const avisos: Aviso[] = []
  for (const chave of new Set([...emMinhas.keys(), ...quemFavoritou.keys()])) {
    const o = porChave.get(chave)!
    if (!o.encerramento_em) continue
    const faixa = faixaPrazo(o.encerramento_em, agora)
    if (!faixa) continue
    const lic = emMinhas.get(chave)
    const origem = lic ? `Em Minhas licitações (${ETAPAS.find(e => e.id === lic.etapa)?.rotulo ?? 'em andamento'}).` : 'Nas suas favoritas.'
    avisos.push({
      usuarios: lic ? null : [...quemFavoritou.get(chave)!].sort(),
      tipo: 'prazo', evento: `prazo:${chave}:${new Date(o.encerramento_em).toISOString()}:${faixa}`,
      titulo: cortar(`Prazo ${quandoPrazo(o.encerramento_em, agora)}: ${limpo(o.objeto) || chave}`, 200),
      texto: [`Propostas até ${dataHora(o.encerramento_em)}`, limpo(o.orgao), limpo(o.localidade)].filter(Boolean).join(' · ') + `.\n${origem}`,
      chave, licitacao: lic?.id ?? null,
      link: lic ? `${BASE}/${lic.id}` : linkOportunidade(chave),
    })
  }
  // Minhas licitações cadastradas à mão (sem oportunidade ligada): o prazo é a data de entrega.
  for (const l of ativas) {
    if (l.oportunidade_chave && porChave.has(l.oportunidade_chave)) continue
    if (l.oportunidade_chave || !l.data_entrega || !/^\d{4}-\d{2}-\d{2}$/.test(l.data_entrega)) continue
    const prazo = fimDoDia(l.data_entrega)
    const faixa = faixaPrazo(prazo, agora)
    if (!faixa) continue
    avisos.push({
      usuarios: null, tipo: 'prazo', evento: `prazo:lic:${l.id}:${l.data_entrega}:${faixa}`,
      titulo: cortar(`Entrega ${quandoPrazo(prazo, agora, true)}: ${limpo(l.titulo) || 'licitação sem título'}`, 200),
      texto: `Data de entrega cadastrada em Minhas licitações (${ETAPAS.find(e => e.id === l.etapa)?.rotulo ?? 'em andamento'}).`,
      chave: null, licitacao: l.id, link: `${BASE}/${l.id}`,
    })
  }
  return avisos.sort((a, b) => a.evento.localeCompare(b.evento))
}

export interface EventoAlerta {
  id: number
  chave: string
  tipo: TipoEvento
  mudancas: MudancaEvento[]
  ocorrido_em: string
  objeto: string | null
  orgao: string | null
  localidade: string | null
}

const ROTULO_EVENTO: Record<TipoEvento, string> = {
  'suspensão': 'Suspensa', 'revogação': 'Revogada', 'anulação': 'Anulada', 'reabertura': 'Reaberta', 'retificação': 'Retificada',
}

/** Avisos de alteração das oportunidades acompanhadas (favoritas e Minhas licitações até perder ou descartar).
 *  Os eventos vêm de `licitacao_eventos_recentes`, que já junta o mesmo ato visto em duas fontes (oportunidade,
 *  tipo e dia de Brasília); o aviso usa a mesma identidade, então a segunda fonte não repete o aviso. */
export function avisosAlteracao(
  eventos: EventoAlerta[], favoritos: FavoritoAlerta[], licitacoes: LicitacaoAlerta[],
): Aviso[] {
  // Quem passou a acompanhar mais de um dia depois da publicação já viu a oportunidade alterada (o Histórico mostra):
  // a alteração não é novidade para essa pessoa. O dia de folga cobre a coleta, que chega horas depois da publicação.
  const jaSabia = (desde: string | null | undefined, e: EventoAlerta) => !!desde && Date.parse(desde) > Date.parse(e.ocorrido_em) + DIA
  const avisos = new Map<string, Aviso>()
  for (const e of eventos) {
    const lic = licitacoes.find(l => l.oportunidade_chave === e.chave && !(l.etapa && ETAPAS_ENCERRADAS.includes(l.etapa)) && !jaSabia(l.created_at, e))
    const fav = new Set(favoritos.filter(f => f.chave === e.chave && !jaSabia(f.criado_em, e)).map(f => f.usuario_id))
    if (!lic && !fav.size) continue
    const evento = `alteracao:${e.chave}:${e.tipo}:${hojeBrasilia(new Date(e.ocorrido_em))}`
    if (avisos.has(evento)) continue
    const rotulo = ROTULO_EVENTO[e.tipo] ?? 'Alterada'
    avisos.set(evento, {
      usuarios: lic ? null : [...fav].sort(), tipo: 'alteracao', evento,
      titulo: cortar(`${rotulo}: ${limpo(e.objeto) || e.chave}`, 200),
      texto: cortar([
        ...resumoMudancas(e.mudancas ?? []),
        [`Publicada em ${dataCurta(e.ocorrido_em)}`, limpo(e.orgao), limpo(e.localidade)].filter(Boolean).join(' · ') + '.',
        lic ? `Em Minhas licitações (${ETAPAS.find(x => x.id === lic.etapa)?.rotulo ?? 'em andamento'}).` : 'Nas suas favoritas.',
      ].join('\n'), 2000),
      chave: e.chave, licitacao: lic?.id ?? null,
      // O Histórico da oportunidade mostra a mudança e o ato oficial (justificativa e documentos do PNCP).
      link: paginaOportunidade(e.chave, 'historico'),
    })
  }
  return [...avisos.values()].sort((a, b) => a.evento.localeCompare(b.evento))
}

// ── 2.092 · Resultado e documento a vencer ──────────────────────────────────

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dataLonga = (dia: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' })
  .format(new Date(`${dia.slice(0, 10)}T12:00:00-03:00`))
const valor = (v: number | string | null | undefined) => {
  const n = v === null || v === undefined || v === '' ? NaN : Number(v)
  return Number.isFinite(n) && n > 0 ? moeda.format(n) : null
}
/** Dias de calendário (Brasília) de hoje até a data; negativo se já passou. */
export function diasAte(dia: string, agora: Date): number {
  return Math.round((Date.parse(`${dia.slice(0, 10)}T12:00:00-03:00`) - Date.parse(`${hojeBrasilia(agora)}T12:00:00-03:00`)) / DIA)
}

/** Mudança de etapa registrada em `licitacao_movimentacoes` (0051), com quem moveu. */
export interface MovimentacaoAlerta { id: number; licitacao_id: string; de: string | null; para: string; motivo: string | null; autor: string | null; em: string }

/** Resultado registrado em Minhas licitações (vencida ou perdida): avisa o resto da gestão, não quem marcou.
 *  Resultado desfeito (a licitação já não está nessa etapa) não é avisado, nem a licitação cadastrada já com
 *  resultado (`de` vazio: registro de histórico, não notícia). O resultado publicado pelo órgão
 *  (homologação no PNCP) é da Fase 4 (4.012). */
export function avisosResultado(movimentacoes: MovimentacaoAlerta[], licitacoes: LicitacaoAlerta[], gestao: string[]): Aviso[] {
  const porId = new Map(licitacoes.map(l => [l.id, l]))
  const avisos: Aviso[] = []
  for (const m of movimentacoes) {
    const lic = porId.get(m.licitacao_id)
    if (!m.de || !lic || lic.etapa !== m.para || !['vencida', 'perdida'].includes(m.para)) continue
    const usuarios = m.autor ? gestao.filter(u => u !== m.autor).sort() : null
    if (usuarios && !usuarios.length) continue
    const ganha = m.para === 'vencida'
    const nome = limpo(lic.titulo) || 'Licitação sem título'
    const valores = ganha
      ? [valor(lic.valor_contratado) && `Valor contratado: ${valor(lic.valor_contratado)}.`]
      : [valor(lic.valor_proposta) && `Nossa proposta: ${valor(lic.valor_proposta)}.`, limpo(m.motivo) && `Motivo: ${limpo(m.motivo)}`]
    avisos.push({
      usuarios, tipo: 'resultado', evento: `resultado:${m.id}`,
      titulo: cortar(`${ganha ? 'Ganhamos' : 'Perdida'}: ${nome}`, 200),
      texto: cortar([[`Marcada como ${ganha ? 'vencida' : 'perdida'} em ${dataCurta(m.em)}`, limpo(lic.orgao)].filter(Boolean).join(' · ') + '.',
        ...valores.filter(Boolean)].join('\n'), 2000),
      chave: lic.oportunidade_chave, licitacao: lic.id, link: `${BASE}/${lic.id}`,
    })
  }
  return avisos.sort((a, b) => a.evento.localeCompare(b.evento))
}

/** Documento do Acervo técnico (Documentos Gerais) com validade. `dias_renovar` é o prazo do órgão para emitir. */
export interface DocumentoAlerta {
  id: string
  nome: string | null
  categoria: string | null
  orgao: string | null
  numero: string | null
  tem_validade: boolean | null
  data_validade: string | null
  dias_renovar: number | null
}
export const ENDERECO_ACERVO = '/admin/acervotecnico'

/** Faixa do documento, a mesma régua da tela do Acervo (getAlertMessage): com antecedência (até o prazo do órgão
 *  mais 7 dias, nunca menos de 30), sem tempo hábil (até o prazo do órgão, nunca menos de 7) e vencido. */
export function faixaDocumento(dias: number, renovar: number): 'antecedencia' | 'urgente' | 'vencido' | null {
  if (dias < 0) return 'vencido'
  if (dias <= Math.max(renovar, 7)) return 'urgente'
  if (dias <= Math.max(renovar + 7, 30)) return 'antecedencia'
  return null
}

/** Um aviso por documento, validade e faixa, para toda a gestão: no máximo três por validade, e uma validade
 *  nova (documento renovado) recomeça. */
export function avisosDocumento(documentos: DocumentoAlerta[], agora: Date): Aviso[] {
  const avisos: Aviso[] = []
  for (const d of documentos) {
    if (d.tem_validade === false || !d.data_validade || !/^\d{4}-\d{2}-\d{2}/.test(d.data_validade)) continue
    const dias = diasAte(d.data_validade, agora)
    const renovar = Math.max(0, Math.round(Number(d.dias_renovar) || 0))
    const faixa = faixaDocumento(dias, renovar)
    if (!faixa) continue
    const nome = limpo(d.nome) || 'Documento sem nome'
    const quando = dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`
    const titulo = faixa === 'vencido' ? `Vencido: ${nome}`
      : faixa === 'urgente' && renovar > 0 && dias <= renovar ? `Sem tempo para renovar: ${nome}`
      : `Vence ${quando}: ${nome}`
    const prazoOrgao = renovar > 0 ? `O órgão leva ${renovar} ${renovar === 1 ? 'dia' : 'dias'} para emitir` : null
    const situacao = faixa === 'vencido'
      ? `Venceu em ${dataLonga(d.data_validade)} (há ${-dias} ${dias === -1 ? 'dia' : 'dias'}).${prazoOrgao ? ` ${prazoOrgao}: solicite a renovação já.` : ' Solicite a renovação.'}`
      : `Vence em ${dataLonga(d.data_validade)} (${quando}).${prazoOrgao ? ` ${prazoOrgao}${dias <= renovar ? ': não há tempo hábil, providencie já.' : '.'}` : ''}`
    avisos.push({
      usuarios: null, tipo: 'documento', evento: `documento:${d.id}:${d.data_validade.slice(0, 10)}:${faixa}`,
      titulo: cortar(titulo, 200),
      texto: cortar([situacao, [limpo(d.categoria), limpo(d.orgao), limpo(d.numero) && `nº ${limpo(d.numero)}`].filter(Boolean).join(' · ')]
        .filter(Boolean).join('\n'), 2000),
      chave: null, licitacao: null, link: ENDERECO_ACERVO,
    })
  }
  return avisos.sort((a, b) => a.evento.localeCompare(b.evento))
}

// ── 2.093 · Erro e recuperação de fonte ─────────────────────────────────────

/** Linha de `licitacao_coletas_situacao` (0038), a mesma da tela de Fontes. */
export interface SituacaoFonte {
  fonte: string
  estado: string
  ultima_conclusao: string | null
  pendente_desde: string | null
  pendente_erro: string | null
}
export const ENDERECO_FONTES = `${BASE}/monitoramento/fontes`
const PROBLEMA: Record<string, string> = { erro: 'com erro', parada: 'parada', atrasada: 'atrasada' }

/** Um aviso por incidente: o incidente é a última coleta concluída antes dele ("nunca", se não houve), então
 *  a fonte que segue falhando nos dias seguintes não repete o aviso. Quando a fonte volta a concluir, um aviso
 *  de recuperação do incidente mais recente ainda sem ele. `avisados` são os eventos de fonte já gravados. */
export function avisosFonte(situacoes: SituacaoFonte[], avisados: string[], agora: Date): Aviso[] {
  const ja = new Set(avisados)
  const avisos: Aviso[] = []
  for (const s of situacoes) {
    const fonte = limpo(s.fonte)
    if (!fonte) continue
    const marco = s.ultima_conclusao ?? 'nunca'
    const ultima = s.ultima_conclusao
      ? `Última coleta concluída em ${dataHora(s.ultima_conclusao)} (há ${Math.max(1, Math.round((agora.getTime() - Date.parse(s.ultima_conclusao)) / HORA))} h).`
      : 'Ainda não houve coleta concluída.'
    if (PROBLEMA[s.estado]) {
      const erro = limpo(s.pendente_erro)
      avisos.push({
        usuarios: null, tipo: 'fonte', evento: `fonte:${fonte}:problema:${marco}`,
        titulo: cortar(`Coleta do ${fonte} ${PROBLEMA[s.estado]}`, 200),
        texto: cortar([ultima,
          s.estado === 'erro' && erro ? `Erro: ${cortar(erro, 300)}` : null,
          s.estado === 'parada' && s.pendente_desde ? `Começou em ${dataHora(s.pendente_desde)} e parou sem registrar erro.` : null,
          s.estado === 'atrasada' ? 'A coleta diária não concluiu no prazo de 26 horas.' : null,
          'Enquanto isso, oportunidades novas e alterações dessa fonte podem faltar na Central.',
        ].filter(Boolean).join('\n'), 2000),
        chave: null, licitacao: null, link: ENDERECO_FONTES,
      })
      continue
    }
    if (!s.ultima_conclusao || !['em_dia', 'em_andamento'].includes(s.estado)) continue
    const prefixo = `fonte:${fonte}:problema:`
    const incidentes = avisados.filter(e => e.startsWith(prefixo)).map(e => e.slice(prefixo.length))
      .filter(m => m !== marco)
      .sort((a, b) => (a === 'nunca' ? -1 : b === 'nunca' ? 1 : a.localeCompare(b)))
    const ultimo = incidentes.at(-1)
    if (!ultimo || ja.has(`fonte:${fonte}:recuperada:${ultimo}`)) continue
    avisos.push({
      usuarios: null, tipo: 'fonte', evento: `fonte:${fonte}:recuperada:${ultimo}`,
      titulo: cortar(`Coleta do ${fonte} voltou a funcionar`, 200),
      texto: cortar([`Concluída em ${dataHora(s.ultima_conclusao)}${ultimo === 'nunca' ? '' : `; a anterior tinha sido em ${dataHora(ultimo)}`}.`,
        'Confira na tela de Fontes se algum dia ficou sem coleta.'].join('\n'), 2000),
      chave: null, licitacao: null, link: ENDERECO_FONTES,
    })
  }
  return avisos.sort((a, b) => a.evento.localeCompare(b.evento))
}
