// Responsável: Pessoa 4 (Clientes). Usado também pela tela de agendamento.
// Mantenha as props abaixo para não quebrar quem usa o modal.
import type { Cliente } from '../types'

export interface ModalNovoClienteProps {
  aberto: boolean
  onFechar: () => void
  /** Chame depois de salvar, passando o cliente devolvido pela API. */
  onClienteCriado: (cliente: Cliente) => void
}

export default function ModalNovoCliente({ aberto, onFechar }: ModalNovoClienteProps) {
  if (!aberto) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-label="Novo cliente" className="cartao w-full max-w-md">
        <h2 className="text-lg font-bold">Novo cliente</h2>
        <p className="mt-2 text-sm text-slate-600">Formulário em construção.</p>
        <div className="mt-4 flex justify-end">
          <button type="button" className="btn-secundario" onClick={onFechar}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}
