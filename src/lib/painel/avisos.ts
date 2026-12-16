import { EMPRESA } from '@/content/empresa'
import { dataComSemana, impactoDias, impactoReais, reais } from './formato'

// E-mail de aviso ao cliente (item 5.02). Uma mensagem por pessoa e por obra,
// com tudo o que ficou pendente: decisões (urgentes), diários liberados,
// medições aprovadas e pagamentos. Os dados vêm de painel_avisos_pendentes
// (migration 0055), que só devolve o que o cliente pode ver.

export type PendenciaObra = {
  obra_id: string
  obra_nome: string
  avisos: string[]
  destinatarios: { email: string; nome: string }[]
  decisoes: { titulo: string; valor: number | null; prazo_dias: number | null; responder_ate: string | null }[]
  diarios: { data: string; numero: number | null; fotos: number; servicos: string[] }[]
  medicoes: { numero: number; periodo: string | null; pago: boolean; valor: number }[]
}

export const temConteudo = (p: PendenciaObra) => p.decisoes.length + p.diarios.length + p.medicoes.length > 0

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

type Linha = { titulo: string; detalhe?: string }
type Secao = { rotulo: string; linhas: Linha[]; botao: { href: string; texto: string } }

export function montarAviso(p: PendenciaObra, nome: string, base: string) {
  const obra = `${base}/painel/obra/${p.obra_id}`
  const primeiroNome = nome.trim().split(/\s+/)[0] || nome

  const secoes: Secao[] = []
  if (p.decisoes.length) {
    secoes.push({
      rotulo: p.decisoes.length === 1 ? 'Decisão aguardando você' : `${p.decisoes.length} decisões aguardando você`,
      linhas: p.decisoes.map(d => ({
        titulo: d.titulo,
        detalhe: [
          impactoReais(Number(d.valor ?? 0)),
          impactoDias(Number(d.prazo_dias ?? 0)),
          d.responder_ate ? `responder até ${dataComSemana(d.responder_ate)}` : null,
        ].filter(Boolean).join(' · '),
      })),
      botao: { href: `${obra}/decisoes`, texto: 'Ver e decidir' },
    })
  }
  if (p.diarios.length) {
    secoes.push({
      rotulo: p.diarios.length === 1 ? 'Novo registro no diário' : `${p.diarios.length} registros novos no diário`,
      linhas: p.diarios.map(d => ({
        titulo: `${dataComSemana(d.data)}${d.numero ? ` · nº ${d.numero}` : ''}`,
        detalhe: [d.servicos.join(', '), d.fotos ? `${d.fotos} ${d.fotos === 1 ? 'foto' : 'fotos'}` : null].filter(Boolean).join(' · ') || undefined,
      })),
      botao: { href: `${obra}/diario`, texto: 'Abrir o diário' },
    })
  }
  if (p.medicoes.length) {
    secoes.push({
      rotulo: 'Financeiro',
      linhas: p.medicoes.map(m => ({
        titulo: m.pago ? `Pagamento da medição nº ${m.numero} registrado` : `Medição nº ${m.numero} aprovada`,
        detalhe: [reais(Number(m.valor)), m.periodo].filter(Boolean).join(' · '),
      })),
      botao: { href: `${obra}/financeiro`, texto: 'Ver o financeiro' },
    })
  }

  const assunto = p.decisoes.length === 1
    ? `Decisão aguardando você: ${p.decisoes[0].titulo}`
    : p.decisoes.length > 1
      ? `${p.decisoes.length} decisões aguardando você · ${p.obra_nome}`
      : `Novidades da obra · ${p.obra_nome}`

  const conta = `${obra}/conta`
  const texto = [
    `Olá, ${primeiroNome}.`,
    '',
    `Novidades da obra ${p.obra_nome}:`,
    ...secoes.flatMap(s => ['', s.rotulo.toUpperCase(), ...s.linhas.map(l => `- ${l.titulo}${l.detalhe ? ` (${l.detalhe})` : ''}`), s.botao.href]),
    '',
    `Você recebe estes avisos porque acompanha esta obra no painel da ${EMPRESA.nome}. Para não receber mais: ${conta}`,
    `${EMPRESA.nome} · ${EMPRESA.telefone}`,
  ].join('\n')

  const blocos = secoes.map(s => `
<tr><td style="padding:28px 36px 0">
<p style="margin:0 0 12px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${s === secoes[0] && p.decisoes.length ? '#C2410C' : '#5B6168'}">${esc(s.rotulo)}</p>
${s.linhas.map(l => `<div style="border-top:1px solid #E6E1D8;padding:14px 0">
<p style="margin:0;font-size:17px;line-height:1.35;color:#141619">${esc(l.titulo)}</p>
${l.detalhe ? `<p style="margin:4px 0 0;font-size:13px;line-height:1.5;color:#5B6168">${esc(l.detalhe)}</p>` : ''}
</div>`).join('')}
<p style="margin:14px 0 0"><a href="${esc(s.botao.href)}" style="display:inline-block;background:#141619;color:#F3F1EC;text-decoration:none;font-size:12px;letter-spacing:2px;text-transform:uppercase;padding:14px 24px">${esc(s.botao.texto)}</a></p>
</td></tr>`).join('')

  const html = `<!doctype html><html lang="pt-BR"><head><meta name="color-scheme" content="light"></head><body style="margin:0;background:#F3F1EC;font-family:Arial,Helvetica,sans-serif;color:#141619">
<div style="display:none;max-height:0;overflow:hidden">${esc(secoes.map(s => s.rotulo).join(' · '))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F1EC;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#FFFFFF">
<tr><td style="background:#0D0E10;padding:28px 36px"><img src="${esc(base)}/brand/tyron-logo-branco.png" alt="Tyron Engenharia" height="40" style="display:block;height:40px"></td></tr>
<tr><td style="padding:36px 36px 0">
<p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#5B6168">Obra Aberta · ${esc(p.obra_nome)}</p>
<h1 style="margin:12px 0 0;font-size:28px;line-height:1.2;font-weight:300;letter-spacing:-0.5px">${esc(primeiroNome)}, ${p.decisoes.length ? 'a sua obra precisa de você.' : 'a sua obra andou.'}</h1>
</td></tr>
${blocos}
<tr><td style="padding:36px"><div style="border-top:1px solid #DDD8CE;padding-top:18px;font-size:12px;line-height:1.6;color:#5B6168">
Você recebe estes avisos porque acompanha esta obra no painel da ${esc(EMPRESA.nome)}. <a href="${esc(conta)}" style="color:#5B6168">Não quero mais receber</a>.<br>${esc(EMPRESA.nome)} · ${esc(EMPRESA.telefone)} · ${esc(EMPRESA.email)}
</div></td></tr>
</table></td></tr></table></body></html>`

  return { assunto, texto, html, conta }
}
