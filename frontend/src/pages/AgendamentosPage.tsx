import { CalendarDays } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import ModalConfirmarAgendamento, { type ResumoAgendamento } from '../components/ModalConfirmarAgendamento'
import ModalNovoCliente from '../components/ModalNovoCliente'
import SeletorCliente from '../components/SeletorCliente'
import { useEmpresa } from '../contexts/EmpresaContext'
import { api, ApiError, mensagemDeErro } from '../services/api'
import type { Agendamento, Cliente, Empresa, Profissional, Servico } from '../types'
import { dataBR, dataISO, diaDeAgendaFechada, erroDataAgendamento, formatarMoeda, mascararData } from '../utils/formatos'
import { useFormularioPendente } from '../utils/formularioPendente'

interface Disponibilidade {
  precoTotal: number
  duracaoTotal: number
  /** `profissionalId` só vem quando a consulta é com qualquer profissional. */
  horarios: { inicio: string; fim: string; profissionalId?: number }[]
}

interface Cadastros {
  clientes: Cliente[]
  profissionais: Profissional[]
  servicos: Servico[]
}

type Consulta = { dados: Disponibilidade; erro?: never } | { dados?: never; erro: string }

/** Valor do campo "Profissional" quando tanto faz quem atende. */
const QUALQUER = 'qualquer'

const fuso = 'America/Sao_Paulo'
const dataLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso })
const horaLocal = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, timeStyle: 'short' })
const dataHoraLocal = new Intl.DateTimeFormat('pt-BR', {
  timeZone: fuso,
  dateStyle: 'short',
  timeStyle: 'short',
})

export default function AgendamentosPage() {
  const { empresa } = useEmpresa()
  return empresa && <FormularioAgendamento key={empresa.id} empresa={empresa} />
}

function FormularioAgendamento({ empresa }: { empresa: Empresa }) {
  const [cadastros, setCadastros] = useState<Cadastros>()
  const [erroCadastros, setErroCadastros] = useState('')
  const [tentativaCadastros, setTentativaCadastros] = useState(0)
  const [clienteId, setClienteId] = useState('')
  const [novoCliente, setNovoCliente] = useState(false)
  const [profissionalId, setProfissionalId] = useState('')
  const [servicoIds, setServicoIds] = useState<number[]>([])
  const [hoje] = useState(() => dataLocal.format(new Date()))
  const [dataDigitada, setDataDigitada] = useState(() => dataBR(hoje))
  const [inicio, setInicio] = useState('')
  const [versaoConsulta, setVersaoConsulta] = useState(0)
  const [resultado, setResultado] = useState<{ chave: string; consulta: Consulta }>()
  const [resumo, setResumo] = useState<ResumoAgendamento>()
  const enviando = useRef(false)
  const [confirmando, setConfirmando] = useState(false)
  const [erroConfirmacao, setErroConfirmacao] = useState('')
  const [confirmado, setConfirmado] = useState<Agendamento>()
  const [alterado, setAlterado] = useState(false)
  const [tentouRevisar, setTentouRevisar] = useState(false)
  const [dataTocada, setDataTocada] = useState(false)
  useFormularioPendente(alterado)

  const data = dataISO(dataDigitada)
  const erroData = erroDataAgendamento(data, hoje)
  const exibirErroData = (tentouRevisar || dataTocada || dataDigitada.length === 10) && Boolean(erroData)
  const consultaUrl = profissionalId && servicoIds.length && data && !erroData
    ? `/agendamentos/disponibilidade?${new URLSearchParams([
        ...(profissionalId === QUALQUER ? [] : [['profissionalId', profissionalId]]),
        ['data', data],
        ...servicoIds.map((id) => ['servicoIds', String(id)]),
      ])}`
    : ''
  const chave = `${consultaUrl}#${versaoConsulta}`
  const consulta = resultado?.chave === chave && consultaUrl ? resultado.consulta : undefined
  const horarioEscolhido = consulta?.dados?.horarios.find((horario) => horario.inicio === inicio)
  const horarioValido = Boolean(horarioEscolhido)
  const erroCliente = clienteId ? '' : cadastros?.clientes.length
    ? 'Selecione um cliente na lista de resultados.'
    : 'Cadastre um cliente para continuar.'
  const erroProfissional = profissionalId ? '' : 'Selecione um profissional ou escolha Qualquer profissional.'
  const erroServicos = servicoIds.length ? '' : 'Selecione pelo menos um serviço.'
  let ajudaHorario = 'Escolha um dos horários disponíveis.'
  if (!consultaUrl) ajudaHorario = 'Para consultar horários, selecione o profissional, informe uma data válida e marque pelo menos um serviço.'
  else if (!consulta) ajudaHorario = 'Consultando horários… Aguarde para escolher.'
  else if (consulta.erro) ajudaHorario = 'Não foi possível consultar os horários. Consulte novamente.'
  else if (consulta.dados?.horarios.length === 0) {
    ajudaHorario = diaDeAgendaFechada(data)
      ? 'A agenda fecha aos domingos. Escolha outra data.'
      : 'Não há horário livre que comporte os serviços selecionados. Tente outra data, profissional ou combinação de serviços.'
  }
  const nomeDe = (id?: number) => cadastros?.profissionais.find((p) => p.id === id)?.nome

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
    }).catch((erro: unknown) => {
      if (atual) setResultado({ chave, consulta: { erro: mensagemDeErro(erro) } })
    })
    return () => { atual = false }
  }, [consultaUrl, chave])

  function alterarData(valor: string) {
    const novaData = mascararData(valor)
    if (novaData === dataDigitada) return
    setDataDigitada(novaData)
    setErroConfirmacao('')
    atualizarAgenda()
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
    setClienteId(String(cliente.id))
    setAlterado(true)
  }

  function revisar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (resumo || !cadastros) return
    setTentouRevisar(true)
    const campos = [
      [erroCliente, '#cliente-agendamento'],
      [erroProfissional, '#profissional'],
      [erroData, '#data-agendamento'],
      [erroServicos, '#servicos-agendamento input, #cadastrar-servico-agendamento'],
      [!horarioValido, consulta?.dados?.horarios.length ? '#horario' : '#ajuda-horario'],
    ] as const
    const primeiroInvalido = campos.find(([erro]) => erro)
    if (primeiroInvalido) {
      evento.currentTarget.querySelector<HTMLElement>(primeiroInvalido[1])?.focus()
      return
    }
    if (!consulta?.dados || !horarioEscolhido) return

    const cliente = cadastros.clientes.find((item) => item.id === Number(clienteId))
    const idProfissional = horarioEscolhido.profissionalId ?? Number(profissionalId)
    const profissional = cadastros.profissionais.find((item) => item.id === idProfissional)
    const servicos = servicoIds
      .map((id) => cadastros.servicos.find((item) => item.id === id))
      .filter((item) => item !== undefined)
    if (!cliente || !profissional || servicos.length !== servicoIds.length) {
      setErroConfirmacao('Um cliente, profissional ou serviço selecionado não está mais na lista. Atualize a página e selecione os dados novamente.')
      return
    }

    setErroConfirmacao('')
    setTentouRevisar(false)
    setResumo({
      empresa,
      cliente,
      profissional,
      qualquerProfissional: profissionalId === QUALQUER,
      servicos,
      inicio: horarioEscolhido.inicio,
      fim: horarioEscolhido.fim,
      precoTotal: consulta.dados.precoTotal,
      duracaoTotal: consulta.dados.duracaoTotal,
    })
  }

  function modificar() {
    setErroConfirmacao('')
    setResumo(undefined)
  }

  function cancelarCriacao() {
    modificar()
    setClienteId('')
    setProfissionalId('')
    setServicoIds([])
    setDataDigitada(dataBR(hoje))
    setDataTocada(false)
    setAlterado(false)
    atualizarAgenda()
  }

  async function confirmar() {
    if (!resumo || enviando.current) return

    enviando.current = true
    setConfirmando(true)
    setErroConfirmacao('')
    setConfirmado(undefined)
    try {
      const reserva = await api.post<Agendamento>('/agendamentos', {
        clienteId: resumo.cliente.id,
        profissionalId: resumo.profissional.id,
        servicoIds: resumo.servicos.map((servico) => servico.id),
        inicio: resumo.inicio,
      }, { empresaId: resumo.empresa.id })
      setResumo(undefined)
      setConfirmado(reserva)
      setAlterado(false)
      setClienteId('')
      atualizarAgenda()
    } catch (erro) {
      setErroConfirmacao(`Não foi possível confirmar o agendamento. ${mensagemDeErro(erro)}`)
      // 409: o horário foi ocupado. 400: pode ter vencido enquanto a tela estava aberta.
      if (erro instanceof ApiError && (erro.status === 409 || erro.status === 400)) {
        setResumo(undefined)
        atualizarAgenda()
      }
    } finally {
      enviando.current = false
      setConfirmando(false)
    }
  }

  return (
    <section className="@container space-y-4">
      <h1 className="text-2xl font-bold">Novo agendamento</h1>

      {confirmado && (
        <p role="status" className="border border-sucesso bg-superficie px-4 py-3 text-sm text-sucesso">
          Agendamento confirmado para {confirmado.cliente.nome} com {confirmado.profissional.nome} em {dataHoraLocal.format(new Date(confirmado.inicio))}.
        </p>
      )}

      {erroCadastros && (
        <div className="alerta-erro">
          <p role="alert">Não foi possível carregar os cadastros para agendar. {erroCadastros}</p>
          <button type="button" className="mt-2 underline" onClick={() => {
            setErroCadastros('')
            setTentativaCadastros((tentativa) => tentativa + 1)
          }}>Tentar novamente</button>
        </div>
      )}
      {!cadastros && !erroCadastros && <p role="status">Carregando cadastros…</p>}

      {cadastros && (
        <form noValidate onSubmit={revisar} onChange={() => setAlterado(true)} className="cartao space-y-5">
          <fieldset disabled={confirmando} className="grid min-w-0 gap-5 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="@3xl:col-span-full">
              <SeletorCliente clientes={cadastros.clientes} clienteId={clienteId} erro={tentouRevisar ? erroCliente : ''}
                onSelecionar={(id) => {
                  if (id) setAlterado(true)
                  setClienteId(id)
                  setErroConfirmacao('')
                }}
                onNovoCliente={() => setNovoCliente(true)} />
            </div>

            <div className="grid gap-4 @lg:grid-cols-2 @3xl:col-span-full">
              <div>
                <label htmlFor="profissional" className="rotulo">Profissional</label>
                <select required id="profissional" className="campo" value={profissionalId}
                  aria-invalid={tentouRevisar && Boolean(erroProfissional)} aria-describedby="ajuda-profissional"
                  onChange={(e) => {
                    setErroConfirmacao('')
                    setProfissionalId(e.target.value)
                    atualizarAgenda()
                  }}>
                  <option value="">{cadastros.profissionais.length ? 'Selecione um profissional' : 'Nenhum profissional ativo'}</option>
                  {cadastros.profissionais.length > 0 && <option value={QUALQUER}>Qualquer profissional</option>}
                  {cadastros.profissionais.map((profissional) => (
                    <option key={profissional.id} value={profissional.id}>{profissional.nome}</option>
                  ))}
                </select>
                <p id="ajuda-profissional" className={`mt-1 text-sm ${tentouRevisar && erroProfissional ? 'text-erro' : 'text-texto-secundario'}`}>
                  {cadastros.profissionais.length === 0
                    ? <>É preciso ter um profissional ativo. <Link to="/profissionais" className="underline">Abrir profissionais</Link></>
                    : (tentouRevisar && erroProfissional) || 'Use Qualquer profissional para buscar horários com toda a equipe.'}
                </p>
              </div>
              <div>
                <label htmlFor="data-agendamento" className="rotulo">Data</label>
                <div className="relative">
                  <input required id="data-agendamento" className="campo pr-12" type="text"
                    inputMode="numeric" placeholder="DD/MM/AAAA" aria-invalid={exibirErroData}
                    aria-describedby="ajuda-data-agendamento" onBlur={() => setDataTocada(true)}
                    value={dataDigitada} onChange={(e) => alterarData(e.target.value)} />
                  <div className="absolute inset-y-1 right-1 flex w-10 items-center justify-center text-texto-secundario hover:bg-neutro focus-within:ring-2 focus-within:ring-acao-escura">
                    <CalendarDays size={17} aria-hidden="true" />
                    <input type="date" aria-label="Escolher data no calendário" min={hoje}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      value={erroData ? '' : data}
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
                      onChange={(e) => alterarData(dataBR(e.target.value))} />
                  </div>
                </div>
                <p id="ajuda-data-agendamento" className={`mt-1 text-sm ${exibirErroData ? 'text-erro' : 'text-texto-secundario'}`}>
                  {exibirErroData ? erroData : 'Digite no formato DD/MM/AAAA ou escolha no calendário.'}
                </p>
              </div>
            </div>

            <fieldset id="servicos-agendamento" className="min-w-0">
              <legend className="rotulo">Serviços (um ou mais)</legend>
              {cadastros.servicos.length === 0 ? (
                <p className="text-sm text-texto-secundario">
                  É preciso ter um serviço ativo. <Link id="cadastrar-servico-agendamento" to="/servicos" className="underline">Abrir serviços</Link>
                </p>
              ) : tentouRevisar && erroServicos && (
                <p id="ajuda-servicos-agendamento" className="mb-2 text-sm text-erro">{erroServicos}</p>
              )}
              <div className="grid gap-2 @lg:grid-cols-2">
                {cadastros.servicos.map((servico) => (
                  <label key={servico.id} className="flex cursor-pointer items-start gap-2 border border-linha p-3 text-sm">
                    <input className="mt-0.5" type="checkbox" checked={servicoIds.includes(servico.id)}
                      aria-describedby={tentouRevisar && erroServicos ? 'ajuda-servicos-agendamento' : undefined}
                      onChange={(e) => {
                        const marcado = e.target.checked
                        setErroConfirmacao('')
                        setServicoIds((ids) => marcado ? [...ids, servico.id] : ids.filter((id) => id !== servico.id))
                        atualizarAgenda()
                      }} />
                    <span className="min-w-0 wrap-break-word">{servico.nome}<span className="block text-texto-suave">{formatarMoeda(servico.preco)} · {servico.duracaoMin} min</span></span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="horario" className="rotulo">Horário livre (Brasília)</label>
              <select id="horario" required className="campo" value={horarioValido ? inicio : ''}
                aria-describedby="ajuda-horario" aria-invalid={tentouRevisar && !horarioValido}
                disabled={!consulta?.dados?.horarios.length} onChange={(e) => {
                  setErroConfirmacao('')
                  setInicio(e.target.value)
                }}>
                <option value="">Selecione um horário</option>
                {consulta?.dados?.horarios.map((horario) => (
                  <option key={horario.inicio} value={horario.inicio}>
                    {horaLocal.format(new Date(horario.inicio))}
                    {horario.profissionalId !== undefined && ` · ${nomeDe(horario.profissionalId) ?? 'profissional'}`}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-sm text-texto-secundario">Segunda a sexta, das 8h às 18h, com pausa para almoço das 12h às 13h. Sábado, das 8h às 12h. Domingo fechado.</p>
              <p id="ajuda-horario" role="status" tabIndex={-1}
                className={`mt-2 text-sm ${tentouRevisar && !horarioValido ? 'text-erro' : 'text-texto-secundario'}`}>
                {tentouRevisar && !horarioValido && consulta?.dados?.horarios.length ? 'Selecione um horário disponível.' : ajudaHorario}
              </p>
              {consulta?.erro && (
                <div className="alerta-erro mt-2">
                  <p role="alert">{consulta.erro}</p>
                  <button type="button" className="mt-2 underline" onClick={atualizarAgenda}>Consultar novamente</button>
                </div>
              )}
            </div>
          </fieldset>

          {!resumo && erroConfirmacao && <p role="alert" className="alerta-erro">{erroConfirmacao}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha pt-4">
            <div aria-live="polite" className="text-sm">
              {consulta?.dados && (
                <>
                  <p>Total <strong>{formatarMoeda(consulta.dados.precoTotal)}</strong></p>
                  <p>Duração <strong>{consulta.dados.duracaoTotal} min</strong></p>
                </>
              )}
            </div>
            <button type="submit" className="btn-primario" disabled={confirmando}>
              Revisar agendamento
            </button>
          </div>
        </form>
      )}

      <ModalNovoCliente aberto={novoCliente} onFechar={() => setNovoCliente(false)} onClienteCriado={clienteCriado} />
      {resumo && (
        <ModalConfirmarAgendamento
          resumo={resumo}
          salvando={confirmando}
          erro={erroConfirmacao}
          aoConfirmar={confirmar}
          aoModificar={modificar}
          aoCancelar={cancelarCriacao}
        />
      )}
    </section>
  )
}
