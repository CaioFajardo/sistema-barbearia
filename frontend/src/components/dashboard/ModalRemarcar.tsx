import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, ApiError, mensagemDeErro } from '../../services/api'
import type { Agendamento, Profissional } from '../../types'
import {
  dataBR,
  dataISO,
  diaDeAgendaFechada,
  diaEm,
  erroDataAgendamento,
  formatarDataHora,
  formatarHora,
  formatarMoeda,
  mascararData,
} from '../../utils/formatos'

interface Disponibilidade {
  duracaoTotal: number
  horarios: { inicio: string; fim: string }[]
}

export default function ModalRemarcar({
  agendamento,
  aoFechar,
  aoSalvar,
}: {
  agendamento: Agendamento
  aoFechar: () => void
  aoSalvar: (mensagem: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const enviando = useRef(false)
  const ativo = useRef(true)
  const [hoje] = useState(() => diaEm(Date.now()))
  const [profissionais, setProfissionais] = useState<Profissional[]>()
  const [erroProfissionais, setErroProfissionais] = useState('')
  const [tentativaProfissionais, setTentativaProfissionais] = useState(0)
  const [profissionalId, setProfissionalId] = useState(String(agendamento.profissional?.id ?? ''))
  const [digitada, setDigitada] = useState(() => {
    const atual = diaEm(Date.parse(agendamento.inicio))
    return dataBR(atual > hoje ? atual : hoje)
  })
  const [inicio, setInicio] = useState('')
  const [versao, setVersao] = useState(0)
  const [resultado, setResultado] = useState<{ chave: string; dados?: Disponibilidade; erro?: string }>()
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [tentouConfirmar, setTentouConfirmar] = useState(false)

  const data = dataISO(digitada)
  const erroData = erroDataAgendamento(data, hoje)
  const exibirErroData = (tentouConfirmar || digitada.length === 10) && Boolean(erroData)
  // O profissional atual pode ter sido inativado depois da marcação: aí é preciso escolher outro.
  const escolhido = profissionais?.some((p) => String(p.id) === profissionalId) ? profissionalId : ''
  const url = escolhido && data && !erroData
    ? `/agendamentos/${agendamento.id}/disponibilidade?${new URLSearchParams({ profissionalId: escolhido, data })}`
    : ''
  const chave = `${url}#${versao}`
  const consulta = url && resultado?.chave === chave ? resultado : undefined
  const horarioValido = consulta?.dados?.horarios.some((horario) => horario.inicio === inicio)
  let ajudaHorario = tentouConfirmar && !horarioValido ? 'Selecione um horário disponível.' : ''
  if (!url) ajudaHorario = 'Para consultar horários, selecione um profissional ativo e informe uma data válida.'
  else if (!consulta) ajudaHorario = 'Consultando horários… Aguarde para escolher.'
  else if (consulta.erro) ajudaHorario = 'Não foi possível consultar os horários. Consulte novamente.'
  else if (consulta.dados?.horarios.length === 0) {
    ajudaHorario = diaDeAgendaFechada(data)
      ? 'A agenda fecha aos domingos. Escolha outra data.'
      : 'Não há horário livre que comporte o atendimento. Tente outra data ou profissional.'
  }
  const preco = agendamento.servicos.reduce((total, s) => total + s.precoCobrado, 0)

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

  useEffect(() => {
    let atual = true
    api.get<Profissional[]>('/profissionais?ativos=true').then(
      (lista) => {
        if (atual) setProfissionais(lista)
      },
      (falha: unknown) => {
        if (atual) setErroProfissionais(mensagemDeErro(falha))
      },
    )
    return () => {
      atual = false
    }
  }, [tentativaProfissionais])

  useEffect(() => {
    if (!url) return
    let atual = true
    api.get<Disponibilidade>(url).then(
      (dados) => {
        if (atual) setResultado({ chave, dados })
      },
      (falha: unknown) => {
        if (atual) setResultado({ chave, erro: mensagemDeErro(falha) })
      },
    )
    return () => {
      atual = false
    }
  }, [url, chave])

  function trocar(aplicar: () => void) {
    aplicar()
    setInicio('')
    setErro('')
  }

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando.current) return
    setTentouConfirmar(true)
    if (!horarioValido) {
      let campo = consulta?.dados?.horarios.length ? '#remarcar-horario' : '#ajuda-remarcar-horario'
      if (!escolhido) campo = '#remarcar-profissional'
      else if (erroData) campo = '#remarcar-data'
      evento.currentTarget.querySelector<HTMLElement>(campo)?.focus()
      return
    }
    enviando.current = true
    setSalvando(true)
    setErro('')
    try {
      const novo = await api.patch<Agendamento>(`/agendamentos/${agendamento.id}`, {
        profissionalId: Number(escolhido),
        inicio,
      })
      if (ativo.current) aoSalvar(`Agendamento remarcado para ${formatarDataHora(novo.inicio)}.`)
    } catch (falha) {
      if (!ativo.current) return
      setErro(`Não foi possível remarcar o agendamento. ${mensagemDeErro(falha)}`)
      // Horário ocupado (409) ou vencido (400) nesse meio tempo: consulta de novo.
      if (falha instanceof ApiError && (falha.status === 409 || falha.status === 400)) {
        setInicio('')
        setVersao((v) => v + 1)
      }
    } finally {
      enviando.current = false
      if (ativo.current) setSalvando(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="titulo-remarcar"
      onCancel={(evento) => {
        evento.preventDefault()
        if (!enviando.current) aoFechar()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-superficie p-6 text-tinta shadow-xl backdrop:bg-sombra/50"
    >
      <form noValidate onSubmit={confirmar} className="space-y-4">
        <div>
          <h2 id="titulo-remarcar" className="text-xl font-semibold">Remarcar agendamento</h2>
          <p className="mt-2">
            {agendamento.cliente?.nome ?? 'Cliente indisponível'} · marcado para{' '}
            {formatarDataHora(agendamento.inicio)}
          </p>
          <p className="mt-1 text-sm text-texto-secundario">
            Serviços e preço ({formatarMoeda(preco)}) continuam os mesmos.
          </p>
        </div>

        <fieldset disabled={salvando} className="space-y-4">
          <div>
            <label className="rotulo" htmlFor="remarcar-profissional">Profissional</label>
            <select id="remarcar-profissional" className="campo" required value={escolhido}
              aria-describedby="ajuda-remarcar-profissional" aria-invalid={tentouConfirmar && !escolhido}
              onChange={(e) => trocar(() => setProfissionalId(e.target.value))}>
              <option value="">{profissionais ? 'Selecione um profissional' : erroProfissionais ? 'Lista indisponível' : 'Carregando…'}</option>
              {profissionais?.map((profissional) => (
                <option key={profissional.id} value={profissional.id}>{profissional.nome}</option>
              ))}
            </select>
            <div id="ajuda-remarcar-profissional">
              {erroProfissionais && (
                <div className="alerta-erro mt-2">
                  <p role="alert">Não foi possível carregar os profissionais. {erroProfissionais}</p>
                  <button type="button" className="mt-2 underline" onClick={() => {
                    setErroProfissionais('')
                    setTentativaProfissionais((n) => n + 1)
                  }}>Tentar novamente</button>
                </div>
              )}
              {profissionais?.length === 0 && <p className="mt-1 text-sm text-erro">É preciso ter um profissional ativo para remarcar.</p>}
              {profissionais && profissionais.length > 0 && !escolhido && (
                <p className="mt-1 text-sm text-erro">Selecione um profissional ativo para remarcar.</p>
              )}
            </div>
          </div>

          <div>
            <label className="rotulo" htmlFor="remarcar-data">Nova data</label>
            <input id="remarcar-data" className="campo" type="text" inputMode="numeric" required
              placeholder="DD/MM/AAAA" aria-invalid={exibirErroData} aria-describedby="ajuda-remarcar-data" value={digitada}
              onChange={(e) => trocar(() => setDigitada(mascararData(e.target.value)))} />
            <p id="ajuda-remarcar-data" className={`mt-1 text-sm ${exibirErroData ? 'text-erro' : 'text-texto-secundario'}`}>
              {exibirErroData ? erroData : 'Digite a nova data no formato DD/MM/AAAA.'}
            </p>
          </div>

          <div>
            <label className="rotulo" htmlFor="remarcar-horario">Novo horário (Brasília)</label>
            <select id="remarcar-horario" className="campo" required value={horarioValido ? inicio : ''}
              aria-describedby="ajuda-remarcar-horario" aria-invalid={tentouConfirmar && !horarioValido}
              disabled={!consulta?.dados?.horarios.length}
              onChange={(e) => {
                setInicio(e.target.value)
                setErro('')
              }}>
              <option value="">Selecione um horário</option>
              {consulta?.dados?.horarios.map((horario) => (
                <option key={horario.inicio} value={horario.inicio}>{formatarHora(horario.inicio)}</option>
              ))}
            </select>
            <p id="ajuda-remarcar-horario" role="status" tabIndex={-1}
              className={`mt-1 text-sm ${tentouConfirmar && !horarioValido ? 'text-erro' : 'text-texto-secundario'}`}>
              {ajudaHorario}
            </p>
            {consulta?.erro && (
              <div className="alerta-erro mt-2">
                <p role="alert">{consulta.erro}</p>
                <button type="button" className="mt-2 underline" onClick={() => setVersao((v) => v + 1)}>Consultar novamente</button>
              </div>
            )}
          </div>
        </fieldset>

        {erro && <p role="alert" className="alerta-erro">{erro}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secundario" disabled={salvando} onClick={aoFechar}>
            Voltar
          </button>
          <button type="submit" className="btn-primario" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Confirmar remarcação'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
