import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, avisoDeConexao } from '../services/api'

const INTERVALO_MS = 5000

/** Faixa global exibida enquanto a API (ou o banco) estiver indisponível. */
export default function AvisoDeConexao() {
  const [motivo, setMotivo] = useState<string | null>(null)

  useEffect(() => avisoDeConexao.assinar(setMotivo), [])

  // Testa a conexão até voltar. A própria resposta atualiza o aviso.
  const indisponivel = motivo !== null
  useEffect(() => {
    if (!indisponivel) return
    const timer = setInterval(() => {
      api.get('/empresas').catch(() => {})
    }, INTERVALO_MS)
    return () => clearInterval(timer)
  }, [indisponivel])

  if (!indisponivel) return null

  return (
    <div
      role="status"
      className="fixed right-4 bottom-4 z-50 flex max-w-md items-start gap-3 rounded-lg bg-red-600 px-4 py-3 text-sm text-white shadow-lg"
    >
      <WifiOff size={18} className="mt-0.5 shrink-0" />
      <p>
        {motivo}
        <span className="mt-1 block text-red-100">Tentando reconectar…</span>
      </p>
    </div>
  )
}
