import { Pencil, Plus, Power, PowerOff } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { usePaginacao } from '../../hooks/usePaginacao'
import { api, mensagemDeErro } from '../../services/api'
import ControlesPaginacao from '../ControlesPaginacao'
import ModalDeCadastro, { type CampoDoFormulario } from './ModalDeCadastro'

interface Registro {
  id: number
  nome: string
  ativo: boolean
}

interface Props<T extends Registro> {
  titulo: string
  /** Nome no singular, em minúsculas (ex.: "serviço"). */
  singular: string
  /** Caminho da API e também da tela (ex.: "/servicos"). */
  recurso: string
  /** Colunas exibidas entre o nome e a situação. */
  colunas?: { titulo: string; valor: (registro: T) => ReactNode }[]
  campos: CampoDoFormulario<T>[]
  /** Mostrado na confirmação, explicando o efeito de inativar. */
  avisoDeInativacao: string
}

const FILTROS = [
  { id: 'todos', texto: 'Todos', aceita: () => true },
  { id: 'ativos', texto: 'Ativos', aceita: (r: Registro) => r.ativo },
  { id: 'inativos', texto: 'Inativos', aceita: (r: Registro) => !r.ativo },
] as const

type Filtro = (typeof FILTROS)[number]['id']

/** Listagem, cadastro, edição e ativação/inativação. Nada é excluído. */
export default function TelaDeCadastro<T extends Registro>({
  titulo,
  singular,
  recurso,
  colunas = [],
  campos,
  avisoDeInativacao,
}: Props<T>) {
  const [registros, setRegistros] = useState<T[] | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [erroDaLista, setErroDaLista] = useState('')
  const [erroDaSituacao, setErroDaSituacao] = useState('')
  const [alterando, setAlterando] = useState<number[]>([])
  const [editando, setEditando] = useState<T>()
  const navigate = useNavigate()
  const novo = useLocation().pathname.endsWith('/novo')
  // undefined: formulário fechado; null: novo cadastro.
  const noFormulario = novo ? null : editando

  function fecharFormulario() {
    setEditando(undefined)
    if (novo) navigate(recurso, { replace: true })
  }

  const carregar = useCallback(
    () =>
      api.get<T[]>(recurso).then(
        (lista) => {
          setRegistros(lista)
          setErroDaLista('')
        },
        (erro) => setErroDaLista(mensagemDeErro(erro)),
      ),
    [recurso],
  )

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function salvar(dados: Record<string, unknown>) {
    // Erros sobem para o modal, que os exibe sem perder o que foi digitado.
    if (noFormulario) await api.patch(`${recurso}/${noFormulario.id}`, dados)
    else await api.post(recurso, dados)
    fecharFormulario()
    await carregar()
  }

  async function alterarSituacao(registro: T) {
    if (registro.ativo && !confirm(`Inativar "${registro.nome}"?\n\n${avisoDeInativacao}`)) return

    setAlterando((ids) => [...ids, registro.id])
    setErroDaSituacao('')
    try {
      await api.patch(`${recurso}/${registro.id}`, { ativo: !registro.ativo })
      await carregar()
    } catch (erro) {
      setErroDaSituacao(mensagemDeErro(erro))
    } finally {
      setAlterando((ids) => ids.filter((id) => id !== registro.id))
    }
  }

  const filtroAtual = FILTROS.find((f) => f.id === filtro)!
  const filtrados = registros?.filter(filtroAtual.aceita) ?? []
  const { dados, visiveis, mudarPagina } = usePaginacao(filtrados)

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{titulo}</h1>
        <button type="button" className="btn-primario" onClick={() => navigate(`${recurso}/novo`)}>
          <Plus size={16} /> Novo {singular}
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação">
        {FILTROS.map(({ id, texto, aceita }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filtro === id}
            className={filtro === id ? 'btn-primario' : 'btn-secundario'}
            onClick={() => {
              setFiltro(id)
              mudarPagina(0)
            }}
          >
            {texto}
            {registros && ` (${registros.filter(aceita).length})`}
          </button>
        ))}
      </div>

      {erroDaLista && (
        <div className="alerta-erro mt-4" role="alert">
          <p>{erroDaLista}</p>
          <button type="button" className="btn-secundario mt-3" onClick={() => void carregar()}>
            Tentar novamente
          </button>
        </div>
      )}
      {erroDaSituacao && (
        <p className="alerta-erro mt-4" role="alert">
          {erroDaSituacao}
        </p>
      )}

      {registros === null ? (
        !erroDaLista && <p className="mt-6 text-sm text-texto-suave">Carregando…</p>
      ) : visiveis.length === 0 ? (
        <p className="cartao mt-4 text-sm text-texto-secundario">
          {registros.length === 0
            ? `Nenhum ${singular} cadastrado.`
            : `Nenhum registro em "${filtroAtual.texto}".`}
        </p>
      ) : (
        <div className="cartao mt-4 overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-linha text-xs text-texto-suave uppercase">
              <tr>
                <th className="px-4 py-3">Nome</th>
                {colunas.map((coluna) => (
                  <th key={coluna.titulo} className="px-4 py-3">
                    {coluna.titulo}
                  </th>
                ))}
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suave">
              {visiveis.map((registro) => (
                <tr key={registro.id} className={registro.ativo ? '' : 'bg-suave text-texto-suave'}>
                  <td className="px-4 py-3 font-medium break-all">{registro.nome}</td>
                  {colunas.map((coluna) => (
                    <td key={coluna.titulo} className="px-4 py-3 whitespace-nowrap">
                      {coluna.valor(registro)}
                    </td>
                  ))}
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-1 text-xs font-semibold ${
                        registro.ativo
                          ? 'bg-sucesso text-white'
                          : 'bg-neutro text-texto'
                      }`}
                    >
                      {registro.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        className="btn-secundario"
                        aria-label={`Editar ${registro.nome}`}
                        onClick={() => setEditando(registro)}
                      >
                        <Pencil size={14} /> Editar
                      </button>
                      <button
                        type="button"
                        className="btn-secundario w-28"
                        aria-label={`${registro.ativo ? 'Inativar' : 'Ativar'} ${registro.nome}`}
                        disabled={alterando.includes(registro.id)}
                        onClick={() => void alterarSituacao(registro)}
                      >
                        {registro.ativo ? <PowerOff size={14} /> : <Power size={14} />}
                        {registro.ativo ? 'Inativar' : 'Ativar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ControlesPaginacao dados={dados} aoMudar={mudarPagina} rotulo={`Paginação de ${titulo.toLocaleLowerCase('pt-BR')}`} className="mt-3" />

      {noFormulario !== undefined && (
        <ModalDeCadastro
          titulo={noFormulario ? `Editar ${singular}` : `Novo ${singular}`}
          campos={campos}
          registro={noFormulario}
          onSalvar={salvar}
          onFechar={fecharFormulario}
        />
      )}
    </section>
  )
}
