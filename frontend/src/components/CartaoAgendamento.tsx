import type { ReactNode } from 'react'
import type { Agendamento } from '../types'
import { formatarDataHora, formatarHora, formatarMoeda } from '../utils/formatos'
import type { Situacao } from '../utils/situacao'

const CORES: Record<Situacao, string> = {
  Agendado: 'bg-neutro text-texto',
  'Em andamento': 'bg-andamento text-white',
  Atrasado: 'bg-erro text-white',
  Concluído: 'bg-sucesso text-white',
  Cancelado: 'bg-neutro text-texto',
  Faltou: 'bg-aviso text-white',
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
        situacao === 'Atrasado' ? 'border-l-4 border-l-erro' : ''
      }`}
    >
      <div className="min-w-0 flex-1 space-y-2">
        <dl className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <dt className="text-xs text-texto-suave">Cliente</dt>
            <dd className="wrap-break-word font-semibold">{cliente?.nome ?? 'Cliente indisponível'}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-texto-suave">Profissional</dt>
            <dd className="wrap-break-word">{profissional?.nome ?? 'Profissional indisponível'}</dd>
          </div>
        </dl>
        <p className="text-sm">
          <span className="font-medium">Horário</span>{' '}
          <time dateTime={inicio}>{formatarDataHora(inicio)}</time>–<time dateTime={fim}>{formatarHora(fim)}</time>
        </p>
        <p className="text-sm text-texto-secundario">
          {servicos.map((s) => s.servico?.nome ?? 'Serviço indisponível').join(', ') || 'Sem serviços'}{' '}
          · {formatarMoeda(servicos.reduce((total, s) => total + s.precoCobrado, 0))}
        </p>
        <span className={`inline-block px-2.5 py-1 text-xs font-semibold ${CORES[situacao]}`}>
          {situacao}
        </span>
        {motivoCancelamento && (
          <p className="text-sm break-words text-texto-secundario">
            Motivo do cancelamento: {motivoCancelamento}
          </p>
        )}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </article>
  )
}
