// Formatos devolvidos pela API (datas chegam como texto ISO 8601).

export interface Empresa {
  id: number
  nome: string
  cnpj: string
  telefone: string | null
  ativa: boolean
  criadoEm: string
}

export interface Cliente {
  id: number
  nome: string
  telefone: string
  criadoEm: string
  empresaId: number
}

export interface Profissional {
  id: number
  nome: string
  ativo: boolean
  empresaId: number
}

export interface Servico {
  id: number
  nome: string
  preco: number
  duracaoMin: number
  ativo: boolean
  empresaId: number
}

export type StatusAgendamento = 'AGENDADO' | 'CONCLUIDO' | 'CANCELADO' | 'FALTOU'

export interface Agendamento {
  id: number
  inicio: string
  fim: string
  status: StatusAgendamento
  motivoCancelamento?: string | null
  criadoEm: string
  empresaId: number
  cliente: Pick<Cliente, 'id' | 'nome' | 'telefone'>
  profissional: Pick<Profissional, 'id' | 'nome'>
  servicos: {
    servicoId: number
    /** Preço congelado no momento do agendamento. */
    precoCobrado: number
    servico: Pick<Servico, 'id' | 'nome' | 'duracaoMin'>
  }[]
}
