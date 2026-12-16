import { cache } from 'react'
import { createSupabaseServer, PAPEIS_EQUIPE } from '@/lib/supabaseServer'
import type { EntregaPainel } from './entrega'
import type { Respostas } from '@/lib/briefing'
import type { StatusChamado, TipoChamado } from './chamados'

// Painel do cliente "Obra Aberta" (Fase 4). O cliente nunca lê tabela: tudo vem
// das funções painel_* da migration 0048, que devolvem só os campos permitidos.
// A equipe logada recebe os mesmos dados (modo "ver como o cliente").

export type PapelAcesso = 'titular' | 'familia' | 'arquiteto' | 'outro'

export const ROTULO_PAPEL: Record<PapelAcesso, string> = {
  titular: 'Titular do contrato',
  familia: 'Família',
  arquiteto: 'Arquitetura',
  outro: 'Convidado',
}

export type EtapaPainel = {
  id: string
  nome: string
  ordem: number | null
  data_inicio: string | null
  data_fim: string | null
  duracao_dias: number | null
  percentual_fisico: number | null
  status: 'concluida' | 'em_andamento' | 'planejada' | 'atrasada' | null
}

export type DiarioPainel = {
  id: string
  data: string
  numero: number | null
  clima_manha: string | null
  clima_tarde: string | null
  temperatura_max: number | null
  temperatura_min: number | null
  chuva_mm: number | null
  total_funcionarios: number | null
  servicos: { descricao: string | null; percentual_executado: number | null }[]
  /** previa: versão leve (640 px) das fotos enviadas pelo sistema; ausente nas fotos antigas por link */
  fotos: { url: string; previa?: string | null; legenda: string | null }[]
}

export type DocumentoPainel = {
  id: string
  nome: string
  tipo: string | null
  url: string
  descricao: string | null
  data: string | null
  /** Só em arquivo enviado pelo sistema (0062) */
  tamanho_kb?: number | null
}

export type DecisaoPainel = {
  id: string
  titulo: string
  descricao: string | null
  valor: number
  prazo_dias: number
  responder_ate: string | null
  status: 'pendente' | 'aprovada' | 'recusada'
  criada_em: string
  decidida_em: string | null
  decidida_por_nome: string | null
  comentario_cliente: string | null
  aditivo_numero: number | null
}

export type CategoriaFinanceira = {
  id: string
  nome: string
  contratado: number
  medido: number
  itens: {
    codigo: string | null
    descricao: string
    unidade: string | null
    quantidade: number
    valor_unitario: number
    medido_qtd: number
  }[]
}

export type DadosPainel = {
  gerado_em: string
  usuario: {
    email: string | null
    equipe: boolean
    nome: string | null
    papel: PapelAcesso | null
    pode_aprovar: boolean
  }
  obra: {
    id: string
    nome: string
    cliente: string | null
    local: string | null
    status: string | null
    descricao: string | null
    data_inicio: string | null
    data_fim: string | null
    contrato_numero: string | null
    contrato_objeto: string | null
    contrato_assinatura: string | null
  }
  painel: {
    ativo: boolean
    capa_url: string | null
    capa_posicao: string | null
    apresentacao: string | null
    atualizado_em: string
  } | null
  responsavel: { nome: string | null; titulo: string | null; crea: string | null } | null
  pessoas: { nome: string; papel: PapelAcesso }[]
  etapas: EtapaPainel[]
  diario: DiarioPainel[]
  documentos: DocumentoPainel[]
  decisoes: DecisaoPainel[]
  financeiro: {
    venda_status: string | null
    contratado_inicial: number
    aditivos: number
    contratado: number
    medido: number
    pago: number
    categorias: CategoriaFinanceira[]
    aditivos_lista: { numero: number; fechado_em: string | null; valor: number }[]
    boletins: {
      numero: number
      periodo: string | null
      data: string | null
      status: 'aprovado' | 'pago'
      data_pagamento: string | null
      valor: number
    }[]
  }
}

export type ObraResumo = {
  id: string
  nome: string
  local: string | null
  capa_url: string | null
  capa_posicao: string | null
  ativo: boolean
  papel: PapelAcesso | null
  pendentes: number
}

export type Resultado<T> =
  | { ok: true; dados: T }
  | { ok: false; motivo: 'sem-login' | 'sem-acesso' | 'nao-encontrada' | 'indisponivel' }

/** Usuário logado (cliente ou equipe), ou null. */
export const lerSessao = cache(async () => {
  const db = await createSupabaseServer()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return null
  const { data: perfil } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  const equipe = (PAPEIS_EQUIPE as readonly string[]).includes((perfil?.role as string) ?? '')
  return { id: user.id, email: user.email ?? null, equipe }
})

function motivoDoErro(codigo: string | undefined): 'sem-acesso' | 'nao-encontrada' | 'indisponivel' {
  if (codigo === '42501') return 'sem-acesso'
  if (codigo === 'P0002' || codigo === '22P02') return 'nao-encontrada'
  // PGRST202 = função não existe (0048 não aplicada); demais = falha temporária
  return 'indisponivel'
}

export const lerObra = cache(async (obraId: string): Promise<Resultado<DadosPainel>> => {
  if (!(await lerSessao())) return { ok: false, motivo: 'sem-login' }
  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_obra', { p_obra_id: obraId })
  if (error) {
    if (error.code !== '42501' && error.code !== 'P0002') console.error('[painel] painel_obra', error.code, error.message)
    return { ok: false, motivo: motivoDoErro(error.code) }
  }
  return { ok: true, dados: normalizar(data as DadosPainel) }
})

export const lerMinhasObras = cache(async (): Promise<Resultado<ObraResumo[]>> => {
  if (!(await lerSessao())) return { ok: false, motivo: 'sem-login' }
  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_minhas_obras')
  if (error) {
    console.error('[painel] painel_minhas_obras', error.code, error.message)
    return { ok: false, motivo: motivoDoErro(error.code) }
  }
  return { ok: true, dados: (data as ObraResumo[]) ?? [] }
})

// Números chegam do Postgres como number ou string (numeric); padroniza.
function n(v: unknown): number {
  const x = typeof v === 'string' ? Number(v) : (v as number)
  return Number.isFinite(x) ? x : 0
}

function normalizar(d: DadosPainel): DadosPainel {
  const f = d.financeiro
  return {
    ...d,
    etapas: d.etapas.map(e => ({ ...e, percentual_fisico: n(e.percentual_fisico), duracao_dias: n(e.duracao_dias) })),
    decisoes: d.decisoes.map(x => ({ ...x, valor: n(x.valor), prazo_dias: n(x.prazo_dias) })),
    financeiro: {
      ...f,
      contratado_inicial: n(f.contratado_inicial),
      aditivos: n(f.aditivos),
      contratado: n(f.contratado),
      medido: n(f.medido),
      pago: n(f.pago),
      categorias: f.categorias.map(c => ({
        ...c,
        contratado: n(c.contratado),
        medido: n(c.medido),
        itens: c.itens.map(i => ({
          ...i,
          quantidade: n(i.quantidade),
          valor_unitario: n(i.valor_unitario),
          medido_qtd: n(i.medido_qtd),
        })),
      })),
      aditivos_lista: f.aditivos_lista.map(a => ({ ...a, valor: n(a.valor) })),
      boletins: f.boletins.map(b => ({ ...b, valor: n(b.valor) })),
    },
  }
}

// Entrega da obra (item 5.03, migration 0056). painel_entrega devolve null quando não há
// entrega para mostrar.
/** Entrega da obra, ou null (sem entrega, sem a 0056 ou sem acesso). */
export const lerEntrega = cache(async (obraId: string): Promise<EntregaPainel | null> => {
  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_entrega', { p_obra_id: obraId })
  if (error) {
    // Sem a migration (PGRST202) ou sem acesso (42501): a página da obra já trata o acesso.
    if (error.code !== 'PGRST202' && error.code !== '42501') console.error('[painel] painel_entrega', error.code, error.message)
    return null
  }
  return (data as EntregaPainel | null) ?? null
})

// Briefing do cliente (item 5.07, migration 0066). null: não liberado nesta obra,
// sem a 0066 ou sem acesso (a página da obra já trata o acesso).
export type BriefingPainel = {
  versao: number
  respostas: Respostas
  liberado_em: string
  enviado_em: string | null
  enviado_por_nome: string | null
  atualizado_em: string | null
  atualizado_por_nome: string | null
}

export const lerBriefing = cache(async (obraId: string): Promise<BriefingPainel | null> => {
  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_briefing', { p_obra_id: obraId })
  if (error) {
    if (error.code !== 'PGRST202' && error.code !== '42501') console.error('[painel] painel_briefing', error.code, error.message)
    return null
  }
  return (data as BriefingPainel | null) ?? null
})

// Quem acompanha a obra, com e-mail e situação (item 5.04, migration 0057).
// Só o titular (e a equipe, em prévia) recebe; os demais: null.
export type PessoaPainel = {
  id: string
  nome: string
  email: string
  papel: PapelAcesso
  pode_aprovar: boolean
  convite_enviado_em: string | null
  ultimo_acesso_em: string | null
  convidado_por: string | null
  eu: boolean | null
  pode_remover: boolean
}

export const lerPessoas = cache(async (obraId: string): Promise<PessoaPainel[] | null> => {
  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_pessoas', { p_obra_id: obraId })
  if (error) {
    if (error.code !== 'PGRST202' && error.code !== '42501') console.error('[painel] painel_pessoas', error.code, error.message)
    return null
  }
  return (data as PessoaPainel[]) ?? []
})


// Chamados do cliente (item 5.09, migration 0071). null: sem a 0071 ou sem acesso
// (a página da obra já trata o acesso).
export type MensagemChamado = {
  id: string
  autor: 'cliente' | 'equipe'
  autor_nome: string
  texto: string
  criada_em: string
}

export type ChamadoPainel = {
  id: string
  numero: number
  tipo: TipoChamado
  assunto: string
  status: StatusChamado
  aberto_por_nome: string
  criado_em: string
  atualizado_em: string
  resolvido_em: string | null
  mensagens: MensagemChamado[]
}

export const lerChamados = cache(async (obraId: string): Promise<ChamadoPainel[] | null> => {
  const db = await createSupabaseServer()
  const { data, error } = await db.rpc('painel_chamados', { p_obra_id: obraId })
  if (error) { // EXEMPLO-TEMPORARIO
    return [
      { id: '00000000-0000-0000-0000-000000000001', numero: 3, tipo: 'pedido', assunto: 'Tomada a mais na bancada da cozinha', status: 'respondido', aberto_por_nome: 'Márcia Tardelli', criado_em: '2026-12-15T13:10:00Z', atualizado_em: '2026-12-16T12:00:00Z', resolvido_em: null,
        mensagens: [
          { id: 'm1', autor: 'cliente', autor_nome: 'Márcia Tardelli', texto: 'Queria uma tomada dupla a mais do lado da pia, para a cafeteira.', criada_em: '2026-12-15T13:10:00Z' },
          { id: 'm2', autor: 'equipe', autor_nome: 'Equipe Tyron', texto: 'Dá para fazer antes do reboco, sem custo extra. O eletricista passa na quinta. Confirma a altura de 1,10 m?', criada_em: '2026-12-16T12:00:00Z' },
        ] },
      { id: '00000000-0000-0000-0000-000000000002', numero: 2, tipo: 'problema', assunto: 'Mancha de umidade na parede da sala', status: 'aberto', aberto_por_nome: 'Márcia Tardelli', criado_em: '2026-12-16T09:00:00Z', atualizado_em: '2026-12-16T09:00:00Z', resolvido_em: null,
        mensagens: [{ id: 'm3', autor: 'cliente', autor_nome: 'Márcia Tardelli', texto: 'Apareceu uma mancha perto do rodapé depois da chuva de ontem.', criada_em: '2026-12-16T09:00:00Z' }] },
      { id: '00000000-0000-0000-0000-000000000003', numero: 1, tipo: 'duvida', assunto: 'Quando começa a laje?', status: 'resolvido', aberto_por_nome: 'Márcia Tardelli', criado_em: '2026-12-10T10:00:00Z', atualizado_em: '2026-12-10T15:00:00Z', resolvido_em: '2026-12-10T15:00:00Z',
        mensagens: [
          { id: 'm4', autor: 'cliente', autor_nome: 'Márcia Tardelli', texto: 'Quando vocês concretam a laje?', criada_em: '2026-12-10T10:00:00Z' },
          { id: 'm5', autor: 'equipe', autor_nome: 'Equipe Tyron', texto: 'Na segunda, dia 15, se não chover.', criada_em: '2026-12-10T15:00:00Z' },
        ] },
    ] as ChamadoPainel[]
  }
  if (error) {
    if (error.code !== 'PGRST202' && error.code !== '42501') console.error('[painel] painel_chamados', error.code, error.message)
    return null
  }
  return (data as ChamadoPainel[]) ?? []
})
