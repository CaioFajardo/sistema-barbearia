import { useEffect, useRef, useState } from 'react'
import type { Agendamento } from '../../types'
import { api, mensagemDeErro } from '../../services/api'
import { formatarDataHora } from '../../utils/formatos'

export default function ModalFinalizar({
  agendamento,
  cancelando,
  aoFechar,
  aoSalvar,
}: {
  agendamento: Agendamento
  cancelando: boolean
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const enviando = useRef(false)
  const ativo = useRef(true)
  const [salvando, setSalvando] = useState(false)
  const [motivo, setMotivo] = useState('')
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
    if (enviando.current || (cancelando && !motivo.trim())) return
    enviando.current = true
    setSalvando(true)
    setErro('')
    try {
      await api.patch(`/agendamentos/${agendamento.id}/status`, cancelando
        ? { status: 'CANCELADO', motivoCancelamento: motivo.trim() }
        : { status: 'CONCLUIDO' })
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
        {cancelando ? 'Cancelar agendamento' : 'Finalizar agendamento'}
      </h2>
      <p className="mt-2">
        {agendamento.cliente?.nome ?? 'Cliente indisponível'} ·{' '}
        {formatarDataHora(agendamento.inicio)}
      </p>
      <p id="descricao-finalizar" className="mt-2 text-sm text-slate-600">
        {cancelando ? 'Informe o motivo do cancelamento.' : 'Confira o resultado. Após confirmar, o status não poderá ser alterado.'}
      </p>
      {cancelando ? (
        <>
          <label className="rotulo mt-4" htmlFor="motivo-cancelamento">Motivo do cancelamento</label>
          <textarea id="motivo-cancelamento" className="campo" rows={3} required maxLength={500}
            autoFocus disabled={salvando} value={motivo} onChange={(evento) => setMotivo(evento.target.value)} />
        </>
      ) : null}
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
          className={cancelando ? 'btn-perigo' : 'btn-primario'}
          disabled={salvando || (cancelando && !motivo.trim())}
          onClick={confirmar}
        >
          {salvando ? 'Salvando…' : cancelando ? 'Confirmar cancelamento' : 'Confirmar finalização'}
        </button>
      </div>
    </dialog>
  )
}
