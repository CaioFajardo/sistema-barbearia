import { Construction } from 'lucide-react'

interface Props {
  titulo: string
  responsavel: string
  tarefas: string[]
}

/** Conteúdo provisório das telas. Substitua pelo conteúdo real da sua página. */
export default function EmConstrucao({ titulo, responsavel, tarefas }: Props) {
  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-bold">{titulo}</h1>
      <div className="cartao mt-6">
        <p className="flex items-center gap-2 font-medium text-amber-700">
          <Construction size={18} /> Em construção — {responsavel}
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
          {tarefas.map((tarefa) => (
            <li key={tarefa}>{tarefa}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
