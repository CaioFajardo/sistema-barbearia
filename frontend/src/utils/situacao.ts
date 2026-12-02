import type { Agendamento } from '../types'

/** "Atrasado" e "Em andamento" são calculados: no banco, o agendamento segue AGENDADO. */
export type Situacao = 'Agendado' | 'Em andamento' | 'Atrasado' | 'Concluído' | 'Cancelado' | 'Faltou'

export function situacaoDe(item: Agendamento, agora: number): Situacao {
  if (item.status === 'CONCLUIDO') return 'Concluído'
  if (item.status === 'CANCELADO') return 'Cancelado'
  if (item.status === 'FALTOU') return 'Faltou'
  if (Date.parse(item.fim) <= agora) return 'Atrasado'
  return Date.parse(item.inicio) <= agora ? 'Em andamento' : 'Agendado'
}
