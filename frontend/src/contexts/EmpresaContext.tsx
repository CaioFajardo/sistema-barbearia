import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { api, ApiError, CHAVE_EMPRESA_ID } from '../services/api'
import type { Empresa } from '../types'

const CHAVE_EMPRESA = 'empresaAtiva'

interface EmpresaContextValor {
  empresa: Empresa | null
  selecionarEmpresa: (empresa: Empresa) => void
  limparEmpresa: () => void
}

const EmpresaContext = createContext<EmpresaContextValor | null>(null)

function lerEmpresaSalva(): Empresa | null {
  try {
    const empresa: Empresa | null = JSON.parse(localStorage.getItem(CHAVE_EMPRESA) ?? 'null')
    const id = localStorage.getItem(CHAVE_EMPRESA_ID)
    return empresa && String(empresa.id) === id ? empresa : null
  } catch {
    return null
  }
}

export function EmpresaProvider({ children }: { children: ReactNode }) {
  const [empresa, setEmpresa] = useState<Empresa | null>(lerEmpresaSalva)

  // Grava no localStorage antes de atualizar a tela, para a próxima
  // requisição já sair com o header da empresa certa.
  const selecionarEmpresa = useCallback((nova: Empresa) => {
    localStorage.setItem(CHAVE_EMPRESA_ID, String(nova.id))
    localStorage.setItem(CHAVE_EMPRESA, JSON.stringify(nova))
    setEmpresa(nova)
  }, [])

  const limparEmpresa = useCallback(() => {
    localStorage.removeItem(CHAVE_EMPRESA_ID)
    localStorage.removeItem(CHAVE_EMPRESA)
    setEmpresa(null)
  }, [])

  // Se a empresa for trocada em outra aba, esta aba acompanha.
  useEffect(() => {
    // Reage só à última chave gravada, quando a troca já está completa.
    const sincronizar = (evento: StorageEvent) => {
      if (evento.key === CHAVE_EMPRESA || evento.key === null) setEmpresa(lerEmpresaSalva())
    }
    window.addEventListener('storage', sincronizar)
    return () => window.removeEventListener('storage', sincronizar)
  }, [])

  // Confere se a empresa salva ainda existe e está ativa (ex.: banco recriado).
  const empresaId = empresa?.id
  useEffect(() => {
    if (!empresaId) return
    let cancelado = false
    // Ignora a resposta se a empresa mudou (nesta ou em outra aba).
    const desatualizado = () =>
      cancelado || localStorage.getItem(CHAVE_EMPRESA_ID) !== String(empresaId)

    api
      .get<Empresa>(`/empresas/${empresaId}`)
      .then((atual) => {
        if (desatualizado()) return
        if (atual.ativa) selecionarEmpresa(atual)
        else limparEmpresa()
      })
      .catch((erro) => {
        // Com a API fora do ar, mantém a seleção.
        if (!desatualizado() && erro instanceof ApiError && erro.status === 404) limparEmpresa()
      })

    return () => {
      cancelado = true
    }
  }, [empresaId, selecionarEmpresa, limparEmpresa])

  return (
    <EmpresaContext.Provider value={{ empresa, selecionarEmpresa, limparEmpresa }}>
      {children}
    </EmpresaContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useEmpresa() {
  const contexto = useContext(EmpresaContext)
  if (!contexto) throw new Error('useEmpresa deve ser usado dentro de <EmpresaProvider>')
  return contexto
}

/** Bloqueia as rotas internas enquanto nenhuma empresa estiver selecionada. */
export function RotaProtegida() {
  const { empresa } = useEmpresa()
  return empresa ? <Outlet /> : <Navigate to="/" replace />
}
