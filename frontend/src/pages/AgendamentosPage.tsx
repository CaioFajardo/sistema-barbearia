import { CalendarDays } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import ModalNovoCliente, { formatarTelefone } from '../components/ModalNovoCliente'
import { useEmpresa } from '../contexts/EmpresaContext'
import { api, ApiError, mensagemDeErro } from '../services/api'
import type { Agendamento, Cliente, Profissional, Servico } from '../types'
import { formatarMoeda } from '../utils/formatos'

interface Disponibilidade {
  precoTotal: number
  duracaoTotal: number
  horarios: { inicio: string; fim: string }[]
}

interface Cadastros {
  clientes: Cliente[]
  profissionais: Profissional[]
  servicos: Servico[]
}

type Consulta = { dados: Disponibilidade; erro?: never } | { dados?: never; erro: string }

const fuso = 'America/Sao_Paulo'
const dataLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso })
const horaLocal = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, timeStyle: 'short' })
const dataHoraLocal = new Intl.DateTimeFormat('pt-BR', {
  timeZone: fuso,
  dateStyle: 'short',
  timeStyle: 'short',
})

function dataBrasileira(dataIso: string) {
  return dataIso.split('-').reverse().join('/')
}

function dataDaConsulta(dataBrasileira: string) {
  const formato = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dataBrasileira)
  if (!formato) return ''

  const [, dia, mes, ano] = formato
  const iso = `${ano}-${mes}-${dia}`
  const data = new Date(`${iso}T00:00:00Z`)
  return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === iso ? iso : ''
}

export default function AgendamentosPage() {
  const { empresa } = useEmpresa()
  return empresa && <FormularioAgendamento key={empresa.id} />
}

function FormularioAgendamento() {
  const [cadastros, setCadastros] = useState<Cadastros>()
  const [erroCadastros, setErroCadastros] = useState('')
  const [tentativaCadastros, setTentativaCadastros] = useState(0)
  const [clienteId, setClienteId] = useState('')
  const [buscaCliente, setBuscaCliente] = useState('')
  const [novoCliente, setNovoCliente] = useState(false)
  const [profissionalId, setProfissionalId] = useState('')
  const [servicoIds, setServicoIds] = useState<number[]>([])
  const [hoje] = useState(() => dataLocal.format(new Date()))
  const [dataDigitada, setDataDigitada] = useState(() => dataBrasileira(hoje))
  const [inicio, setInicio] = useState('')
  const [versaoConsulta, setVersaoConsulta] = useState(0)
  const [resultado, setResultado] = useState<{ chave: string; consulta: Consulta }>()
  const [confirmando, setConfirmando] = useState(false)
  const [erroConfirmacao, setErroConfirmacao] = useState('')
  const [confirmado, setConfirmado] = useState<Agendamento>()

  const data = dataDaConsulta(dataDigitada)
  const erroData = data && data < hoje
    ? 'Escolha a data de hoje ou uma data futura.'
    : dataDigitada.length === 10 && !data ? 'Informe uma data válida.' : ''
  const parametros = new URLSearchParams({ profissionalId, data })
  servicoIds.forEach((id) => parametros.append('servicoIds', String(id)))
  const consultaUrl = profissionalId && servicoIds.length && data && !erroData
    ? `/agendamentos/disponibilidade?${parametros}`
    : ''
  const chave = `${consultaUrl}#${versaoConsulta}`
  const consulta = resultado?.chave === chave && consultaUrl ? resultado.consulta : undefined
  const horarioValido = consulta?.dados?.horarios.some((horario) => horario.inicio === inicio)

  useEffect(() => {
    let atual = true
    Promise.all([
      api.get<Cliente[]>('/clientes'),
      api.get<Profissional[]>('/profissionais?ativos=true'),
      api.get<Servico[]>('/servicos?ativos=true'),
    ]).then(([clientes, profissionais, servicos]) => {
      if (atual) setCadastros({ clientes, profissionais, servicos })
    }).catch((erro: unknown) => {
      if (atual) setErroCadastros(mensagemDeErro(erro))
    })
    return () => { atual = false }
  }, [tentativaCadastros])

  useEffect(() => {
    if (!consultaUrl) return
    let atual = true
    api.get<Disponibilidade>(consultaUrl).then((dados) => {
      if (!atual) return
      setResultado({ chave, consulta: { dados } })
      setInicio((anterior) => dados.horarios.some((horario) => horario.inicio === anterior) ? anterior : '')
    }).catch((erro: unknown) => {
      if (atual) setResultado({ chave, consulta: { erro: mensagemDeErro(erro) } })
    })
    return () => { atual = false }
  }, [consultaUrl, chave])

  function alterarData(valor: string) {
    const digitos = valor.replace(/\D/g, '').slice(0, 8)
    const partes = [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)]
    setDataDigitada(partes.filter(Boolean).join('/'))
    setErroConfirmacao('')
    setVersaoConsulta((versao) => versao + 1)
  }

  function atualizarAgenda() {
    setInicio('')
    setVersaoConsulta((versao) => versao + 1)
  }

  function clienteCriado(cliente: Cliente) {
    setCadastros((atuais) => atuais && {
      ...atuais,
      clientes: [...atuais.clientes, cliente].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    })
    setBuscaCliente('')
    setClienteId(String(cliente.id))
  }

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (confirmando || !clienteId || !horarioValido) return

    setConfirmando(true)
    setErroConfirmacao('')
    setConfirmado(undefined)
    try {
      const reserva = await api.post<Agendamento>('/agendamentos', {
        clienteId: Number(clienteId),
        profissionalId: Number(profissionalId),
        servicoIds,
        inicio,
      })
      setConfirmado(reserva)
      setClienteId('')
      setBuscaCliente('')
      atualizarAgenda()
    } catch (erro) {
      setErroConfirmacao(mensagemDeErro(erro))
      if (erro instanceof ApiError && erro.status === 409) atualizarAgenda()
    } finally {
      setConfirmando(false)
    }
  }

  const busca = buscaCliente.trim().toLocaleLowerCase('pt-BR')
  const digitos = busca.replace(/\D/g, '')
  const clientesVisiveis = cadastros?.clientes.filter((cliente) =>
    String(cliente.id) === clienteId ||
    cliente.nome.toLocaleLowerCase('pt-BR').includes(busca) ||
    (digitos && cliente.telefone.includes(digitos)),
  )

  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Novo agendamento</h1>

      {confirmado && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Agendamento confirmado para {confirmado.cliente.nome} com {confirmado.profissional.nome} em {dataHoraLocal.format(new Date(confirmado.inicio))}.
        </p>
      )}

      {erroCadastros && (
        <div className="alerta-erro">
          <p role="alert">{erroCadastros}</p>
          <button type="button" className="mt-2 underline" onClick={() => {
            setErroCadastros('')
            setTentativaCadastros((tentativa) => tentativa + 1)
          }}>Tentar novamente</button>
        </div>
      )}
      {!cadastros && !erroCadastros && <p role="status">Carregando cadastros…</p>}

      {cadastros && (
        <form onSubmit={confirmar} className="cartao space-y-5">
          <fieldset disabled={confirmando} className="space-y-5">
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="busca-cliente" className="rotulo">Buscar cliente</label>
                <button type="button" className="btn-secundario" onClick={() => setNovoCliente(true)}>
                  Novo cliente
                </button>
              </div>
              <input id="busca-cliente" className="campo mb-2" type="search" value={buscaCliente}
                onChange={(e) => setBuscaCliente(e.target.value)} placeholder="Nome ou telefone" />
              <label htmlFor="cliente" className="rotulo">Cliente</label>
              <select required id="cliente" className="campo" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                <option value="">{clientesVisiveis?.length ? 'Selecione um cliente' : 'Nenhum cliente encontrado'}</option>
                {clientesVisiveis?.map((cliente) => (
                  <option key={cliente.id} value={cliente.id}>{cliente.nome} · {formatarTelefone(cliente.telefone)}</option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profissional" className="rotulo">Profissional</label>
                <select required id="profissional" className="campo" value={profissionalId} onChange={(e) => {
                  setErroConfirmacao('')
                  setProfissionalId(e.target.value)
                  setVersaoConsulta((versao) => versao + 1)
                }}>
                  <option value="">{cadastros.profissionais.length ? 'Selecione um profissional' : 'Nenhum profissional ativo'}</option>
                  {cadastros.profissionais.map((profissional) => (
                    <option key={profissional.id} value={profissional.id}>{profissional.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="data-agendamento" className="rotulo">Data</label>
                <div className="relative">
                  <input required id="data-agendamento" className="campo pr-12" type="text"
                    inputMode="numeric" placeholder="DD/MM/AAAA" aria-invalid={Boolean(erroData)}
                    aria-describedby={erroData ? 'erro-data-agendamento' : undefined}
                    value={dataDigitada} onChange={(e) => alterarData(e.target.value)} />
                  <div className="absolute inset-y-1 right-1 flex w-10 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 focus-within:ring-2 focus-within:ring-slate-700">
                    <CalendarDays size={17} aria-hidden="true" />
                    <input type="date" aria-label="Escolher data no calendário" min={hoje}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      value={data && !erroData ? data : ''}
                      onClick={(e) => {
                        if (!e.currentTarget.showPicker) return
                        e.preventDefault()
                        e.currentTarget.showPicker()
                      }}
                      onKeyDown={(e) => {
                        if ((e.key !== 'Enter' && e.key !== ' ') || !e.currentTarget.showPicker) return
                        e.preventDefault()
                        e.currentTarget.showPicker()
                      }}
                      onChange={(e) => alterarData(dataBrasileira(e.target.value))} />
                  </div>
                </div>
                {erroData && <p id="erro-data-agendamento" className="mt-1 text-sm text-red-700">{erroData}</p>}
              </div>
            </div>

            <fieldset>
              <legend className="rotulo">Serviços</legend>
              {cadastros.servicos.length === 0 && <p className="text-sm text-slate-600">Nenhum serviço ativo.</p>}
              <div className="grid gap-2 sm:grid-cols-2">
                {cadastros.servicos.map((servico) => (
                  <label key={servico.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm">
                    <input className="mt-0.5" type="checkbox" checked={servicoIds.includes(servico.id)}
                      onChange={(e) => {
                        const marcado = e.target.checked
                        setErroConfirmacao('')
                        setServicoIds((ids) => marcado ? [...ids, servico.id] : ids.filter((id) => id !== servico.id))
                        setVersaoConsulta((versao) => versao + 1)
                      }} />
                    <span>{servico.nome}<span className="block text-slate-500">{formatarMoeda(servico.preco)} · {servico.duracaoMin} min</span></span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="horario" className="rotulo">Horário livre (8h às 18h, Brasília)</label>
              <select id="horario" required className="campo" value={horarioValido ? inicio : ''}
                disabled={!consulta?.dados?.horarios.length} onChange={(e) => {
                  setErroConfirmacao('')
                  setInicio(e.target.value)
                }}>
                <option value="">Selecione um horário</option>
                {consulta?.dados?.horarios.map((horario) => (
                  <option key={horario.inicio} value={horario.inicio}>{horaLocal.format(new Date(horario.inicio))}</option>
                ))}
              </select>
              {!consultaUrl && <p className="mt-2 text-sm text-slate-600">Selecione profissional, data e ao menos um serviço.</p>}
              {consultaUrl && !consulta && <p role="status" className="mt-2 text-sm">Consultando horários…</p>}
              {consulta?.dados?.horarios.length === 0 && <p role="status" className="mt-2 text-sm">Não há horários livres para esta data e estes serviços.</p>}
              {consulta?.erro && (
                <div className="alerta-erro mt-2">
                  <p role="alert">{consulta.erro}</p>
                  <button type="button" className="mt-2 underline" onClick={atualizarAgenda}>Consultar novamente</button>
                </div>
              )}
            </div>
          </fieldset>

          {erroConfirmacao && <p role="alert" className="alerta-erro">{erroConfirmacao}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div aria-live="polite" className="text-sm">
              {consulta?.dados && (
                <>
                  <p>Total <strong>{formatarMoeda(consulta.dados.precoTotal)}</strong></p>
                  <p>Duração <strong>{consulta.dados.duracaoTotal} min</strong></p>
                </>
              )}
            </div>
            <button type="submit" className="btn-primario" disabled={confirmando || !clienteId || !horarioValido}>
              {confirmando ? 'Confirmando…' : 'Confirmar agendamento'}
            </button>
          </div>
        </form>
      )}

      <ModalNovoCliente aberto={novoCliente} onFechar={() => setNovoCliente(false)} onClienteCriado={clienteCriado} />
    </section>
  )
}
