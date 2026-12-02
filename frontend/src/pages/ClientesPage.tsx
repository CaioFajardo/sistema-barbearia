import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import ModalNovoCliente, { formatarTelefone } from '../components/ModalNovoCliente'
import { api, mensagemDeErro } from '../services/api'
import type { Cliente } from '../types'

function formatarDataCurta(iso: string): string {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return '-'
  return data.toLocaleDateString('pt-BR')
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [busca, setBusca] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [erroLista, setErroLista] = useState<string | null>(null)
  const [avisoAcao, setAvisoAcao] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

  // O formulário de cadastro tem endereço próprio, aberto também pelo menu.
  const navigate = useNavigate()
  const modalNovoAberto = useLocation().pathname.endsWith('/novo')

  // Estado para modal de edição
  const [clienteEditando, setClienteEditando] = useState<Cliente | null>(null)
  const [editNome, setEditNome] = useState('')
  const [editTelefone, setEditTelefone] = useState('')
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  const [erroEdicao, setErroEdicao] = useState<string | null>(null)

  // Só a resposta da consulta mais recente vale: uma busca antiga pode chegar depois.
  const ultimaConsulta = useRef(0)

  const carregarClientes = useCallback(async (termoBusca: string) => {
    const consulta = ++ultimaConsulta.current
    try {
      setCarregando(true)
      setErroLista(null)
      const query = termoBusca.trim() ? `?busca=${encodeURIComponent(termoBusca.trim())}` : ''
      const dados = await api.get<Cliente[]>(`/clientes${query}`)
      if (consulta === ultimaConsulta.current) setClientes(dados)
    } catch (err) {
      if (consulta === ultimaConsulta.current) setErroLista(mensagemDeErro(err))
    } finally {
      if (consulta === ultimaConsulta.current) setCarregando(false)
    }
  }, [])

  // Busca com pequeno atraso (debounce) para não disparar uma requisição a cada letra
  useEffect(() => {
    const timer = setTimeout(() => {
      void carregarClientes(busca)
    }, 250)
    return () => clearTimeout(timer)
  }, [busca, carregarClientes])

  function handleClienteCriado(novoCliente: Cliente) {
    setAvisoAcao({
      tipo: 'ok',
      texto: `Cliente "${novoCliente.nome}" cadastrado com sucesso.`,
    })
    void carregarClientes(busca)
  }

  function abrirEdicao(cliente: Cliente) {
    setClienteEditando(cliente)
    setEditNome(cliente.nome)
    setEditTelefone(formatarTelefone(cliente.telefone))
    setErroEdicao(null)
    setAvisoAcao(null)
  }

  async function handleSalvarEdicao(e: FormEvent) {
    e.preventDefault()
    if (!clienteEditando) return
    setErroEdicao(null)

    const nomeLimpo = editNome.trim()
    const telefoneDigitos = editTelefone.replace(/\D/g, '')

    if (!nomeLimpo) {
      setErroEdicao('Informe o nome do cliente.')
      return
    }

    if (telefoneDigitos.length < 10 || telefoneDigitos.length > 11) {
      setErroEdicao('Informe o telefone com DDD (10 ou 11 dígitos).')
      return
    }

    try {
      setSalvandoEdicao(true)
      await api.patch<Cliente>(`/clientes/${clienteEditando.id}`, {
        nome: nomeLimpo,
        telefone: telefoneDigitos,
      })
      setClienteEditando(null)
      setAvisoAcao({ tipo: 'ok', texto: 'Dados do cliente atualizados.' })
      void carregarClientes(busca)
    } catch (err) {
      setErroEdicao(mensagemDeErro(err))
    } finally {
      setSalvandoEdicao(false)
    }
  }

  async function handleExcluir(cliente: Cliente) {
    setAvisoAcao(null)
    const confirmou = window.confirm(
      `Deseja realmente excluir o cliente "${cliente.nome}"? Essa ação não pode ser desfeita.`,
    )
    if (!confirmou) return

    try {
      await api.delete(`/clientes/${cliente.id}`)
      setAvisoAcao({ tipo: 'ok', texto: `Cliente "${cliente.nome}" excluído.` })
      void carregarClientes(busca)
    } catch (err) {
      setAvisoAcao({ tipo: 'erro', texto: mensagemDeErro(err) })
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clientes</h1>
          <p className="text-sm text-slate-600">
            Busque por parte do nome ou telefone enquanto atende o cliente.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setAvisoAcao(null)
            navigate('/clientes/novo')
          }}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          + Novo cliente
        </button>
      </div>

      {/* Barra de busca parcial */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="busca-cliente" className="block text-xs font-semibold uppercase text-slate-500">
          Buscar cliente
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="busca-cliente"
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Digite parte do nome ou dos números do telefone..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca('')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Feedback de ações */}
      {avisoAcao && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            avisoAcao.tipo === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {avisoAcao.texto}
        </div>
      )}

      {/* Listagem */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {carregando ? (
          <div className="p-8 text-center text-sm text-slate-500">Carregando clientes...</div>
        ) : erroLista ? (
          <div className="p-6 text-center text-sm text-red-600">{erroLista}</div>
        ) : clientes.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              {busca.trim()
                ? `Nenhum cliente encontrado para "${busca.trim()}".`
                : 'Nenhum cliente cadastrado nesta barbearia ainda.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/clientes/novo')}
              className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cadastrar agora
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nome</th>
                  <th className="px-4 py-3">Telefone</th>
                  <th className="px-4 py-3">Cadastro</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {clientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{cliente.nome}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatarTelefone(cliente.telefone)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatarDataCurta(cliente.criadoEm)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => abrirEdicao(cliente)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleExcluir(cliente)}
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                        >
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal reutilizável de cadastro */}
      <ModalNovoCliente
        aberto={modalNovoAberto}
        onFechar={() => navigate('/clientes', { replace: true })}
        onClienteCriado={handleClienteCriado}
      />

      {/* Modal de edição */}
      {clienteEditando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Editar cliente"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Editar cliente</h2>
              <button
                type="button"
                onClick={() => setClienteEditando(null)}
                disabled={salvandoEdicao}
                className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSalvarEdicao} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="editar-cliente-nome"
                  className="block text-sm font-medium text-slate-700"
                >
                  Nome completo
                </label>
                <input
                  id="editar-cliente-nome"
                  type="text"
                  value={editNome}
                  onChange={(e) => setEditNome(e.target.value)}
                  disabled={salvandoEdicao}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="editar-cliente-telefone"
                  className="block text-sm font-medium text-slate-700"
                >
                  Telefone (com DDD)
                </label>
                <input
                  id="editar-cliente-telefone"
                  type="tel"
                  value={editTelefone}
                  onChange={(e) => setEditTelefone(formatarTelefone(e.target.value))}
                  disabled={salvandoEdicao}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              {erroEdicao && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {erroEdicao}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClienteEditando(null)}
                  disabled={salvandoEdicao}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoEdicao}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {salvandoEdicao ? 'Salvando...' : 'Salvar alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}