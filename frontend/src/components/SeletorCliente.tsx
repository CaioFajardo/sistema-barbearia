import { useId, useRef, useState } from 'react'
import type { Cliente } from '../types'
import { formatarTelefone } from './ModalNovoCliente'

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR')
}

interface Props {
  clientes: Cliente[]
  clienteId: string
  erro: string
  onSelecionar: (id: string) => void
  onNovoCliente: () => void
}

export default function SeletorCliente({ clientes, clienteId, erro, onSelecionar, onNovoCliente }: Props) {
  const id = useId()
  const entrada = useRef<HTMLInputElement>(null)
  const [busca, setBusca] = useState('')
  const [aberto, setAberto] = useState(false)
  const [indice, setIndice] = useState(-1)
  const selecionado = clientes.find((cliente) => String(cliente.id) === clienteId)
  const termo = normalizar(busca.trim())
  // Só procura no telefone quando o termo não tem letras.
  const telefone = /\p{L}/u.test(termo) ? '' : termo.replace(/\D/g, '')
  const resultados = clientes.filter((cliente) =>
    normalizar(cliente.nome).includes(termo) ||
    (telefone && cliente.telefone.replace(/\D/g, '').includes(telefone)),
  )
  const expandido = aberto && !selecionado

  function fechar() {
    setAberto(false)
    setIndice(-1)
  }

  function selecionar(cliente: Cliente) {
    onSelecionar(String(cliente.id))
    setBusca('')
    fechar()
  }

  return (
    <div className="relative" onBlur={(evento) => {
      if (!evento.currentTarget.contains(evento.relatedTarget)) fechar()
    }}>
      <label htmlFor="cliente-agendamento" className="rotulo">Cliente</label>
      <div className="flex flex-wrap items-start gap-2 sm:flex-nowrap">
        <input ref={entrada} id="cliente-agendamento" className="campo" type="text" role="combobox"
          aria-required="true" aria-autocomplete="list" aria-expanded={expandido}
          aria-invalid={Boolean(erro)} aria-describedby={selecionado ? undefined : id + '-ajuda'}
          aria-controls={expandido ? id + '-opcoes' : undefined}
          aria-activedescendant={expandido && resultados[indice] ? id + '-opcao-' + resultados[indice].id : undefined}
          autoComplete="off" placeholder="Busque por nome ou telefone" readOnly={Boolean(selecionado)}
          value={selecionado ? selecionado.nome + ' · ' + formatarTelefone(selecionado.telefone) : busca}
          onFocus={() => { if (!selecionado) setAberto(true) }}
          onClick={() => { if (!selecionado) setAberto(true) }}
          onChange={(evento) => {
            setBusca(evento.target.value)
            setIndice(-1)
            setAberto(true)
          }}
          onKeyDown={(evento) => {
            if (selecionado) return
            if (evento.key === 'Escape') {
              fechar()
              return
            }
            if (evento.key === 'Enter' && expandido) {
              evento.preventDefault()
              const cliente = resultados[indice] ?? (resultados.length === 1 ? resultados[0] : undefined)
              if (cliente) selecionar(cliente)
              return
            }
            if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return
            evento.preventDefault()
            setAberto(true)
            if (!resultados.length) return
            const proximo = evento.key === 'ArrowDown'
              ? Math.min(indice + 1, resultados.length - 1)
              : indice < 0 ? resultados.length - 1 : Math.max(indice - 1, 0)
            setIndice(proximo)
            requestAnimationFrame(() => document.getElementById(id + '-opcao-' + resultados[proximo].id)
              ?.scrollIntoView({ block: 'nearest' }))
          }} />
        {selecionado && <button type="button" className="btn-secundario shrink-0" onClick={() => {
          onSelecionar('')
          entrada.current?.focus()
          setAberto(true)
        }}>Limpar</button>}
        {!selecionado && <button type="button" className="btn-secundario shrink-0" onClick={() => {
          setBusca('')
          fechar()
          onNovoCliente()
        }}>Cadastrar cliente</button>}
      </div>
      {!selecionado && (
        <p id={id + '-ajuda'} className={'mt-1 text-sm ' + (erro ? 'text-erro' : 'text-texto-secundario')}>
          {erro || (clientes.length
            ? 'Selecione um cliente na lista de resultados.'
            : 'Ainda não há clientes cadastrados. Cadastre um cliente para seguir.')}
        </p>
      )}

      {expandido && (
        <div className="absolute inset-x-0 z-10 mt-1 border border-linha bg-superficie shadow-lg">
          <ul id={id + '-opcoes'} role="listbox" aria-label="Clientes encontrados" className="max-h-60 overflow-y-auto">
            {resultados.map((cliente, posicao) => (
              <li key={cliente.id} id={id + '-opcao-' + cliente.id} role="option"
                aria-selected={indice === posicao}
                className={'cursor-pointer px-3 py-2 text-sm hover:bg-neutro ' + (indice === posicao ? 'bg-neutro' : '')}
                onMouseDown={(evento) => evento.preventDefault()}
                onClick={() => selecionar(cliente)}>
                {cliente.nome} <span className="text-texto-suave">· {formatarTelefone(cliente.telefone)}</span>
              </li>
            ))}
          </ul>
          {!resultados.length && <p role="status" className="px-3 py-2 text-sm text-texto-secundario">
            Nenhum cliente encontrado. Tente outro nome ou telefone, ou use Cadastrar cliente.
          </p>}
        </div>
      )}
    </div>
  )
}
