// Avisa o menu de que há dados digitados e ainda não salvos na tela aberta.
// Os modais cobrem o menu, então só os formulários da própria página precisam disto.
import { useEffect } from 'react'

let pendente = false

export const haFormularioPendente = () => pendente

/** Marque `preenchido` enquanto sair da tela fizer o atendente perder o que digitou. */
export function useFormularioPendente(preenchido: boolean) {
  useEffect(() => {
    pendente = preenchido
    return () => {
      pendente = false
    }
  }, [preenchido])
}
