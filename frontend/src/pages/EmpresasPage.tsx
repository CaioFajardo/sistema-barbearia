import { ChevronRight, Plus, Scissors, Store } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useEmpresa } from '../contexts/EmpresaContext'
import { api, avisoDeConexao, mensagemDeErro } from '../services/api'
import type { Empresa } from '../types'

const FORMULARIO_VAZIO = { nome: '', cnpj: '', telefone: '' }

export default function EmpresasPage() {
  const { aviso, selecionarEmpresa } = useEmpresa()
  const navigate = useNavigate()

  const [empresas, setEmpresas] = useState<Empresa[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erroLista, setErroLista] = useState('')

  const [form, setForm] = useState(FORMULARIO_VAZIO)
  const [salvando, setSalvando] = useState(false)
  const [erroForm, setErroForm] = useState('')

  const carregar = useCallback(
    () =>
      api
        .get<Empresa[]>('/empresas')
        .then((lista) => {
          setEmpresas(lista)
          setErroLista('')
        })
        .catch((erro) => setErroLista(mensagemDeErro(erro)))
        .finally(() => setCarregando(false)),
    [],
  )

  useEffect(() => {
    carregar()
  }, [carregar])

  // Recarrega a lista sozinha quando a conexão volta.
  useEffect(() => {
    let estavaFora = false
    return avisoDeConexao.assinar((motivo) => {
      if (motivo === null && estavaFora) carregar()
      estavaFora = motivo !== null
    })
  }, [carregar])

  function tentarNovamente() {
    setCarregando(true)
    carregar()
  }

  function entrar(empresa: Empresa) {
    selecionarEmpresa(empresa)
    navigate('/dashboard')
  }

  async function cadastrar(evento: FormEvent) {
    evento.preventDefault()
    setSalvando(true)
    setErroForm('')
    try {
      const nova = await api.post<Empresa>('/empresas', {
        nome: form.nome,
        cnpj: form.cnpj,
        telefone: form.telefone.trim() || undefined,
      })
      entrar(nova)
    } catch (erro) {
      setErroForm(mensagemDeErro(erro))
    } finally {
      setSalvando(false)
    }
  }

  const alterar = (campo: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((atual) => ({ ...atual, [campo]: e.target.value }))

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="mb-8">
        <h1 className="flex items-center gap-3 text-3xl font-bold">
          <Scissors className="text-acao-escura" /> Sistema de Barbearia
        </h1>
        <p className="mt-2 text-texto-secundario">Escolha a barbearia que você vai atender.</p>
      </header>

      {aviso && (
        <p className="alerta-erro mb-6" role="alert">
          {aviso}
        </p>
      )}

      <div className="grid gap-8 md:grid-cols-[1fr_20rem]">
        <section>
          <h2 className="mb-3 font-semibold">Empresas cadastradas</h2>

          {carregando ? (
            <p className="text-sm text-texto-suave">Carregando…</p>
          ) : erroLista ? (
            <div className="alerta-erro" role="alert">
              <p>{erroLista}</p>
              <button type="button" className="btn-secundario mt-3" onClick={tentarNovamente}>
                Tentar novamente
              </button>
            </div>
          ) : empresas.length === 0 ? (
            <p className="cartao text-sm text-texto-secundario">
              Nenhuma empresa cadastrada. Use o formulário para criar a primeira.
            </p>
          ) : (
            <ul className="space-y-3">
              {empresas.map((empresa) => (
                <li key={empresa.id}>
                  <button
                    type="button"
                    disabled={!empresa.ativa}
                    onClick={() => entrar(empresa)}
                    className="cartao flex w-full cursor-pointer items-center gap-4 text-left transition hover:border-acao-escura disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-linha"
                  >
                    <Store className="shrink-0 text-acao-escura" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{empresa.nome}</span>
                      <span className="block text-sm text-texto-suave">
                        CNPJ {empresa.cnpj}
                        {empresa.telefone && ` · ${empresa.telefone}`}
                        {!empresa.ativa && ' · Inativa'}
                      </span>
                    </span>
                    <ChevronRight className="shrink-0 text-icone" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-semibold">Nova empresa</h2>
          <form onSubmit={cadastrar} className="cartao space-y-4">
            <label className="block">
              <span className="rotulo">Nome</span>
              <input className="campo" required maxLength={191} value={form.nome} onChange={alterar('nome')} />
            </label>
            <label className="block">
              <span className="rotulo">CNPJ</span>
              <input
                className="campo"
                required
                maxLength={18}
                placeholder="00.000.000/0000-00"
                value={form.cnpj}
                onChange={alterar('cnpj')}
              />
            </label>
            <label className="block">
              <span className="rotulo">Telefone (opcional)</span>
              <input className="campo" type="tel" maxLength={191} value={form.telefone} onChange={alterar('telefone')} />
            </label>

            {erroForm && (
              <p className="alerta-erro" role="alert">
                {erroForm}
              </p>
            )}

            <button type="submit" className="btn-primario w-full" disabled={salvando}>
              <Plus size={16} /> {salvando ? 'Salvando…' : 'Cadastrar e entrar'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
