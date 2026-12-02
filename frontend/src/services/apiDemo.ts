import type { Agendamento, Cliente, Empresa, Profissional, Servico, StatusAgendamento } from '../types'

const agora = () => new Date().toISOString()
const diaEmSaoPaulo = (data: string) =>
  new Date(Date.parse(data) - 180 * 60_000).toISOString().slice(0, 10)

const PASSO_DOS_HORARIOS = 5 * 60_000

let idNovo = 100
const empresas: Empresa[] = [
  { id: 1, nome: 'Barbearia da Praça', cnpj: '11222333000181', telefone: '11900000001', ativa: true, criadoEm: agora() },
  { id: 2, nome: 'Barbearia do Bairro', cnpj: '11444777000161', telefone: null, ativa: true, criadoEm: agora() },
]
const clientes: Cliente[] = [
  { id: 1, empresaId: 1, nome: 'Marcos Almeida', telefone: '11900000002', criadoEm: agora() },
  { id: 2, empresaId: 2, nome: 'Camila Duarte', telefone: '11900000003', criadoEm: agora() },
  { id: 3, empresaId: 1, nome: 'Ana Ribeiro', telefone: '11900000004', criadoEm: agora() },
  { id: 4, empresaId: 1, nome: 'Bruno Ferreira', telefone: '11900000005', criadoEm: agora() },
  { id: 5, empresaId: 1, nome: 'Carla Nunes', telefone: '11900000006', criadoEm: agora() },
  { id: 6, empresaId: 1, nome: 'Daniel Souza', telefone: '11900000007', criadoEm: agora() },
  { id: 7, empresaId: 1, nome: 'Eduardo Lima', telefone: '11900000008', criadoEm: agora() },
  { id: 8, empresaId: 1, nome: 'Felipe Rocha', telefone: '11900000009', criadoEm: agora() },
  { id: 9, empresaId: 1, nome: 'Gabriel Santos', telefone: '11900000010', criadoEm: agora() },
  { id: 10, empresaId: 1, nome: 'Helena Alves', telefone: '11900000011', criadoEm: agora() },
  { id: 11, empresaId: 1, nome: 'João Batista', telefone: '11900000012', criadoEm: agora() },
  { id: 12, empresaId: 1, nome: 'Lucas Moreira', telefone: '11900000013', criadoEm: agora() },
  { id: 13, empresaId: 1, nome: 'Mariana Costa', telefone: '11900000014', criadoEm: agora() },
  { id: 14, empresaId: 1, nome: 'Mateus Oliveira', telefone: '11900000015', criadoEm: agora() },
  { id: 15, empresaId: 1, nome: 'Pedro Martins', telefone: '11900000016', criadoEm: agora() },
  { id: 16, empresaId: 1, nome: 'Rafael Gomes', telefone: '11900000017', criadoEm: agora() },
  { id: 17, empresaId: 1, nome: 'Vítor Melo', telefone: '11900000018', criadoEm: agora() },
  { id: 18, empresaId: 2, nome: 'Adriana Freitas', telefone: '11900000019', criadoEm: agora() },
  { id: 19, empresaId: 2, nome: 'André Cardoso', telefone: '11900000020', criadoEm: agora() },
  { id: 20, empresaId: 2, nome: 'Beatriz Pinto', telefone: '11900000021', criadoEm: agora() },
  { id: 21, empresaId: 2, nome: 'Caio Vieira', telefone: '11900000022', criadoEm: agora() },
  { id: 22, empresaId: 2, nome: 'César Ramos', telefone: '11900000023', criadoEm: agora() },
  { id: 23, empresaId: 2, nome: 'Davi Teixeira', telefone: '11900000024', criadoEm: agora() },
  { id: 24, empresaId: 2, nome: 'Elisa Mendes', telefone: '11900000025', criadoEm: agora() },
  { id: 25, empresaId: 2, nome: 'Fábio Reis', telefone: '11900000026', criadoEm: agora() },
  { id: 26, empresaId: 2, nome: 'Isabela Lopes', telefone: '11900000027', criadoEm: agora() },
  { id: 27, empresaId: 2, nome: 'José Carvalho', telefone: '11900000028', criadoEm: agora() },
  { id: 28, empresaId: 2, nome: 'Leonardo Barros', telefone: '11900000029', criadoEm: agora() },
  { id: 29, empresaId: 2, nome: 'Luana Dias', telefone: '11900000030', criadoEm: agora() },
  { id: 30, empresaId: 2, nome: 'Murilo Castro', telefone: '11900000031', criadoEm: agora() },
  { id: 31, empresaId: 2, nome: 'Paulo Correia', telefone: '11900000032', criadoEm: agora() },
  { id: 32, empresaId: 2, nome: 'Renata Nascimento', telefone: '11900000033', criadoEm: agora() },
]
const profissionais: Profissional[] = [
  { id: 1, empresaId: 1, nome: 'Renan', ativo: true },
  { id: 2, empresaId: 1, nome: 'Diego', ativo: false },
  { id: 3, empresaId: 2, nome: 'Sérgio', ativo: true },
  { id: 4, empresaId: 1, nome: 'Luiz', ativo: true },
  { id: 5, empresaId: 1, nome: 'Anderson', ativo: true },
  { id: 6, empresaId: 1, nome: 'Bianca', ativo: true },
  { id: 7, empresaId: 1, nome: 'Mauro', ativo: true },
  { id: 8, empresaId: 1, nome: 'Igor', ativo: false },
  { id: 9, empresaId: 2, nome: 'Júlia', ativo: true },
  { id: 10, empresaId: 2, nome: 'Vinícius', ativo: true },
  { id: 11, empresaId: 2, nome: 'Patrícia', ativo: true },
  { id: 12, empresaId: 2, nome: 'Rogério', ativo: true },
  { id: 13, empresaId: 2, nome: 'Alex', ativo: false },
]
const servicos: Servico[] = [
  { id: 1, empresaId: 1, nome: 'Corte', ativo: true, preco: 45, duracaoMin: 30 },
  { id: 2, empresaId: 1, nome: 'Barba', ativo: true, preco: 35, duracaoMin: 20 },
  { id: 3, empresaId: 2, nome: 'Corte', ativo: true, preco: 50, duracaoMin: 40 },
  { id: 4, empresaId: 1, nome: 'Degradê', ativo: true, preco: 55, duracaoMin: 45 },
  { id: 5, empresaId: 1, nome: 'Corte infantil', ativo: true, preco: 38, duracaoMin: 25 },
  { id: 6, empresaId: 1, nome: 'Corte e barba', ativo: true, preco: 75, duracaoMin: 55 },
  { id: 7, empresaId: 1, nome: 'Acabamento', ativo: true, preco: 20, duracaoMin: 15 },
  { id: 8, empresaId: 1, nome: 'Sobrancelha', ativo: true, preco: 15, duracaoMin: 10 },
  { id: 9, empresaId: 1, nome: 'Hidratação capilar', ativo: true, preco: 42.5, duracaoMin: 35 },
  { id: 10, empresaId: 1, nome: 'Pigmentação', ativo: false, preco: 65, duracaoMin: 40 },
  { id: 11, empresaId: 2, nome: 'Barba com toalha quente', ativo: true, preco: 45, duracaoMin: 30 },
  { id: 12, empresaId: 2, nome: 'Corte na tesoura', ativo: true, preco: 58, duracaoMin: 45 },
  { id: 13, empresaId: 2, nome: 'Corte e barba', ativo: true, preco: 85, duracaoMin: 60 },
  { id: 14, empresaId: 2, nome: 'Corte na máquina', ativo: true, preco: 30, duracaoMin: 20 },
  { id: 15, empresaId: 2, nome: 'Sobrancelha', ativo: true, preco: 18, duracaoMin: 10 },
  { id: 16, empresaId: 2, nome: 'Camuflagem de grisalhos', ativo: true, preco: 70, duracaoMin: 50 },
  { id: 17, empresaId: 2, nome: 'Relaxamento capilar', ativo: false, preco: 90, duracaoMin: 75 },
]
const agendamentos: Agendamento[] = []

function criarAgendamento(empresaId: number, cliente: Cliente, profissional: Profissional, servico: Servico, inicio: string, status: StatusAgendamento = 'AGENDADO') {
  const reserva: Agendamento = {
    id: idNovo++, empresaId, cliente, profissional, inicio, status, criadoEm: agora(),
    fim: new Date(Date.parse(inicio) + servico.duracaoMin * 60_000).toISOString(),
    servicos: [{ servicoId: servico.id, precoCobrado: servico.preco, servico }],
  }
  agendamentos.push(reserva)
  return reserva
}

for (const [horario, status] of [['08:00', 'AGENDADO'], ['09:00', 'CONCLUIDO'], ['10:00', 'CANCELADO'], ['11:00', 'FALTOU']] as const) {
  criarAgendamento(1, clientes[0]!, profissionais[0]!, servicos[0]!,
    new Date(diaEmSaoPaulo(agora()) + 'T' + horario + ':00-03:00').toISOString(), status)
}

const dataAnterior = diaEmSaoPaulo(new Date(Date.now() - 86_400_000).toISOString())
criarAgendamento(1, clientes[0]!, profissionais[0]!, servicos[0]!,
  new Date(dataAnterior + 'T14:00:00-03:00').toISOString(), 'CONCLUIDO')

const inicioEmAndamento = new Date(Date.now() - 10 * 60_000).toISOString()
criarAgendamento(1, clientes[2]!, profissionais[3]!, servicos[0]!, inicioEmAndamento)

function erro(status: number, message: string, codigo?: string) {
  return Response.json({ message, codigo }, { status })
}

function horariosLivres(data: string, profissional: Profissional, servico: Servico) {
  const meiaNoite = Date.parse(data + 'T00:00:00-03:00')
  const dia = new Date(meiaNoite).getUTCDay()
  const horarios: { inicio: string; fim: string }[] = []
  if (dia === 0) return horarios
  const fechamento = meiaNoite + (dia === 6 ? 12 : 18) * 3_600_000
  const ocupados = agendamentos.filter((item) => item.profissional.id === profissional.id && item.status === 'AGENDADO')
  const agoraMs = Date.now()
  for (let inicio = meiaNoite + 8 * 3_600_000; inicio + servico.duracaoMin * 60_000 <= fechamento; inicio += PASSO_DOS_HORARIOS) {
    const fim = inicio + servico.duracaoMin * 60_000
    if (inicio <= agoraMs || ocupados.some((item) => inicio - 60_000 < Date.parse(item.fim) && fim + 60_000 > Date.parse(item.inicio))) continue
    horarios.push({ inicio: new Date(inicio).toISOString(), fim: new Date(fim).toISOString() })
  }
  return horarios
}

type Dados = {
  nome?: string; telefone?: string | null; cnpj?: string; ativo?: boolean
  preco?: number; duracaoMin?: number; inicio?: string; status?: StatusAgendamento; motivoCancelamento?: string
  clienteId?: number; profissionalId?: number; servicoIds?: number[]
}

export function responderDemo(metodo: string, caminho: string, empresaAtiva: string | null, corpo: unknown) {
  const { pathname, searchParams } = new URL(caminho, 'http://demo.invalid')
  const [, recurso, item, acao] = pathname.split('/')
  const id = Number(item)
  const empresaId = Number(empresaAtiva)
  const dados = (corpo ?? {}) as Dados
  const nome = dados.nome?.trim() ?? ''
  const telefone = dados.telefone?.replace(/\D/g, '') ?? ''
  const daEmpresa = (registro: { empresaId: number }) => registro.empresaId === empresaId

  if (recurso === 'empresas') {
    if (metodo === 'GET' && !item) return Response.json(empresas)
    if (metodo === 'GET') {
      const empresa = empresas.find((registro) => registro.id === id && registro.ativa)
      return empresa ? Response.json(empresa) : erro(404, 'Empresa indisponível.', 'EMPRESA_INDISPONIVEL')
    }
    if (metodo === 'POST') {
      const cnpj = dados.cnpj?.replace(/\D/g, '') ?? ''
      if (!nome || cnpj.length !== 14) return erro(400, 'Informe o nome e um CNPJ válido.')
      if (empresas.some((empresa) => empresa.cnpj === cnpj)) return erro(409, 'Já existe uma empresa com esse CNPJ.')
      const empresa = { id: idNovo++, nome, cnpj, telefone: telefone || null, ativa: true, criadoEm: agora() }
      empresas.push(empresa)
      return Response.json(empresa, { status: 201 })
    }
  }

  if (!empresas.some((empresa) => empresa.id === empresaId && empresa.ativa)) {
    return erro(404, 'Empresa indisponível.', 'EMPRESA_INDISPONIVEL')
  }

  if (recurso === 'agendamentos') {
    const reservas = agendamentos.filter(daEmpresa)
    if (metodo === 'GET' && !item) {
      const filtro = searchParams.get('filtro') ?? 'pendentes'
      const data = searchParams.get('data')
      return Response.json(reservas.filter((reserva) =>
        (!data || diaEmSaoPaulo(reserva.inicio) === data) &&
        (filtro === 'todos' || reserva.status === 'AGENDADO') &&
        (filtro !== 'atrasados' || Date.parse(reserva.inicio) < Date.now()),
      ).sort((a, b) => a.inicio.localeCompare(b.inicio)))
    }
    if (metodo === 'PATCH' && acao === 'status') {
      const reserva = reservas.find((registro) => registro.id === id)
      if (!reserva) return erro(404, 'Agendamento não encontrado.')
      if (!dados.status || !['CONCLUIDO', 'CANCELADO', 'FALTOU'].includes(dados.status)) return erro(400, 'Status inválido.')
      if (reserva.status !== 'AGENDADO') return erro(409, 'Este agendamento já foi finalizado.')
      const motivo = typeof dados.motivoCancelamento === 'string' ? dados.motivoCancelamento.trim() : ''
      if (dados.status === 'CANCELADO' && (!motivo || motivo.length > 500)) {
        return erro(400, 'Informe um motivo de cancelamento de até 500 caracteres.')
      }
      reserva.motivoCancelamento = dados.status === 'CANCELADO' ? motivo : null
      reserva.status = dados.status
      return Response.json(reserva)
    }
    if ((metodo === 'GET' && item === 'disponibilidade') || metodo === 'POST') {
      const profissionalId = dados.profissionalId ?? Number(searchParams.get('profissionalId'))
      const servicoId = dados.servicoIds?.[0] ?? Number(searchParams.get('servicoIds'))
      const profissional = profissionais.find((registro) => daEmpresa(registro) && registro.id === profissionalId && registro.ativo)
      const servico = servicos.find((registro) => daEmpresa(registro) && registro.id === servicoId && registro.ativo)
      if (!profissional || !servico) return erro(400, 'Selecione um profissional e um serviço ativos.')
      const inicio = Date.parse(dados.inicio ?? '')
      const data = metodo === 'GET' ? searchParams.get('data') : Number.isFinite(inicio) ? diaEmSaoPaulo(dados.inicio!) : null
      if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return erro(400, 'Informe uma data válida.')
      const horarios = horariosLivres(data, profissional, servico)
      if (metodo === 'GET') return Response.json({ precoTotal: servico.preco, duracaoTotal: servico.duracaoMin, horarios })
      const cliente = clientes.find((registro) => daEmpresa(registro) && registro.id === dados.clienteId)
      if (!cliente) return erro(400, 'Selecione um cliente desta empresa.')
      const horario = horarios.find((registro) => Date.parse(registro.inicio) === inicio)
      if (!horario) return erro(409, 'Este horário não está mais disponível.')
      const conflitoCliente = reservas.some((reserva) =>
        reserva.cliente.id === cliente.id && reserva.status === 'AGENDADO' &&
        reserva.inicio < horario.fim && reserva.fim > horario.inicio,
      )
      if (conflitoCliente) return erro(409, 'O cliente já tem um agendamento que se sobrepõe a esse horário.')
      return Response.json(criarAgendamento(empresaId, cliente, profissional, servico, horario.inicio), { status: 201 })
    }
  }

  if (recurso === 'clientes') {
    const lista = clientes.filter(daEmpresa)
    if (metodo === 'GET') {
      const busca = searchParams.get('busca')?.toLowerCase() ?? ''
      const numeros = busca.replace(/\D/g, '')
      return Response.json(lista.filter((cliente) =>
        cliente.nome.toLowerCase().includes(busca) || (numeros && cliente.telefone.includes(numeros)),
      ).sort((a, b) => a.nome.localeCompare(b.nome)))
    }
    const cliente = lista.find((registro) => registro.id === id)
    if (item && !cliente) return erro(404, 'Cliente não encontrado.')
    if (metodo === 'DELETE' && cliente) {
      if (agendamentos.some((reserva) => reserva.cliente.id === id)) return erro(409, 'Este cliente possui agendamentos.')
      clientes.splice(clientes.indexOf(cliente), 1)
      return new Response(null, { status: 204 })
    }
    if (metodo === 'POST' || metodo === 'PATCH') {
      if (!nome || !/^\d{10,11}$/.test(telefone)) return erro(400, 'Informe o nome e um telefone válido.')
      if (lista.some((registro) => registro.id !== id && registro.telefone === telefone)) return erro(409, 'Já existe um cliente com esse telefone.')
      if (cliente) return Response.json(Object.assign(cliente, { nome, telefone }))
      const novo = { id: idNovo++, empresaId, nome, telefone, criadoEm: agora() }
      clientes.push(novo)
      return Response.json(novo, { status: 201 })
    }
  }

  if (recurso === 'profissionais' || recurso === 'servicos') {
    const lista = (recurso === 'servicos' ? servicos : profissionais).filter(daEmpresa)
    if (metodo === 'GET') return Response.json(lista.filter((registro) => searchParams.get('ativos') !== 'true' || registro.ativo))
    const registro = lista.find((candidato) => candidato.id === id)
    if (item && !registro) return erro(404, 'Cadastro não encontrado.')
    if (metodo === 'POST' || metodo === 'PATCH') {
      if ((!registro || dados.nome !== undefined) && !nome) return erro(400, 'Informe o nome.')
      const base = { nome: dados.nome === undefined ? registro?.nome ?? '' : nome, ativo: dados.ativo ?? registro?.ativo ?? true }
      if (recurso === 'servicos') {
        const servico = servicos.find((candidato) => candidato.id === registro?.id)
        const preco = dados.preco ?? servico?.preco ?? 0
        const duracaoMin = dados.duracaoMin ?? servico?.duracaoMin ?? 0
        if (!(preco > 0 && preco <= 100_000 && Number(preco.toFixed(2)) === preco) ||
          !Number.isInteger(duracaoMin) || duracaoMin < 5 || duracaoMin > 1440) {
          return erro(400, 'Informe um preço e uma duração válidos.')
        }
        const alteracoes = { ...base, preco, duracaoMin }
        if (servico) return Response.json(Object.assign(servico, alteracoes))
        const novo = { id: idNovo++, empresaId, ...alteracoes }
        servicos.push(novo)
        return Response.json(novo, { status: 201 })
      }
      if (registro) return Response.json(Object.assign(registro, base))
      const novo = { id: idNovo++, empresaId, ...base }
      profissionais.push(novo)
      return Response.json(novo, { status: 201 })
    }
  }

  return erro(404, 'Recurso indisponível no modo de demonstração.')
}
