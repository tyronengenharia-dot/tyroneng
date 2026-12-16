'use client'

import { Bar, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { LinhaFluxo } from '@/lib/viabilidade'
import { fmtCurrency } from '@/lib/utils'
import { moedaCurta } from './comum'

/** Barras: o que entra ou sai em cada mês. Linha: o saldo acumulado (o vale é o caixa preso no pico). */
export function GraficoCaixa({ fluxo, mesPico }: { fluxo: LinhaFluxo[]; mesPico: number }) {
  return (
    <div className="h-[300px] w-full" role="img" aria-label="Fluxo de caixa mês a mês e saldo acumulado">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={fluxo} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <XAxis dataKey="rotulo" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} tickLine={false} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tickFormatter={v => moedaCurta(Number(v)).replace('R$ ', '')} tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} tickLine={false} axisLine={false} width={64} />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            contentStyle={{ background: '#151515', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 12 }}
            labelStyle={{ color: 'rgba(255,255,255,0.7)' }}
            formatter={(v, nome) => [fmtCurrency(Number(v)), nome === 'liquido' ? 'No mês' : 'Acumulado']}
          />
          <Bar dataKey="liquido" radius={[3, 3, 0, 0]} maxBarSize={22}>
            {fluxo.map(l => (
              <Cell key={l.mes} fill={l.liquido >= 0 ? 'rgba(74,222,128,0.65)' : l.mes === mesPico ? 'rgba(251,191,36,0.85)' : 'rgba(248,113,113,0.55)'} />
            ))}
          </Bar>
          <Line type="monotone" dataKey="acumulado" stroke="#93c5fd" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
