import { useEffect, useRef } from 'react'
import type { Cliente, Empresa, Profissional, Servico } from '../types'
import { formatarDataHora, formatarHora, formatarMoeda } from '../utils/formatos'
import { formatarTelefone } from './ModalNovoCliente'

export interface ResumoAgendamento {
  empresa: Pick<Empresa, 'id' | 'nome'>
  cliente: Cliente
  profissional: Profissional
  qualquerProfissional: boolean
  servicos: Servico[]
  inicio: string
  fim: string
  precoTotal: number
  duracaoTotal: number
}

export default function ModalConfirmarAgendamento({
  resumo,
  salvando,
  erro,
  aoConfirmar,
  aoModificar,
  aoCancelar,
}: {
  resumo: ResumoAgendamento
  salvando: boolean
  erro: string
  aoConfirmar: () => void
  aoModificar: () => void
  aoCancelar: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const elemento = dialog.current!
    elemento.showModal()
    titulo.current?.focus()
    return () => elemento.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="titulo-confirmar-agendamento"
      aria-describedby="descricao-confirmar-agendamento"
      onCancel={(evento) => {
        evento.preventDefault()
        if (!salvando) aoModificar()
      }}
      className="m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto bg-superficie p-6 text-tinta shadow-xl backdrop:bg-sombra/50"
    >
      <h2 ref={titulo} id="titulo-confirmar-agendamento" tabIndex={-1} className="text-xl font-semibold">
        Revisar agendamento
      </h2>
      <p id="descricao-confirmar-agendamento" className="mt-2 text-sm text-texto-secundario">
        Confira os dados abaixo. Tem certeza de que deseja confirmar este agendamento?
      </p>

      <dl className="mt-4 space-y-3 border-y border-linha py-4 text-sm">
        <div>
          <dt className="text-texto-secundario">Empresa</dt>
          <dd className="break-words font-semibold">{resumo.empresa.nome}</dd>
        </div>
        <div>
          <dt className="text-texto-secundario">Cliente</dt>
          <dd className="break-words">{resumo.cliente.nome} · {formatarTelefone(resumo.cliente.telefone)}</dd>
        </div>
        <div>
          <dt className="text-texto-secundario">Profissional</dt>
          <dd className="break-words">
            {resumo.profissional.nome}
            {resumo.qualquerProfissional && <span className="text-texto-secundario"> (seleção automática)</span>}
          </dd>
        </div>
        <div>
          <dt className="text-texto-secundario">Data e horário de Brasília</dt>
          <dd>{formatarDataHora(resumo.inicio)} até {formatarHora(resumo.fim)}</dd>
        </div>
        <div>
          <dt className="text-texto-secundario">Serviços</dt>
          <dd>
            <ul className="space-y-1">
              {resumo.servicos.map((servico) => (
                <li key={servico.id} className="break-words">
                  {servico.nome} · {formatarMoeda(servico.preco)} · {servico.duracaoMin} min
                </li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt className="text-texto-secundario">Total</dt>
          <dd className="font-semibold">{formatarMoeda(resumo.precoTotal)} · {resumo.duracaoTotal} min</dd>
        </div>
      </dl>

      {erro && <p role="alert" className="alerta-erro mt-4">{erro}</p>}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secundario" disabled={salvando} onClick={aoCancelar}>
          Cancelar criação
        </button>
        <button type="button" className="btn-secundario" disabled={salvando} onClick={aoModificar}>
          Modificar
        </button>
        <button type="button" className="btn-primario" disabled={salvando} onClick={aoConfirmar}>
          {salvando ? 'Confirmando…' : 'Sim, confirmar'}
        </button>
      </div>
    </dialog>
  )
}
