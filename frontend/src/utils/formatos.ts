// Datas e horários do sistema são sempre os de Brasília, como na API.
const fuso = 'America/Sao_Paulo'
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dia = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso })

export const formatarMoeda = (valor: number) => moeda.format(valor)

export const formatarDataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' })

export const formatarHora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit' })

/** Dia (AAAA-MM-DD) de um instante. */
export const diaEm = (instante: number) => dia.format(instante)
