import { useState } from 'react'

const ITENS_POR_PAGINA = 12

export interface Pagina {
  atual: number
  totalPaginas: number
  primeiro: number
  ultimo: number
  totalItens: number
}

export function paginar<T>(itens: readonly T[], pagina: number, porPagina = ITENS_POR_PAGINA) {
  const totalItens = itens.length
  const totalPaginas = Math.max(1, Math.ceil(totalItens / porPagina))
  const atual = Math.min(pagina, totalPaginas - 1)
  const inicio = atual * porPagina
  const ultimo = Math.min(inicio + porPagina, totalItens)
  const dados: Pagina = { atual, totalPaginas, primeiro: totalItens ? inicio + 1 : 0, ultimo, totalItens }
  return { dados, visiveis: itens.slice(inicio, ultimo) }
}

export function usePaginacao<T>(itens: readonly T[]) {
  const [pagina, mudarPagina] = useState(0)
  return { ...paginar(itens, pagina), mudarPagina }
}
