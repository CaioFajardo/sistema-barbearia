import { Component, type ReactNode } from 'react'

/** Evita a tela em branco quando um componente quebra durante a renderização. */
export default class ErroInesperado extends Component<{ children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false }

  static getDerivedStateFromError() {
    return { falhou: true }
  }

  render() {
    if (!this.state.falhou) return this.props.children

    return (
      <div className="alerta-erro m-4" role="alert">
        <p>Algo deu errado ao exibir esta tela.</p>
        <button type="button" className="btn-secundario mt-3" onClick={() => location.reload()}>
          Recarregar
        </button>
      </div>
    )
  }
}
