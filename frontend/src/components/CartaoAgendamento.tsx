import type { ReactNode } from 'react'
import type { Agendamento } from '../types'
import { formatarDataHora, formatarHora, formatarMoeda } from '../utils/formatos'
import type { Situacao } from '../utils/situacao'

const CORES: Record<Situacao, string> = {
  Agendado: 'bg-slate-200 text-slate-700',
  'Em andamento': 'bg-sky-100 text-sky-800',
  Atrasado: 'bg-red-100 text-red-800',
  Concluído: 'bg-emerald-100 text-emerald-800',
  Cancelado: 'bg-slate-200 text-slate-700',
  Faltou: 'bg-amber-100 text-amber-800',
}

export default function CartaoAgendamento({
  agendamento,
  situacao,
  children,
}: {
  agendamento: Agendamento
  situacao: Situacao
  /** Botões de ação, quando a tela permite alterar o agendamento. */
  children?: ReactNode
}) {
  const { cliente, profissional, servicos, inicio, fim, motivoCancelamento } = agendamento

  return (
    <article
      className={`cartao flex flex-wrap items-center justify-between gap-4 ${
        situacao === 'Atrasado' ? 'border-l-4 border-l-red-500' : ''
      }`}
    >
      <div className="space-y-1">
        <h3 className="font-semibold">{cliente?.nome ?? 'Cliente indisponível'}</h3>
        <p className="text-sm">
          {formatarDataHora(inicio)}–{formatarHora(fim)} ·{' '}
          {profissional?.nome ?? 'Profissional indisponível'}
        </p>
        <p className="text-sm text-slate-600">
          {servicos.map((s) => s.servico?.nome ?? 'Serviço indisponível').join(', ') || 'Sem serviços'}{' '}
          · {formatarMoeda(servicos.reduce((total, s) => total + s.precoCobrado, 0))}
        </p>
        <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${CORES[situacao]}`}>
          {situacao}
        </span>
        {motivoCancelamento && (
          <p className="text-sm break-words text-slate-600">
            Motivo do cancelamento: {motivoCancelamento}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </article>
  )
}
