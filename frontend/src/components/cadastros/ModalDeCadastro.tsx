import { useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { mensagemDeErro } from '../../services/api'

export interface CampoDoFormulario<T> {
  /** Nome do campo enviado à API. */
  nome: keyof T & string
  rotulo: string
  /** Atributos do input; com type="number" o valor é enviado como número. */
  input: InputHTMLAttributes<HTMLInputElement>
}

interface Props<T> {
  titulo: string
  campos: CampoDoFormulario<T>[]
  /** null em um cadastro novo. */
  registro: T | null
  onSalvar: (dados: Record<string, unknown>) => Promise<void>
  onFechar: () => void
}

export default function ModalDeCadastro<T>({
  titulo,
  campos,
  registro,
  onSalvar,
  onFechar,
}: Props<T>) {
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(campos.map(({ nome }) => [nome, String(registro?.[nome] ?? '')])),
  )
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setSalvando(true)
    setErro('')
    try {
      await onSalvar(
        Object.fromEntries(
          campos.map(({ nome, input }) => [
            nome,
            input.type === 'number' ? Number(valores[nome]) : valores[nome].trim(),
          ]),
        ),
      )
    } catch (falha) {
      setErro(mensagemDeErro(falha))
      setSalvando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-sombra/40 p-4"
      onKeyDown={(evento) => {
        if (evento.key === 'Escape' && !salvando) onFechar()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="cartao w-full max-w-md"
        onSubmit={enviar}
      >
        <h2 className="text-lg font-bold">{titulo}</h2>

        {campos.map(({ nome, rotulo, input }, indice) => (
          <label key={nome} className="mt-4 block">
            <span className="rotulo">{rotulo}</span>
            <input
              {...input}
              className="campo"
              required
              autoFocus={indice === 0}
              value={valores[nome]}
              onChange={(evento) => setValores({ ...valores, [nome]: evento.target.value })}
            />
          </label>
        ))}

        {erro && (
          <p className="alerta-erro mt-4" role="alert">
            {erro}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secundario" disabled={salvando} onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className="btn-primario" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  )
}
