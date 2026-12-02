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

/** AAAA-MM-DD para DD/MM/AAAA. */
export const dataBR = (iso: string) => iso.split('-').reverse().join('/')

/** Converte DD/MM/AAAA em AAAA-MM-DD; vazio se a data não existir. */
export function dataISO(valor: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) return ''
  const iso = valor.split('/').reverse().join('-')
  const instante = Date.parse(iso + 'T00:00:00Z')
  return Number.isFinite(instante) && new Date(instante).toISOString().slice(0, 10) === iso ? iso : ''
}

export function erroDataAgendamento(data: string, hoje: string) {
  if (!data) return 'Informe uma data válida no formato DD/MM/AAAA.'
  if (data < hoje) return 'Escolha a data de hoje ou uma data futura.'
  return ''
}

export function diaDeAgendaFechada(data: string) {
  return new Date(data + 'T00:00:00Z').getUTCDay() === 0
}

/** Coloca as barras enquanto a data é digitada. */
export function mascararData(valor: string) {
  const digitos = valor.replace(/\D/g, '').slice(0, 8)
  const partes = [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)]
  return partes.filter(Boolean).join('/')
}
