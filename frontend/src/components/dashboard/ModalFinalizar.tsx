import { useEffect, useRef, useState } from 'react'
import type { Agendamento, StatusAgendamento } from '../../types'
import { api, mensagemDeErro } from '../../services/api'
import { formatarDataHora } from '../../utils/formatos'

export type Acao = Exclude<StatusAgendamento, 'AGENDADO'>

const TEXTOS: Record<Acao, { titulo: string; descricao: string; confirmar: string; sucesso: string }> = {
  CONCLUIDO: {
    titulo: 'Concluir atendimento',
    descricao: 'O atendimento será registrado como realizado.',
    confirmar: 'Confirmar conclusão',
    sucesso: 'Atendimento concluído.',
  },
  FALTOU: {
    titulo: 'Cliente não compareceu',
    descricao: 'O agendamento será registrado como falta.',
    confirmar: 'Confirmar falta',
    sucesso: 'Falta registrada.',
  },
  CANCELADO: {
    titulo: 'Cancelar agendamento',
    descricao: 'Informe o motivo do cancelamento.',
    confirmar: 'Confirmar cancelamento',
    sucesso: 'Agendamento cancelado.',
  },
}

export default function ModalFinalizar({
  agendamento,
  acao,
  aoFechar,
  aoSalvar,
}: {
  agendamento: Agendamento
  acao: Acao
  aoFechar: () => void
  aoSalvar: (mensagem: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const campoMotivo = useRef<HTMLTextAreaElement>(null)
  const enviando = useRef(false)
  const ativo = useRef(true)
  const [salvando, setSalvando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const [motivoInvalido, setMotivoInvalido] = useState(false)
  const textos = TEXTOS[acao]
  const cancelando = acao === 'CANCELADO'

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
    if (cancelando && !motivo.trim()) {
      setMotivoInvalido(true)
      campoMotivo.current?.focus()
      return
    }
    enviando.current = true
    setSalvando(true)
    setErro('')
    try {
      await api.patch(`/agendamentos/${agendamento.id}/status`, {
        status: acao,
        motivoCancelamento: cancelando ? motivo.trim() : undefined,
      })
      if (ativo.current) aoSalvar(textos.sucesso)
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
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-superficie p-6 text-tinta shadow-xl backdrop:bg-sombra/50"
    >
      <h2 id="titulo-finalizar" className="text-xl font-semibold">
        {textos.titulo}
      </h2>
      <p className="mt-2">
        {agendamento.cliente?.nome ?? 'Cliente indisponível'} ·{' '}
        {formatarDataHora(agendamento.inicio)}
      </p>
      <p id="descricao-finalizar" className="mt-2 text-sm text-texto-secundario">
        {textos.descricao} <strong>Depois de confirmar, não há como voltar atrás.</strong>
      </p>
      {cancelando && (
        <>
          <label className="rotulo mt-4" htmlFor="motivo-cancelamento">Motivo do cancelamento</label>
          <textarea ref={campoMotivo} id="motivo-cancelamento" className="campo" rows={3} required maxLength={500}
            aria-invalid={motivoInvalido} aria-describedby={motivoInvalido ? 'erro-motivo-cancelamento' : undefined}
            autoFocus disabled={salvando} value={motivo} onChange={(evento) => {
              setMotivo(evento.target.value)
              if (evento.target.value.trim()) setMotivoInvalido(false)
            }} />
          {motivoInvalido && <p id="erro-motivo-cancelamento" role="alert" className="mt-1 text-sm text-erro">
            Informe o motivo para confirmar o cancelamento.
          </p>}
        </>
      )}
      {erro && (
        <p role="alert" className="alerta-erro mt-4">
          {erro}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn-secundario" disabled={salvando} onClick={aoFechar}>
          Voltar
        </button>
        <button
          type="button"
          className={acao === 'CONCLUIDO' ? 'btn-primario' : 'btn-perigo'}
          disabled={salvando}
          onClick={confirmar}
        >
          {salvando ? 'Salvando…' : textos.confirmar}
        </button>
      </div>
    </dialog>
  )
}
