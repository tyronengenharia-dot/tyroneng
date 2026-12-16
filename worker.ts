// Entrada do Worker da Tyron na Cloudflare.
// - fetch: o site e o sistema, como o OpenNext gera em .open-next/worker.js
// - scheduled: as coletas diárias da Central de Licitações, que eram crons da
//   Vercel, e os avisos do painel do cliente (de hora em hora). Chamam as rotas
//   com o CRON_SECRET, sem sair do Worker.

// @ts-expect-error: gerado pelo build do OpenNext (`npm run cf:build`)
import { default as handler } from './.open-next/worker.js'

type Ambiente = { CRON_SECRET?: string }

const COLETAS: Record<string, string> = {
  '0 10 * * *': '/api/monitoramento-pncp',
  '0 11 * * *': '/api/coletas-complementares',
  // Obra Aberta (5.02): decisão nova sai na hora seguinte; às 22h UTC, o resumo do dia
  '0 * * * *': '/api/painel/avisos',
}

export default {
  fetch: handler.fetch,

  async scheduled(controller: ScheduledController, env: Ambiente, ctx: ExecutionContext) {
    const caminho = COLETAS[controller.cron]
    if (!caminho) {
      console.error(`Agendamento sem rota: ${controller.cron}`)
      return
    }
    if (!env.CRON_SECRET) {
      console.error(`CRON_SECRET ausente: coleta ${caminho} não executada`)
      return
    }
    const pedido = new Request(`https://tyronengenharia.com${caminho}`, {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    })
    const resposta: Response = await handler.fetch(pedido, env, ctx)
    const corpo = await resposta.text()
    if (!resposta.ok) throw new Error(`Coleta ${caminho} respondeu ${resposta.status}: ${corpo.slice(0, 500)}`)
    console.log(`Coleta ${caminho} concluída: ${corpo.slice(0, 500)}`)
  },
} satisfies ExportedHandler<Ambiente>

// O OpenNext exporta estes objetos; o Worker precisa reexportá-los
// @ts-expect-error: gerado pelo build do OpenNext
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from './.open-next/worker.js'
