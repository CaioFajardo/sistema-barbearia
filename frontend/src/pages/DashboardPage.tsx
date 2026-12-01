// Responsável: Pessoa 2 (Dashboard).
import { useEffect, useState } from 'react'
import { useEmpresa } from '../contexts/EmpresaContext'
import { api, CHAVE_EMPRESA_ID, mensagemDeErro } from '../services/api'
import type { Agendamento } from '../types'
import { formatarDataHora, formatarMoeda } from '../utils/formatos'
import ModalFinalizar from '../components/dashboard/ModalFinalizar'

type Filtro = 'pendentes' | 'atrasados' | 'todos'
const filtros: { valor: Filtro; nome: string }[] = [
  { valor: 'pendentes', nome: 'Pendentes' },
  { valor: 'atrasados', nome: 'Atrasados' },
  { valor: 'todos', nome: 'Todos' },
]
const nomes = {
  AGENDADO: 'Agendado',
  CONCLUIDO: 'Concluído',
  CANCELADO: 'Cancelado',
  FALTOU: 'Não compareceu',
}
function hoje() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  return ['year', 'month', 'day']
    .map((tipo) => partes.find((p) => p.type === tipo)?.value)
    .join('-')
}

export default function DashboardPage() {
  const { empresa } = useEmpresa()
  // Uma troca de empresa descarta lista, requisições e modal anteriores.
  return empresa ? (
    <DashboardEmpresa
      key={empresa.id}
      empresaId={empresa.id}
      nome={empresa.nome}
    />
  ) : null
}

function DashboardEmpresa({
  empresaId,
  nome,
}: {
  empresaId: number
  nome: string
}) {
  const [data, setData] = useState(hoje)
  const [filtro, setFiltro] = useState<Filtro>('pendentes')
  const [versao, setVersao] = useState(0)
  const consulta = `${empresaId}:${data}:${filtro}:${versao}`
  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Dashboard operacional</h1>
        <p className="mt-1 text-slate-600">
          {nome} · Acompanhe e finalize os atendimentos.
        </p>
      </div>
      <div className="cartao flex flex-wrap items-end gap-3">
        <div>
          <label className="rotulo" htmlFor="data-dashboard">
            Data (São Paulo)
          </label>
          <input
            id="data-dashboard"
            type="date"
            className="campo"
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </div>
        <button className="btn-secundario" onClick={() => setData(hoje())}>
          Hoje
        </button>
        <button className="btn-secundario" onClick={() => setData('')}>
          Todas as datas
        </button>
        <div
          role="group"
          aria-label="Situação dos agendamentos"
          className="flex flex-wrap gap-2"
        >
          {filtros.map((item) => (
            <button
              key={item.valor}
              aria-pressed={filtro === item.valor}
              className={
                filtro === item.valor ? 'btn-primario' : 'btn-secundario'
              }
              onClick={() => setFiltro(item.valor)}
            >
              {item.nome}
            </button>
          ))}
        </div>
        <button
          className="btn-secundario"
          onClick={() => setVersao((v) => v + 1)}
        >
          Atualizar
        </button>
      </div>
      <p className="text-sm text-slate-600">
        Pendentes: ainda agendados. Atrasados: pendentes cujo horário de início
        já passou. Sem data selecionada, a busca inclui todos os dias.
      </p>
      <ListaAgendamentos
        key={consulta}
        empresaId={empresaId}
        data={data}
        filtro={filtro}
      />
    </section>
  )
}

function ListaAgendamentos({
  empresaId,
  data,
  filtro,
}: {
  empresaId: number
  data: string
  filtro: Filtro
}) {
  const [itens, setItens] = useState<Agendamento[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [selecionado, setSelecionado] = useState<Agendamento | null>(null)
  const [versao, setVersao] = useState(0)
  const [aviso, setAviso] = useState('')
  const [agora, setAgora] = useState(() => Date.now())
  function recarregar() {
    setCarregando(true)
    setErro('')
    setVersao((v) => v + 1)
  }

  useEffect(() => {
    let ativo = true
    const atual = () =>
      ativo && localStorage.getItem(CHAVE_EMPRESA_ID) === String(empresaId)
    const parametros = new URLSearchParams({ filtro })
    if (data) parametros.set('data', data)
    api
      .get<Agendamento[]>(`/agendamentos?${parametros}`)
      .then((resultado) => {
        if (atual()) {
          setItens(resultado)
          setAgora(Date.now())
        }
      })
      .catch((falha) => {
        if (atual()) setErro(mensagemDeErro(falha))
      })
      .finally(() => {
        if (atual()) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [empresaId, data, filtro, versao])

  if (carregando)
    return (
      <p role="status" className="cartao">
        Carregando agendamentos…
      </p>
    )
  if (erro)
    return (
      <div role="alert" className="alerta-erro">
        {erro}
        <button className="btn-secundario ml-3" onClick={recarregar}>
          Tentar novamente
        </button>
      </div>
    )
  return (
    <div className="space-y-3">
      {aviso && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-emerald-800"
        >
          {aviso}
        </p>
      )}
      <p role="status" className="text-sm text-slate-600">
        {itens.length} agendamento(s) encontrado(s)
      </p>
      {itens.length === 0 && (
        <p className="cartao">
          Nenhum agendamento para os filtros selecionados.
        </p>
      )}
      {itens.map((item) => {
        const atrasado =
          item.status === 'AGENDADO' && new Date(item.inicio).getTime() < agora
        return (
          <article
            key={item.id}
            className="cartao flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <h2 className="font-semibold">
                {item.cliente?.nome ?? 'Cliente indisponível'}
              </h2>
              <p className="text-sm">
                {formatarDataHora(item.inicio)} ·{' '}
                {item.profissional?.nome ?? 'Profissional indisponível'}
              </p>
              <p className="text-sm text-slate-600">
                {item.servicos
                  .map((s) => s.servico?.nome ?? 'Serviço indisponível')
                  .join(', ') || 'Sem serviços'}{' '}
                ·{' '}
                {formatarMoeda(
                  item.servicos.reduce((total, s) => total + s.precoCobrado, 0),
                )}
              </p>
              <span
                className={
                  atrasado
                    ? 'text-sm font-medium text-amber-700'
                    : 'text-sm text-slate-600'
                }
              >
                {nomes[item.status]}
                {atrasado ? ' · Atrasado' : ''}
              </span>
            </div>
            {item.status === 'AGENDADO' && (
              <button
                className="btn-primario"
                aria-label={`Finalizar agendamento de ${item.cliente?.nome ?? 'cliente indisponível'}`}
                onClick={() => setSelecionado(item)}
              >
                Finalizar
              </button>
            )}
          </article>
        )
      })}
      {selecionado && (
        <ModalFinalizar
          agendamento={selecionado}
          aoFechar={() => setSelecionado(null)}
          aoSalvar={() => {
            setSelecionado(null)
            setAviso('Agendamento finalizado com sucesso.')
            recarregar()
          }}
        />
      )}
    </div>
  )
}
