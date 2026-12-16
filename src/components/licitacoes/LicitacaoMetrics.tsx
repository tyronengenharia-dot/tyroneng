import { Licitacao } from '@/types/licitacao'
import { calcProgress, fmtMoney, fmtDate, daysUntil } from '@/lib/licitacaoUtils'

interface Props {
  lic: Licitacao
  /** Abre a edição, para informar um valor que falta. */
  onEdit?: () => void
}

// Primeiro cartão conforme a etapa: estimado antes de enviar; nossa proposta depois; contratado se ganha.
function CartaoValor({ lic, onEdit }: Props) {
  const informar = (texto: string) => onEdit
    ? <button type="button" onClick={onEdit} className="text-xl font-semibold text-zinc-500 hover:text-zinc-300">{texto}</button>
    : <p className="text-xl font-semibold text-zinc-500">{texto}</p>
  const [titulo, valor, detalhe] = lic.status === 'ganhou'
    ? ['Valor contratado', lic.valorContratado, `Proposta ${lic.valorProposta === null ? 'não informada' : fmtMoney(lic.valorProposta)} · estimado ${fmtMoney(lic.valorEstimado)}`]
    : lic.status === 'enviada' || lic.status === 'perdeu'
      ? ['Nossa proposta', lic.valorProposta, `Estimado ${fmtMoney(lic.valorEstimado)}`]
      : ['Valor estimado', lic.valorEstimado, 'Contrato previsto']
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
      <p className="text-xs uppercase tracking-widest text-zinc-500 mb-2">{titulo}</p>
      {valor === null ? informar('Informar') : <p className="text-xl font-semibold text-green-400">{fmtMoney(valor)}</p>}
      <p className="text-xs text-zinc-600 mt-1">{detalhe}</p>
    </div>
  )
}

export function LicitacaoMetrics({ lic, onEdit }: Props) {
  const pct = calcProgress(lic.checklist)
  const done = lic.checklist.filter(i => i.status === 'concluido').length
  const pending = lic.checklist.filter(i => i.status === 'pendente').length
  const days = daysUntil(lic.dataEntrega)

  const daysLabel = days === null
    ? 'Não definido'
    : days >= 0
      ? `Em ${days} dia${days !== 1 ? 's' : ''}`
      : `Venceu há ${Math.abs(days)} dias`

  return (
    <div className="grid grid-cols-4 gap-3">
      <CartaoValor lic={lic} onEdit={onEdit} />

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <p className="text-xs uppercase tracking-widest text-zinc-500 mb-2">Prazo de entrega</p>
        <p className="text-xl font-semibold text-amber-400">{fmtDate(lic.dataEntrega)}</p>
        <p className={`text-xs mt-1 ${days !== null && days < 0 ? 'text-red-400' : 'text-zinc-600'}`}>
          {daysLabel}
        </p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <p className="text-xs uppercase tracking-widest text-zinc-500 mb-2">Prontidão</p>
        <p className="text-xl font-semibold text-blue-400">{pct}%</p>
        <p className="text-xs text-zinc-600 mt-1">{done} de {lic.checklist.length} itens</p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
        <p className="text-xs uppercase tracking-widest text-zinc-500 mb-2">Itens pendentes</p>
        <p className={`text-xl font-semibold ${pending === 0 ? 'text-green-400' : 'text-red-400'}`}>
          {pending}
        </p>
        <p className="text-xs text-zinc-600 mt-1">
          {pending === 0 ? 'Tudo em ordem!' : 'Atenção necessária'}
        </p>
      </div>
    </div>
  )
}
