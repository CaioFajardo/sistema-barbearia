import { ArrowRight, Plus, Scissors, Search, Store } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import ControlesPaginacao from '../components/ControlesPaginacao'
import { formatarTelefone } from '../components/ModalNovoCliente'
import { useEmpresa } from '../contexts/EmpresaContext'
import { usePaginacao } from '../hooks/usePaginacao'
import { api, avisoDeConexao, mensagemDeErro } from '../services/api'
import type { Empresa } from '../types'

const FORMULARIO_VAZIO = { nome: '', cnpj: '', telefone: '' }

function normalizarBusca(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

function formatarCnpj(cnpj: string) {
  return cnpj.replace(/^([a-z0-9]{2})([a-z0-9]{3})([a-z0-9]{3})([a-z0-9]{4})(\d{2})$/i, '$1.$2.$3/$4-$5')
}

export default function EmpresasPage() {
  const { aviso, selecionarEmpresa } = useEmpresa()
  const navigate = useNavigate()

  const [empresas, setEmpresas] = useState<Empresa[]>([])
  const [busca, setBusca] = useState('')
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

  const termo = normalizarBusca(busca.trim())
  const cnpjBuscado = termo.replace(/[./-]/g, '')
  const resultados = empresas.filter((empresa) =>
    normalizarBusca(empresa.nome).includes(termo) ||
    (cnpjBuscado && empresa.cnpj.toLowerCase().replace(/[./-]/g, '').includes(cnpjBuscado)),
  )
  const { dados, visiveis, mudarPagina } = usePaginacao(resultados)

  return (
    <div className="min-h-screen bg-suave">
      <header className="bg-menu text-menu-destaque">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-8">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-acao text-acao-texto">
            <Scissors size={18} aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold sm:text-base">Sistema de Barbearia</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-8 sm:pt-12">
        <h1 className="mb-6 text-3xl font-bold tracking-tight sm:mb-8 sm:text-4xl">Selecione a barbearia</h1>

        {aviso && (
          <p className="alerta-erro mb-6 rounded-lg" role="alert">
            {aviso}
          </p>
        )}

        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_19rem] lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          <section aria-label="Barbearias cadastradas" className="rounded-xl border border-linha bg-superficie shadow-sm">
            <div className="border-b border-linha p-4 sm:px-5">
              <label className="relative block">
                <span className="sr-only">Buscar por nome ou CNPJ</span>
                <Search size={17} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-icone" />
                <input
                  className="campo min-h-11 rounded-lg bg-suave pl-9"
                  type="search"
                  placeholder="Buscar por nome ou CNPJ"
                  value={busca}
                  onChange={(evento) => {
                    setBusca(evento.target.value)
                    mudarPagina(0)
                  }}
                />
              </label>
            </div>

            {carregando ? (
              <p role="status" className="p-5 text-sm text-texto-suave">Carregando barbearias…</p>
            ) : erroLista ? (
              <div className="alerta-erro m-4 rounded-lg" role="alert">
                <p>{erroLista}</p>
                <button type="button" className="btn-secundario mt-3 rounded-md" onClick={tentarNovamente}>
                  Tentar novamente
                </button>
              </div>
            ) : resultados.length === 0 ? (
              <p role="status" className="p-5 text-sm text-texto-secundario">
                {empresas.length ? 'Nenhuma barbearia encontrada para essa busca.' : 'Nenhuma barbearia cadastrada.'}
              </p>
            ) : (
              <ul className="divide-y divide-linha">
                {visiveis.map((empresa) => (
                  <li key={empresa.id} className="last:[&>button]:rounded-b-xl">
                    <button
                      type="button"
                      disabled={!empresa.ativa}
                      onClick={() => entrar(empresa)}
                      className="group flex w-full items-center gap-3 px-4 py-4 text-left transition enabled:cursor-pointer enabled:hover:bg-acao/5 disabled:bg-suave sm:gap-4 sm:px-5"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-linha bg-suave text-texto-secundario transition group-enabled:group-hover:border-acao/40 group-enabled:group-hover:text-acao-escura sm:size-11">
                        <Store size={18} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word leading-snug font-semibold">{empresa.nome}</span>
                        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-texto-suave sm:text-sm">
                          <span>CNPJ {formatarCnpj(empresa.cnpj)}</span>
                          {empresa.telefone && (
                            <span className="wrap-anywhere">
                              {/^[0-9]{10,11}$/.test(empresa.telefone) ? formatarTelefone(empresa.telefone) : empresa.telefone}
                            </span>
                          )}
                        </span>
                      </span>
                      {empresa.ativa ? (
                        <ArrowRight size={18} aria-hidden="true" className="shrink-0 text-icone transition group-hover:text-acao-escura" />
                      ) : (
                        <span className="shrink-0 rounded-md bg-neutro px-2 py-1 text-xs font-medium text-texto-secundario">Inativa</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!carregando && !erroLista && (
              <ControlesPaginacao
                dados={dados} aoMudar={mudarPagina} rotulo="Paginação de barbearias"
                className="border-t border-linha px-4 py-3"
              />
            )}
          </section>

          <section aria-labelledby="titulo-nova-barbearia" className="rounded-xl border border-linha bg-superficie p-5 shadow-sm sm:p-6">
            <h2 id="titulo-nova-barbearia" className="mb-5 text-lg font-semibold">Nova barbearia</h2>
            <form onSubmit={cadastrar} className="space-y-4">
              <label className="block">
                <span className="rotulo">Nome da barbearia</span>
                <input className="campo min-h-11 rounded-lg" autoComplete="organization" required maxLength={191} value={form.nome} onChange={alterar('nome')} />
              </label>
              <label className="block">
                <span className="rotulo">CNPJ</span>
                <input
                  className="campo min-h-11 rounded-lg"
                  required
                  maxLength={18}
                  placeholder="00.000.000/0000-00"
                  value={form.cnpj}
                  onChange={alterar('cnpj')}
                />
              </label>
              <label className="block">
                <span className="rotulo">Telefone <span className="font-normal text-texto-suave">(opcional)</span></span>
                <input className="campo min-h-11 rounded-lg" type="tel" autoComplete="tel" maxLength={191} value={form.telefone} onChange={alterar('telefone')} />
              </label>

              {erroForm && (
                <p className="alerta-erro rounded-lg" role="alert">
                  {erroForm}
                </p>
              )}

              <button type="submit" className="btn-primario mt-1 min-h-11 w-full rounded-lg" disabled={salvando}>
                <Plus size={16} aria-hidden="true" /> {salvando ? 'Salvando…' : 'Cadastrar e entrar'}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  )
}
