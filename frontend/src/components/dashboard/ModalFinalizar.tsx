import { useEffect, useRef, useState } from 'react'
import type { Agendamento, StatusAgendamento } from '../../types'
import { api, mensagemDeErro } from '../../services/api'
import { formatarDataHora } from '../../utils/formatos'

type StatusFinal = Exclude<StatusAgendamento, 'AGENDADO'>
const opcoes: { status: StatusFinal; nome: string }[] = [
  { status: 'CONCLUIDO', nome: 'Concluído' },
  { status: 'CANCELADO', nome: 'Cancelado' },
  { status: 'FALTOU', nome: 'Não compareceu' },
]

export default function ModalFinalizar({
  agendamento,
  aoFechar,
  aoSalvar,
}: {
  agendamento: Agendamento
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const enviando = useRef(false)
  const ativo = useRef(true)
  const [status, setStatus] = useState<StatusFinal>('CONCLUIDO')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    ativo.current = true
    const elemento = dialog.current!
    const focoAnterior = document.activeElement as HTMLElement | null
    elemento.showModal()
    return () => {
      ativo.current = false
      elemento.close()
      focoAnterior?.focus()
    }
  }, [])

  async function confirmar() {
    if (enviando.current) return
    enviando.current = true
    setSalvando(true)
    setErro('')
    try {
      await api.patch(`/agendamentos/${agendamento.id}/status`, { status })
      if (ativo.current) aoSalvar()
    } catch (falha) {
      if (ativo.current) setErro(mensagemDeErro(falha))
    } finally {
      enviando.current = false
      if (ativo.current) setSalvando(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="titulo-finalizar"
      aria-describedby="descricao-finalizar"
      onCancel={(evento) => {
        evento.preventDefault()
        if (!enviando.current) aoFechar()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
    >
      <h2 id="titulo-finalizar" className="text-xl font-semibold">
        Finalizar agendamento
      </h2>
      <p className="mt-2">
        {agendamento.cliente?.nome ?? 'Cliente indisponível'} ·{' '}
        {formatarDataHora(agendamento.inicio)}
      </p>
      <p id="descricao-finalizar" className="mt-2 text-sm text-slate-600">
        Confira o resultado. Após confirmar, o status não poderá ser alterado.
      </p>
      <label className="rotulo mt-4" htmlFor="status-final">
        Resultado
      </label>
      <select
        autoFocus
        id="status-final"
        className="campo"
        value={status}
        disabled={salvando}
        onChange={(evento) => setStatus(evento.target.value as StatusFinal)}
      >
        {opcoes.map((opcao) => (
          <option key={opcao.status} value={opcao.status}>
            {opcao.nome}
          </option>
        ))}
      </select>
      {erro && (
        <p role="alert" className="alerta-erro mt-4">
          {erro}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          className="btn-secundario"
          disabled={salvando}
          onClick={aoFechar}
        >
          Voltar
        </button>
        <button
          type="button"
          className={status === 'CONCLUIDO' ? 'btn-primario' : 'btn-perigo'}
          disabled={salvando}
          onClick={confirmar}
        >
          {salvando ? 'Salvando…' : 'Confirmar finalização'}
        </button>
      </div>
    </dialog>
  )
}
