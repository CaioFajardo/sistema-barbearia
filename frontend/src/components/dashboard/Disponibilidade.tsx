import { useEffect, useState } from 'react'
import { usePaginacao } from '../../hooks/usePaginacao'
import { api, mensagemDeErro } from '../../services/api'
import type { Agendamento, Profissional } from '../../types'
import { diaEm } from '../../utils/formatos'
import ControlesPaginacao from '../ControlesPaginacao'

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

export default function Disponibilidade({ reservas, agora }: { reservas: Agendamento[]; agora: number }) {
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
  const { dados, visiveis, mudarPagina } = usePaginacao(livres ?? [])

  return (
    <div className="space-y-3 border-t border-linha px-4 py-3">
      <p className="text-sm text-texto-secundario">
        {formatadorHora.format(agora)} – {formatadorHora.format(agora + 90 * minuto)} · horário de Brasília
      </p>
      {erro && <p role="alert" className="alerta-erro">{erro}</p>}
      {!erro && !profissionais && <p role="status" className="text-sm">Consultando disponibilidade…</p>}
      {livres?.length === 0 && <p className="text-sm text-texto-secundario">Nenhum profissional com horário livre nesse período.</p>}
      {livres && livres.length > 0 && (
        <ul className="grid gap-2 @sm:grid-cols-2 @2xl:grid-cols-3">
          {visiveis.map(({ profissional, janelas }) => (
            <li key={profissional.id} className="border border-linha px-3 py-2">
              <p className="font-medium">{profissional.nome}</p>
              <p className="text-sm text-sucesso">
                {janelas.map(({ inicio, fim }) => formatadorHora.format(inicio) + '–' + formatadorHora.format(fim)).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}
      <ControlesPaginacao dados={dados} aoMudar={mudarPagina} rotulo="Paginação de profissionais disponíveis" />
    </div>
  )
}
