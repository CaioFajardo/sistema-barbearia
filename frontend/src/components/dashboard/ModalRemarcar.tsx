import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, ApiError, mensagemDeErro } from '../../services/api'
import type { Agendamento, Profissional } from '../../types'
import {
  dataBR,
  dataISO,
  diaEm,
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

  const data = dataISO(digitada)
  const erroData = data && data < hoje
    ? 'Escolha a data de hoje ou uma data futura.'
    : digitada.length === 10 && !data ? 'Informe uma data válida.' : ''
  // O profissional atual pode ter sido inativado depois da marcação: aí é preciso escolher outro.
  const escolhido = profissionais?.some((p) => String(p.id) === profissionalId) ? profissionalId : ''
  const url = escolhido && data && !erroData
    ? `/agendamentos/${agendamento.id}/disponibilidade?${new URLSearchParams({ profissionalId: escolhido, data })}`
    : ''
  const chave = `${url}#${versao}`
  const consulta = url && resultado?.chave === chave ? resultado : undefined
  const horarioValido = consulta?.dados?.horarios.some((horario) => horario.inicio === inicio)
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
        if (atual) setErro(mensagemDeErro(falha))
      },
    )
    return () => {
      atual = false
    }
  }, [])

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

  async function confirmar(evento: FormEvent) {
    evento.preventDefault()
    if (enviando.current || !horarioValido) return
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
      setErro(mensagemDeErro(falha))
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
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50"
    >
      <form onSubmit={confirmar} className="space-y-4">
        <div>
          <h2 id="titulo-remarcar" className="text-xl font-semibold">Remarcar agendamento</h2>
          <p className="mt-2">
            {agendamento.cliente?.nome ?? 'Cliente indisponível'} · marcado para{' '}
            {formatarDataHora(agendamento.inicio)}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Serviços e preço ({formatarMoeda(preco)}) continuam os mesmos.
          </p>
        </div>

        <fieldset disabled={salvando} className="space-y-4">
          <div>
            <label className="rotulo" htmlFor="remarcar-profissional">Profissional</label>
            <select id="remarcar-profissional" className="campo" required value={escolhido}
              onChange={(e) => trocar(() => setProfissionalId(e.target.value))}>
              <option value="">{profissionais ? 'Selecione um profissional' : 'Carregando…'}</option>
              {profissionais?.map((profissional) => (
                <option key={profissional.id} value={profissional.id}>{profissional.nome}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="rotulo" htmlFor="remarcar-data">Nova data</label>
            <input id="remarcar-data" className="campo" type="text" inputMode="numeric" required
              placeholder="DD/MM/AAAA" aria-invalid={Boolean(erroData)} value={digitada}
              onChange={(e) => trocar(() => setDigitada(mascararData(e.target.value)))} />
            {erroData && <p className="mt-1 text-sm text-red-700">{erroData}</p>}
          </div>

          <div>
            <label className="rotulo" htmlFor="remarcar-horario">Novo horário (Brasília)</label>
            <select id="remarcar-horario" className="campo" required value={horarioValido ? inicio : ''}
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
            {url && !consulta && <p role="status" className="mt-1 text-sm">Consultando horários…</p>}
            {consulta?.dados?.horarios.length === 0 && (
              <p role="status" className="mt-1 text-sm">Não há horários livres nesta data.</p>
            )}
            {consulta?.erro && <p role="alert" className="alerta-erro mt-2">{consulta.erro}</p>}
          </div>
        </fieldset>

        {erro && <p role="alert" className="alerta-erro">{erro}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secundario" disabled={salvando} onClick={aoFechar}>
            Voltar
          </button>
          <button type="submit" className="btn-primario" disabled={salvando || !horarioValido}>
            {salvando ? 'Salvando…' : 'Confirmar remarcação'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
