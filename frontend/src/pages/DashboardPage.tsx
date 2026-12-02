import { ArrowRight, CalendarClock, ChevronDown, CircleAlert, Plus, RefreshCw, Scissors } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Disponibilidade from '../components/dashboard/Disponibilidade'
import ModalFinalizar, { type Acao } from '../components/dashboard/ModalFinalizar'
import ModalRemarcar from '../components/dashboard/ModalRemarcar'
import { useEmpresa } from '../contexts/EmpresaContext'
import { api, CHAVE_EMPRESA_ID, mensagemDeErro } from '../services/api'
import type { Agendamento } from '../types'
import { dataBR, diaEm, formatarHora, formatarMoeda } from '../utils/formatos'
import { situacaoDe } from '../utils/situacao'

const dataDoPainel = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const indicadores = [
  { id: 'hoje', rotulo: 'Próximos hoje', Icone: CalendarClock },
  { id: 'andamento', rotulo: 'Em andamento', Icone: Scissors },
  { id: 'atrasados', rotulo: 'Atrasados', Icone: CircleAlert },
] as const

type Fila = (typeof indicadores)[number]['id'] | 'futuros'

const filas: Record<Fila, { titulo: string; vazio: string }> = {
  hoje: { titulo: 'Próximos atendimentos de hoje', vazio: 'Nenhum outro atendimento marcado para hoje.' },
  andamento: { titulo: 'Atendimentos em andamento', vazio: 'Nenhum atendimento em andamento.' },
  atrasados: { titulo: 'Agendamentos atrasados', vazio: 'Nenhum horário encerrado aguardando registro.' },
  futuros: { titulo: 'Agendamentos dos próximos dias', vazio: 'Nenhum atendimento marcado para os próximos dias.' },
}

const porPagina = 6

export default function DashboardPage() {
  const { empresa } = useEmpresa()
  return empresa ? <DashboardEmpresa key={empresa.id} empresaId={empresa.id} /> : null
}

function DashboardEmpresa({ empresaId }: { empresaId: number }) {
  const [agora, setAgora] = useState(Date.now)
  const [versao, setVersao] = useState(0)
  const [aviso, setAviso] = useState('')
  const [fila, setFila] = useState<Fila>('hoje')
  const [pagina, setPagina] = useState(0)
  const [verDisponibilidade, setVerDisponibilidade] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  function atualizar(mensagem = '') {
    setAgora(Date.now())
    setAviso(mensagem)
    setVersao((v) => v + 1)
  }

  function abrirFila(proximaFila: Fila) {
    setFila(proximaFila)
    setPagina(0)
  }

  return (
    <section className="@container space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Resumo do dia</h1>
          <p className="mt-1 text-sm text-texto-secundario first-letter:uppercase">{dataDoPainel.format(agora)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secundario" onClick={() => atualizar()}>
            <RefreshCw size={14} aria-hidden="true" /> Atualizar
          </button>
          <Link className="btn-primario" to="/agendamentos/novo">
            <Plus size={16} aria-hidden="true" /> Novo agendamento
          </Link>
        </div>
      </header>

      {aviso && <p role="status" className="border border-sucesso bg-superficie p-3 text-sm text-sucesso">{aviso}</p>}
      <Painel
        key={versao}
        empresaId={empresaId}
        agora={agora}
        fila={fila}
        pagina={pagina}
        aoAbrirFila={abrirFila}
        aoMudarPagina={setPagina}
        aoAtualizar={atualizar}
        verDisponibilidade={verDisponibilidade}
        aoAlternarDisponibilidade={() => setVerDisponibilidade((aberta) => !aberta)}
      />
    </section>
  )
}

function Painel({
  empresaId,
  agora,
  fila,
  pagina,
  aoAbrirFila,
  aoMudarPagina,
  aoAtualizar,
  verDisponibilidade,
  aoAlternarDisponibilidade,
}: {
  empresaId: number
  agora: number
  fila: Fila
  pagina: number
  aoAbrirFila: (fila: Fila) => void
  aoMudarPagina: (pagina: number) => void
  aoAtualizar: (mensagem?: string) => void
  verDisponibilidade: boolean
  aoAlternarDisponibilidade: () => void
}) {
  const [itens, setItens] = useState<Agendamento[]>()
  const [erro, setErro] = useState('')
  const [selecionado, setSelecionado] = useState<{ agendamento: Agendamento; acao: Acao }>()
  const [remarcando, setRemarcando] = useState<Agendamento>()

  useEffect(() => {
    let ativo = true
    const atual = () => ativo && localStorage.getItem(CHAVE_EMPRESA_ID) === String(empresaId)
    api
      .get<Agendamento[]>('/agendamentos?filtro=pendentes')
      .then((resultado) => {
        if (atual()) setItens(resultado)
      })
      .catch((falha: unknown) => {
        if (atual()) setErro(mensagemDeErro(falha))
      })
    return () => {
      ativo = false
    }
  }, [empresaId])

  if (erro) {
    return (
      <div role="alert" className="alerta-erro flex flex-wrap items-center gap-3">
        {erro}
        <button type="button" className="btn-secundario" onClick={() => aoAtualizar()}>
          Tentar novamente
        </button>
      </div>
    )
  }
  if (!itens) return <p role="status" className="cartao">Carregando agendamentos…</p>

  const hoje = diaEm(agora)
  const listas: Record<Fila, Agendamento[]> = { hoje: [], andamento: [], atrasados: [], futuros: [] }
  for (const item of itens) {
    const situacao = situacaoDe(item, agora)
    if (situacao === 'Atrasado') listas.atrasados.push(item)
    if (situacao === 'Em andamento') listas.andamento.push(item)
    if (situacao === 'Agendado') {
      const destino = diaEm(Date.parse(item.inicio)) === hoje ? 'hoje' : 'futuros'
      listas[destino].push(item)
    }
  }
  const lista = listas[fila]
  const totalPaginas = Math.max(1, Math.ceil(lista.length / porPagina))
  const paginaAtual = Math.min(pagina, totalPaginas - 1)
  const inicioPagina = paginaAtual * porPagina
  const visiveis = lista.slice(inicioPagina, inicioPagina + porPagina)

  return (
    <>
      <div role="group" aria-label="Filtrar atendimentos" className="grid gap-2 @sm:grid-cols-3">
        {indicadores.map(({ id, rotulo, Icone }) => {
          const urgente = id === 'atrasados' && listas.atrasados.length > 0
          return (
            <button
              key={id}
              type="button"
              aria-pressed={id === fila}
              aria-controls="fila-atendimentos"
              onClick={() => aoAbrirFila(id)}
              className={`flex min-w-0 cursor-pointer items-center gap-3 border border-b-2 bg-superficie px-3 py-2 text-left hover:bg-suave @lg:px-4 @lg:py-3 ${
                id === fila ? 'border-linha border-b-acao-escura' : 'border-linha'
              }`}
            >
              <Icone size={18} aria-hidden="true" className={`shrink-0 ${urgente ? 'text-erro' : 'text-icone'}`} />
              <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 @sm:block">
                <span className="block text-sm font-medium text-texto-secundario">{rotulo}</span>
                <span className={`block text-2xl font-semibold tabular-nums ${urgente ? 'text-erro' : 'text-tinta'}`}>
                  {listas[id].length}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <section id="fila-atendimentos" aria-labelledby="titulo-fila" className="border border-linha bg-superficie">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <h2 id="titulo-fila" className="text-lg font-semibold">{filas[fila].titulo}</h2>
          <Link to="/agendamentos" className="inline-flex items-center gap-1.5 text-sm font-medium text-acao-escura hover:underline">
            Abrir agenda <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </header>

        {visiveis.length === 0 ? (
          <p className="border-t border-linha px-4 py-5 text-sm text-texto-secundario">{filas[fila].vazio}</p>
        ) : (
          <ul className="divide-y divide-linha border-t border-linha">
            {visiveis.map((item) => (
              <LinhaAtendimento
                key={item.id}
                item={item}
                mostrarData={diaEm(Date.parse(item.inicio)) !== hoje}
                podeFinalizar={Date.parse(item.inicio) <= agora}
                aoRemarcar={() => setRemarcando(item)}
                aoFinalizar={(acao) => setSelecionado({ agendamento: item, acao })}
              />
            ))}
          </ul>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-linha px-4 py-2.5">
          <button
            type="button"
            className="cursor-pointer text-sm font-medium text-acao-escura hover:underline"
            aria-controls="fila-atendimentos"
            onClick={() => aoAbrirFila(fila === 'futuros' ? 'hoje' : 'futuros')}
          >
            {fila === 'futuros' ? 'Voltar para hoje' : 'Ver próximos dias'}
          </button>
          {totalPaginas > 1 && (
            <div role="group" aria-label="Paginação da fila" className="flex flex-wrap items-center gap-2">
              <span role="status" className="mr-1 text-sm text-texto-secundario">
                {inicioPagina + 1}–{inicioPagina + visiveis.length} de {lista.length}
              </span>
              <button
                type="button"
                className="btn-secundario"
                disabled={paginaAtual === 0}
                onClick={() => aoMudarPagina(paginaAtual - 1)}
              >
                Anterior
              </button>
              <button
                type="button"
                className="btn-secundario"
                disabled={paginaAtual + 1 === totalPaginas}
                onClick={() => aoMudarPagina(paginaAtual + 1)}
              >
                Próxima
              </button>
            </div>
          )}
        </footer>
      </section>

      <section className="border border-linha bg-superficie">
        <h2>
          <button
            type="button"
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold hover:bg-suave"
            aria-expanded={verDisponibilidade}
            aria-controls="disponibilidade-equipe"
            onClick={aoAlternarDisponibilidade}
          >
            Disponibilidade da equipe nos próximos 90 minutos
            <ChevronDown size={16} aria-hidden="true" className={verDisponibilidade ? 'shrink-0 rotate-180' : 'shrink-0'} />
          </button>
        </h2>
        <div id="disponibilidade-equipe" hidden={!verDisponibilidade}>
          {verDisponibilidade && <Disponibilidade reservas={itens} agora={agora} />}
        </div>
      </section>

      {remarcando && (
        <ModalRemarcar
          agendamento={remarcando}
          aoFechar={() => setRemarcando(undefined)}
          aoSalvar={aoAtualizar}
        />
      )}

      {selecionado && (
        <ModalFinalizar
          agendamento={selecionado.agendamento}
          acao={selecionado.acao}
          aoFechar={() => setSelecionado(undefined)}
          aoSalvar={aoAtualizar}
        />
      )}
    </>
  )
}

function LinhaAtendimento({
  item,
  mostrarData,
  podeFinalizar,
  aoRemarcar,
  aoFinalizar,
}: {
  item: Agendamento
  mostrarData: boolean
  podeFinalizar: boolean
  aoRemarcar: () => void
  aoFinalizar: (acao: Acao) => void
}) {
  const cliente = item.cliente?.nome ?? 'Cliente indisponível'
  const profissional = item.profissional?.nome ?? 'Profissional indisponível'
  const servicos = item.servicos.map(({ servico }) => servico?.nome ?? 'Serviço indisponível').join(', ')
  const valor = item.servicos.reduce((total, servico) => total + servico.precoCobrado, 0)

  return (
    <li>
      <details name="detalhes-atendimento" className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-suave [&::-webkit-details-marker]:hidden">
          <span className="w-15 shrink-0 self-start text-sm tabular-nums">
            <span className="block text-xs text-texto-suave">Horário</span>
            <time dateTime={item.inicio} className="font-semibold">{formatarHora(item.inicio)}</time>
            {mostrarData && (
              <span className="block text-xs font-normal text-texto-secundario">
                {dataBR(diaEm(Date.parse(item.inicio)))}
              </span>
            )}
          </span>
          <span className="grid min-w-0 flex-1 gap-x-4 gap-y-2 @md:grid-cols-2">
            <span className="min-w-0">
              <span className="block text-xs text-texto-suave">Cliente</span>
              <span className="block wrap-break-word text-sm font-semibold">{cliente}</span>
            </span>
            <span className="min-w-0">
              <span className="block text-xs text-texto-suave">Profissional</span>
              <span className="block wrap-break-word text-sm text-texto">{profissional}</span>
            </span>
          </span>
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-icone group-open:rotate-180" />
        </summary>
        <div className="space-y-2 bg-suave px-4 pb-3 pt-2 @md:pl-[5.5rem]">
          <p className="text-sm text-texto-secundario">
            {formatarHora(item.inicio)}–{formatarHora(item.fim)} · {servicos || 'Sem serviços'} · {formatarMoeda(valor)}
          </p>
          <div className="flex flex-wrap gap-2">
            {podeFinalizar && (
              <>
                <button type="button" className="btn-primario" onClick={() => aoFinalizar('CONCLUIDO')}>Concluir</button>
                <button type="button" className="btn-secundario" onClick={() => aoFinalizar('FALTOU')}>Registrar falta</button>
              </>
            )}
            <button type="button" className="btn-secundario" onClick={aoRemarcar}>Remarcar</button>
            <button type="button" className="btn-secundario" onClick={() => aoFinalizar('CANCELADO')}>Cancelar</button>
          </div>
        </div>
      </details>
    </li>
  )
}
