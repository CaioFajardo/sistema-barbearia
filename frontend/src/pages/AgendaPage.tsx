// Consulta de um dia, com o histórico. As ações sobre os pendentes ficam no Dashboard.
import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CartaoAgendamento from '../components/CartaoAgendamento'
import ControlesPaginacao from '../components/ControlesPaginacao'
import { useEmpresa } from '../contexts/EmpresaContext'
import { usePaginacao } from '../hooks/usePaginacao'
import { api, mensagemDeErro } from '../services/api'
import type { Agendamento } from '../types'
import { dataBR, dataISO, diaEm, mascararData } from '../utils/formatos'
import { situacaoDe } from '../utils/situacao'

const UM_DIA = 24 * 60 * 60_000
const ATALHOS = [
  { nome: 'Ontem', dias: -1 },
  { nome: 'Hoje', dias: 0 },
  { nome: 'Amanhã', dias: 1 },
]

export default function AgendaPage() {
  const { empresa } = useEmpresa()
  return empresa && <Agenda key={empresa.id} />
}

function Agenda() {
  const [digitada, setDigitada] = useState(() => dataBR(diaEm(Date.now())))
  const [versao, setVersao] = useState(0)
  const navigate = useNavigate()
  const data = dataISO(digitada)
  const recarregar = () => setVersao((v) => v + 1)

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Agenda</h1>
        <div className="flex gap-2">
          <button type="button" className="btn-secundario" onClick={recarregar}>
            Atualizar
          </button>
          <button type="button" className="btn-primario" onClick={() => navigate('/agendamentos/novo')}>
            <Plus size={16} /> Novo agendamento
          </button>
        </div>
      </div>

      <div className="cartao">
        <label className="rotulo" htmlFor="data-agenda">Data (Brasília)</label>
        <div className="flex flex-wrap gap-2">
          <input
            id="data-agenda"
            type="text"
            inputMode="numeric"
            placeholder="DD/MM/AAAA"
            className="campo max-w-40"
            value={digitada}
            aria-invalid={!data}
            onChange={(e) => {
              setDigitada(mascararData(e.target.value))
            }}
          />
          {ATALHOS.map(({ nome, dias }) => (
            <button
              key={nome}
              type="button"
              className="btn-secundario"
              onClick={() => setDigitada(dataBR(diaEm(Date.now() + dias * UM_DIA)))}
            >
              {nome}
            </button>
          ))}
        </div>
        {!data && <p className="mt-1 text-sm text-erro">Informe uma data válida em DD/MM/AAAA.</p>}
      </div>

      {data && <AgendaDoDia key={`${data}:${versao}`} data={data} aoRepetir={recarregar} />}
    </section>
  )
}

function AgendaDoDia({ data, aoRepetir }: { data: string; aoRepetir: () => void }) {
  const [resultado, setResultado] = useState<{ itens: Agendamento[]; consultadoEm: number }>()
  const [erro, setErro] = useState('')
  const { dados, visiveis, mudarPagina } = usePaginacao(resultado?.itens ?? [])

  useEffect(() => {
    let atual = true
    api
      .get<Agendamento[]>(`/agendamentos?filtro=todos&data=${data}`)
      .then((itens) => {
        if (atual) setResultado({ itens, consultadoEm: Date.now() })
      })
      .catch((falha: unknown) => {
        if (atual) setErro(mensagemDeErro(falha))
      })
    return () => {
      atual = false
    }
  }, [data])

  if (erro)
    return (
      <div role="alert" className="alerta-erro">
        {erro}
        <button type="button" className="btn-secundario ml-3" onClick={aoRepetir}>
          Tentar novamente
        </button>
      </div>
    )
  if (!resultado) return <p role="status" className="cartao">Carregando agenda…</p>

  const { itens, consultadoEm } = resultado
  return (
    <div className="space-y-3">
      <p role="status" className="text-sm text-texto-secundario">
        {itens.length === 0
          ? `Nenhum agendamento em ${dataBR(data)}.`
          : `${itens.length} agendamento(s) em ${dataBR(data)}`}
      </p>
      {itens.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-3">
          {visiveis.map((item) => (
            <CartaoAgendamento key={item.id} agendamento={item} situacao={situacaoDe(item, consultadoEm)} />
          ))}
        </div>
      )}
      <ControlesPaginacao dados={dados} aoMudar={mudarPagina} rotulo="Paginação da agenda" />
    </div>
  )
}
