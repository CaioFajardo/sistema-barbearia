import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CartaoAgendamento from '../components/CartaoAgendamento'
import ModalFinalizar, { type Acao } from '../components/dashboard/ModalFinalizar'
import ModalRemarcar from '../components/dashboard/ModalRemarcar'
import { useEmpresa } from '../contexts/EmpresaContext'
import { api, CHAVE_EMPRESA_ID, mensagemDeErro } from '../services/api'
import type { Agendamento, Profissional } from '../types'
import { diaEm } from '../utils/formatos'
import { situacaoDe, type Situacao } from '../utils/situacao'

const fuso = 'America/Sao_Paulo'
const formatadorHora = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, timeStyle: 'short' })
const minuto = 60_000
const passo = 5 * minuto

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
    if (ocupados.some((item) => inicio < Date.parse(item.fim) && fim > Date.parse(item.inicio))) continue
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
    <DashboardEmpresa key={empresa.id} empresaId={empresa.id} nome={empresa.nome} />
  ) : null
}

function DashboardEmpresa({ empresaId, nome }: { empresaId: number; nome: string }) {
  const [agora, setAgora] = useState(Date.now)
  const [versao, setVersao] = useState(0)
  const [aviso, setAviso] = useState('')
  const navigate = useNavigate()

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
          <p className="mt-1 text-texto-secundario">{nome}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-secundario" onClick={() => atualizar()}>
            Atualizar
          </button>
          <button type="button" className="btn-primario" onClick={() => navigate('/agendamentos/novo')}>
            <Plus size={16} /> Novo agendamento
          </button>
        </div>
      </div>

      {aviso && <p role="status" className="border border-sucesso bg-superficie p-3 text-sucesso">{aviso}</p>}
      <Pendentes key={versao} empresaId={empresaId} agora={agora} aoAtualizar={atualizar} />
    </section>
  )
}

function Disponibilidade({ reservas, agora }: { reservas: Agendamento[]; agora: number }) {
  const [profissionais, setProfissionais] = useState<Profissional[]>()
  const [erro, setErro] = useState('')

  useEffect(() => {
    let atual = true
    api
      .get<Profissional[]>('/profissionais?ativos=true')
      .then((lista) => {
        if (atual) setProfissionais(lista)
      })
      .catch((falha: unknown) => {
        if (atual) setErro(mensagemDeErro(falha))
      })
    return () => {
      atual = false
    }
  }, [])

  const livres = profissionais
    ?.map((profissional) => ({
      profissional,
      janelas: janelasLivres(profissional, reservas, agora),
    }))
    .filter(({ janelas }) => janelas.length)
    .sort((a, b) => a.janelas[0].inicio - b.janelas[0].inicio || a.profissional.nome.localeCompare(b.profissional.nome))

  return (
    <section className="cartao space-y-3">
      <div>
        <h2 className="font-semibold">Profissionais disponíveis nos próximos 90 minutos</h2>
        <p className="mt-1 text-sm text-texto-secundario">
          {formatadorHora.format(agora)} – {formatadorHora.format(agora + 90 * minuto)} · horário de Brasília
        </p>
      </div>
      {erro && <p role="alert" className="alerta-erro">{erro}</p>}
      {!erro && !profissionais && <p role="status" className="text-sm">Consultando disponibilidade…</p>}
      {livres?.length === 0 && <p className="text-sm text-texto-secundario">Nenhum profissional com horário livre nesse período.</p>}
      {livres && livres.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {livres.map(({ profissional, janelas }) => (
            <li key={profissional.id} className="border border-linha px-3 py-2">
              <p className="font-medium">{profissional.nome}</p>
              <p className="text-sm text-sucesso">
                {janelas.map(({ inicio, fim }) => formatadorHora.format(inicio) + '–' + formatadorHora.format(fim)).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Todos os agendamentos ainda não finalizados, de qualquer data. */
function Pendentes({
  empresaId,
  agora,
  aoAtualizar,
}: {
  empresaId: number
  agora: number
  aoAtualizar: (mensagem?: string) => void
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

  if (erro)
    return (
      <div role="alert" className="alerta-erro">
        {erro}
        <button type="button" className="btn-secundario ml-3" onClick={() => aoAtualizar()}>
          Tentar novamente
        </button>
      </div>
    )
  if (!itens)
    return (
      <p role="status" className="cartao">
        Carregando agendamentos…
      </p>
    )

  const hoje = diaEm(agora)
  const classificados = itens.map((item) => ({ item, situacao: situacaoDe(item, agora) }))
  const com = (situacao: Situacao) => classificados.filter((c) => c.situacao === situacao)
  const diaDe = (item: Agendamento) => diaEm(Date.parse(item.inicio))
  const secoes = [
    { titulo: 'Atrasados', vazio: 'Nenhum agendamento atrasado.', lista: com('Atrasado') },
    { titulo: 'Em andamento', vazio: 'Nenhum atendimento em andamento.', lista: com('Em andamento') },
    {
      titulo: 'Hoje',
      vazio: 'Nada mais marcado para hoje.',
      lista: com('Agendado').filter(({ item }) => diaDe(item) === hoje),
    },
    {
      titulo: 'Próximos dias',
      vazio: 'Nada marcado para os próximos dias.',
      lista: com('Agendado').filter(({ item }) => diaDe(item) > hoje),
    },
  ]

  return (
    <div className="space-y-5">
      <Disponibilidade reservas={itens} agora={agora} />

      {secoes.map(({ titulo, vazio, lista }) => {
        const urgente = titulo === 'Atrasados' && lista.length > 0
        return (
          <section key={titulo} className="space-y-3">
            <h2 className={`flex items-center gap-2 text-lg font-semibold ${urgente ? 'text-erro' : ''}`}>
              {titulo}
              <span
                className={`px-2.5 py-0.5 text-sm ${
                  urgente ? 'bg-erro text-white' : 'bg-neutro text-texto'
                }`}
              >
                {lista.length}
              </span>
            </h2>
            {urgente && (
              <p className="text-sm text-erro">
                O horário já terminou. Registre se o atendimento foi concluído, se houve falta ou cancele.
              </p>
            )}
            {lista.length === 0 && <p className="text-sm text-texto-secundario">{vazio}</p>}
            {lista.map(({ item, situacao }) => {
              const botao = (acao: Acao, texto: string, classe: string) => (
                <button
                  type="button"
                  className={classe}
                  aria-label={`${texto}: ${item.cliente?.nome ?? 'cliente indisponível'}`}
                  onClick={() => setSelecionado({ agendamento: item, acao })}
                >
                  {texto}
                </button>
              )
              return (
                <CartaoAgendamento key={item.id} agendamento={item} situacao={situacao}>
                  <button
                    type="button"
                    className="btn-secundario"
                    aria-label={`Remarcar: ${item.cliente?.nome ?? 'cliente indisponível'}`}
                    onClick={() => setRemarcando(item)}
                  >
                    Remarcar
                  </button>
                  {botao('CANCELADO', 'Cancelar', 'btn-secundario')}
                  {/* A API recusa concluir ou marcar falta antes do início. */}
                  {Date.parse(item.inicio) <= agora && (
                    <>
                      {botao('FALTOU', 'Não compareceu', 'btn-secundario')}
                      {botao('CONCLUIDO', 'Concluir', 'btn-primario')}
                    </>
                  )}
                </CartaoAgendamento>
              )
            })}
          </section>
        )
      })}

      {remarcando && (
        <ModalRemarcar
          agendamento={remarcando}
          aoFechar={() => setRemarcando(undefined)}
          aoSalvar={(mensagem) => {
            setRemarcando(undefined)
            aoAtualizar(mensagem)
          }}
        />
      )}

      {selecionado && (
        <ModalFinalizar
          agendamento={selecionado.agendamento}
          acao={selecionado.acao}
          aoFechar={() => setSelecionado(undefined)}
          aoSalvar={(mensagem) => {
            setSelecionado(undefined)
            aoAtualizar(mensagem)
          }}
        />
      )}
    </div>
  )
}
