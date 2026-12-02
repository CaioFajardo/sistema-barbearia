import type { Pagina } from '../hooks/usePaginacao'

export default function ControlesPaginacao({ dados, aoMudar, rotulo, className = '' }: {
  dados: Pagina
  aoMudar: (pagina: number) => void
  rotulo: string
  className?: string
}) {
  const { atual, totalPaginas, primeiro, ultimo, totalItens } = dados
  if (totalPaginas <= 1) return null

  return (
    <nav aria-label={rotulo} className={`flex flex-wrap items-center justify-end gap-2 ${className}`}>
      <span role="status" className="mr-1 text-sm tabular-nums text-texto-secundario">
        {primeiro}–{ultimo} de {totalItens}
      </span>
      <button type="button" className="btn-secundario" disabled={atual === 0} onClick={() => aoMudar(atual - 1)}>
        Anterior
      </button>
      <button type="button" className="btn-secundario" disabled={atual + 1 === totalPaginas} onClick={() => aoMudar(atual + 1)}>
        Próxima
      </button>
    </nav>
  )
}
