// Responsável: Pessoa 4 (Clientes). Usado também pela tela de agendamento.
// Mantenha as props abaixo para não quebrar quem usa o modal.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, mensagemDeErro } from '../services/api'
import type { Cliente } from '../types'

export interface ModalNovoClienteProps {
  aberto: boolean
  onFechar: () => void
  /** Chame depois de salvar, passando o cliente devolvido pela API. */
  onClienteCriado: (cliente: Cliente) => void
}

export function formatarTelefone(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 11)
  if (digitos.length <= 2) return digitos
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`
}

export default function ModalNovoCliente({
  aberto,
  onFechar,
  onClienteCriado,
}: ModalNovoClienteProps) {
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const inputNomeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (aberto) {
      setNome('')
      setTelefone('')
      setErro(null)
      setTimeout(() => inputNomeRef.current?.focus(), 50)
    }
  }, [aberto])

  if (!aberto) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErro(null)

    const nomeLimpo = nome.trim()
    const telefoneDigitos = telefone.replace(/\D/g, '')

    if (!nomeLimpo) {
      setErro('Informe o nome do cliente.')
      return
    }

    if (telefoneDigitos.length < 10 || telefoneDigitos.length > 11) {
      setErro('Informe o telefone com DDD (10 ou 11 dígitos).')
      return
    }

    try {
      setSalvando(true)
      const novoCliente = await api.post<Cliente>('/clientes', {
        nome: nomeLimpo,
        telefone: telefoneDigitos,
      })
      onClienteCriado(novoCliente)
      onFechar()
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Novo cliente"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Novo cliente</h2>
          <button
            type="button"
            onClick={onFechar}
            disabled={salvando}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        <p className="mt-1 text-sm text-slate-500">
          Cadastro rápido para atendimento imediato.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="novo-cliente-nome" className="block text-sm font-medium text-slate-700">
              Nome completo
            </label>
            <input
              ref={inputNomeRef}
              id="novo-cliente-nome"
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Carlos Eduardo"
              disabled={salvando}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="novo-cliente-telefone"
              className="block text-sm font-medium text-slate-700"
            >
              Telefone (com DDD)
            </label>
            <input
              id="novo-cliente-telefone"
              type="tel"
              value={telefone}
              onChange={(e) => setTelefone(formatarTelefone(e.target.value))}
              placeholder="(32) 99999-8888"
              disabled={salvando}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {erro && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onFechar}
              disabled={salvando}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {salvando ? 'Salvando...' : 'Salvar cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}