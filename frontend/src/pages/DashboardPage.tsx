// Responsável: Pessoa 2 (Dashboard).
import { useEffect, useState } from 'react'
import { useEmpresa } from '../contexts/EmpresaContext'
import { api, CHAVE_EMPRESA_ID, mensagemDeErro } from '../services/api'
import type { Agendamento, Profissional } from '../types'
import { formatarDataHora, formatarMoeda } from '../utils/formatos'
import ModalFinalizar from '../components/dashboard/ModalFinalizar'

type Filtro = 'andamento' | 'cancelado' | 'concluido' | 'pendente' | 'hoje' | 'ontem'
const filtros: { valor: Filtro; nome: string }[] = [
  { valor: 'andamento', nome: 'Em andamento' },
  { valor: 'cancelado', nome: 'Cancelado' },
  { valor: 'concluido', nome: 'Concluído' },
  { valor: 'pendente', nome: 'Pendente' },
  { valor: 'hoje', nome: 'Atendidos hoje' },
  { valor: 'ontem', nome: 'Atendidos ontem' },
]
const fuso = 'America/Sao_Paulo'
const formatadorDia = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso })
const formatadorHora = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, timeStyle: 'short' })
const minuto = 60_000
const passo = 5 * minuto

const dataBR = (iso: string) => iso.split('-').reverse().join('/')
const diaEm = (instante: number) => formatadorDia.format(instante)
function dataISO(valor: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) return ''
  const iso = valor.split('/').reverse().join('-')
  const instante = Date.parse(iso + 'T00:00:00Z')
  return Number.isFinite(instante) && new Date(instante).toISOString().slice(0, 10) === iso ? iso : ''
}

function emAndamento(item: Agendamento, agora: number) {
  return item.status === 'AGENDADO' && Date.parse(item.inicio) <= agora && agora < Date.parse(item.fim)
}

function janelasLivres(profissional: Profissional, reservas: Agendamento[], agora: number) {
  const dia = diaEm(agora)
  const meiaNoite = Date.parse(dia + 'T00:00:00-03:00')
  const semana = new Date(meiaNoite).getUTCDay()
  const janelas: { inicio: number; fim: number }[] = []
  if (semana === 0) return janelas
  const abertura = meiaNoite + 480 * minuto
  const limite = Math.min(agora + 90 * minuto, meiaNoite + (semana === 6 ? 720 : 1080) * minuto)
  const ocupados = reservas.filter((item) => item.status === 'AGENDADO' && item.profissional?.id === profissional.id)
  for (let inicio = Math.max(abertura, Math.floor(agora / passo) * passo + passo); inicio + passo <= limite; inicio += passo) {
    const fim = inicio + passo
    if (ocupados.some((item) => inicio - minuto < Date.parse(item.fim) && fim + minuto > Date.parse(item.inicio))) continue
    const anterior = janelas.at(-1)
    if (anterior?.fim === inicio) anterior.fim = fim
    else janelas.push({ inicio, fim })
  }
  return janelas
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

function DashboardEmpresa({ empresaId, nome }: { empresaId: number; nome: string }) {
  const [agora, setAgora] = useState(Date.now)
  const [data, setData] = useState(() => dataBR(diaEm(Date.now())))
  const [filtro, setFiltro] = useState<Filtro>('pendente')
  const [versao, setVersao] = useState(0)
  const [aviso, setAviso] = useState('')
  const hoje = diaEm(agora)
  const periodoFixo = filtro === 'hoje' || filtro === 'ontem'
  const dataConsulta = periodoFixo ? diaEm(agora - (filtro === 'ontem' ? 1440 * minuto : 0)) : dataISO(data)
  const dataInvalida = !periodoFixo && Boolean(data && !dataConsulta)

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  function atualizar(mensagem = '') {
    setAgora(Date.now())
    setAviso(mensagem)
    setVersao((v) => v + 1)
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard operacional</h1>
          <p className="mt-1 text-slate-600">{nome}</p>
        </div>
        <button type="button" className="btn-secundario" onClick={() => atualizar()}>Atualizar</button>
      </div>

      <Disponibilidade key={hoje + ':' + versao} dia={hoje} agora={agora} />

      <div className="cartao space-y-4">
        <h2 className="font-semibold">Agendamentos</h2>
        <div role="group" aria-label="Visões de agendamentos"
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:grid-cols-3 xl:grid-cols-6">
          {filtros.map((item) => (
            <button key={item.valor} type="button" aria-pressed={filtro === item.valor}
              className={`rounded-md px-2 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 ${
                filtro === item.valor ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'
              }`}
              onClick={() => setFiltro(item.valor)}>
              {item.nome}
            </button>
          ))}
        </div>
        <div className="border-t border-slate-200 pt-3">
          <label className="rotulo" htmlFor="data-dashboard">Data (Brasília)</label>
          <div className="flex flex-wrap gap-2">
            <input id="data-dashboard" type="text" inputMode="numeric" placeholder="DD/MM/AAAA"
              className="campo max-w-40" value={periodoFixo ? dataBR(dataConsulta) : data}
              readOnly={periodoFixo} aria-invalid={dataInvalida}
              onChange={(e) => {
                const digitos = e.target.value.replace(/\D/g, '').slice(0, 8)
                setData([digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)].filter(Boolean).join('/'))
              }} />
            {!periodoFixo && <>
              <button type="button" className="btn-secundario" onClick={() => setData(dataBR(hoje))}>Hoje</button>
              <button type="button" className="btn-secundario" onClick={() => setData('')}>Todas as datas</button>
            </>}
          </div>
          {dataInvalida && <p className="mt-1 text-sm text-red-700">Informe uma data válida em DD/MM/AAAA.</p>}
        </div>
      </div>
      {aviso && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-800">{aviso}</p>}
      {!dataInvalida && <ListaAgendamentos
        key={`${empresaId}:${dataConsulta}:${versao}`}
        empresaId={empresaId} data={dataConsulta} filtro={filtro} agora={agora} aoSalvar={atualizar} />}
    </section>
  )
}

function Disponibilidade({ dia, agora }: { dia: string; agora: number }) {
  const [dados, setDados] = useState<{ profissionais: Profissional[]; reservas: Agendamento[] }>()
  const [erro, setErro] = useState('')
  useEffect(() => {
    let atual = true
    Promise.all([
      api.get<Profissional[]>('/profissionais?ativos=true'),
      api.get<Agendamento[]>('/agendamentos?filtro=pendentes&data=' + dia),
    ]).then(([profissionais, reservas]) => {
      if (atual) setDados({ profissionais, reservas })
    }).catch((falha: unknown) => {
      if (atual) setErro(mensagemDeErro(falha))
    })
    return () => { atual = false }
  }, [dia])

  const livres = dados?.profissionais.map((profissional) => ({
    profissional,
    janelas: janelasLivres(profissional, dados.reservas, agora),
  })).filter(({ janelas }) => janelas.length)
    .sort((a, b) => a.janelas[0].inicio - b.janelas[0].inicio || a.profissional.nome.localeCompare(b.profissional.nome))

  return (
    <section className="cartao space-y-3">
      <div>
        <h2 className="font-semibold">Profissionais disponíveis nos próximos 90 minutos</h2>
        <p className="mt-1 text-sm text-slate-600">
          {formatadorHora.format(agora)} – {formatadorHora.format(agora + 90 * minuto)} · horário de Brasília
        </p>
      </div>
      {erro && <p role="alert" className="alerta-erro">{erro}</p>}
      {!erro && !dados && <p role="status" className="text-sm">Consultando disponibilidade…</p>}
      {livres?.length === 0 && <p className="text-sm text-slate-600">Nenhum profissional com horário livre nesse período.</p>}
      {livres && livres.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {livres.map(({ profissional, janelas }) => (
            <li key={profissional.id} className="rounded-lg border border-slate-200 px-3 py-2">
              <p className="font-medium">{profissional.nome}</p>
              <p className="text-sm text-emerald-800">
                {janelas.map(({ inicio, fim }) => formatadorHora.format(inicio) + '–' + formatadorHora.format(fim)).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ListaAgendamentos({
  empresaId,
  data,
  filtro,
  agora,
  aoSalvar,
}: {
  empresaId: number
  data: string
  filtro: Filtro
  agora: number
  aoSalvar: (mensagem: string) => void
}) {
  const [itens, setItens] = useState<Agendamento[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [selecionado, setSelecionado] = useState<{ agendamento: Agendamento; cancelando: boolean } | null>(null)
  const [versao, setVersao] = useState(0)
  function recarregar() {
    setCarregando(true)
    setErro('')
    setVersao((v) => v + 1)
  }

  useEffect(() => {
    let ativo = true
    const atual = () =>
      ativo && localStorage.getItem(CHAVE_EMPRESA_ID) === String(empresaId)
    const parametros = new URLSearchParams({ filtro: 'todos' })
    if (data) parametros.set('data', data)
    api
      .get<Agendamento[]>(`/agendamentos?${parametros}`)
      .then((resultado) => {
        if (atual()) {
          setItens(resultado)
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
  }, [empresaId, data, versao])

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
  const visiveis = itens.filter((item) => {
    if (filtro === 'andamento') return emAndamento(item, agora)
    if (filtro === 'pendente') return item.status === 'AGENDADO' && !emAndamento(item, agora)
    if (filtro === 'cancelado') return item.status === 'CANCELADO'
    return item.status === 'CONCLUIDO'
  })
  return (
    <div className="space-y-3">
      <p role="status" className="text-sm text-slate-600">
        {visiveis.length} agendamento(s) encontrado(s)
      </p>
      {visiveis.length === 0 && (
        <p className="cartao">
          Nenhum agendamento para os filtros selecionados.
        </p>
      )}
      {visiveis.map((item) => {
        const nomeSituacao = filtros.find((opcao) => opcao.valor === filtro)?.nome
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
              <span className="text-sm font-medium text-slate-600">{item.status === 'CONCLUIDO' ? 'Concluído' : nomeSituacao}</span>
              {item.motivoCancelamento && (
                <p className="break-words text-sm text-slate-600">Motivo do cancelamento: {item.motivoCancelamento}</p>
              )}
            </div>
            {item.status === 'AGENDADO' && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secundario"
                  aria-label={`Cancelar agendamento de ${item.cliente?.nome ?? 'cliente indisponível'}`}
                  onClick={() => setSelecionado({ agendamento: item, cancelando: true })}>
                  Cancelar
                </button>
              <button
                className="btn-primario"
                aria-label={`Finalizar agendamento de ${item.cliente?.nome ?? 'cliente indisponível'}`}
                onClick={() => setSelecionado({ agendamento: item, cancelando: false })}
              >
                Finalizar
              </button>
              </div>
            )}
          </article>
        )
      })}
      {selecionado && (
        <ModalFinalizar
          agendamento={selecionado.agendamento}
          cancelando={selecionado.cancelando}
          aoFechar={() => setSelecionado(null)}
          aoSalvar={() => {
            setSelecionado(null)
            aoSalvar(selecionado.cancelando ? 'Agendamento cancelado com sucesso.' : 'Agendamento finalizado com sucesso.')
          }}
        />
      )}
    </div>
  )
}
