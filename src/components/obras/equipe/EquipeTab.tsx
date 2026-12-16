'use client'

import { Users } from 'lucide-react'

// O formulário antigo gravava na tabela `membros`, que nunca existiu no banco
// (conferido em 15/12/2026): nada era salvo. A nova Equipe da obra, com
// funcionários e fornecedores, é o item OB5.01 do PLANO.obras.md.
export function EquipeTab() {
  return (
    <div className="bg-[#0d0d0d] border border-white/[0.08] rounded-2xl p-8 flex flex-col items-center text-center gap-3">
      <div className="w-11 h-11 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
        <Users className="w-5 h-5 text-amber-400" aria-hidden />
      </div>
      <p className="text-sm font-semibold text-white">Equipe da obra em reconstrução</p>
      <p className="text-[13px] text-white/45 max-w-md leading-relaxed">
        O cadastro antigo desta aba não gravava nada no banco. A nova Equipe vai reunir os funcionários da
        empresa e os fornecedores que trabalham nesta obra.
      </p>
      <p className="text-[12px] text-white/30 max-w-md leading-relaxed">
        Enquanto isso, a presença de cada dia fica no Diário de Obra, e os dados de cada pessoa ficam em
        Gestão de Pessoas.
      </p>
    </div>
  )
}
