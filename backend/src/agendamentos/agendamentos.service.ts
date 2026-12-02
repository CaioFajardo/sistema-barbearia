import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AgendaQueryDto } from './dto/agenda-query.dto.js';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
import { RemarcacaoQueryDto, RemarcarAgendamentoDto } from './dto/remarcar-agendamento.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmpresasService } from '../empresas/empresas.service.js';
import { Prisma } from '../generated/prisma/client.js';

const DETALHES = {
  cliente: { select: { id: true, nome: true, telefone: true } },
  profissional: { select: { id: true, nome: true } },
  servicos: {
    include: {
      servico: { select: { id: true, nome: true, duracaoMin: true } },
    },
  },
};

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const FUSO_BRASILIA = -3 * HORA;
const PASSO_DOS_HORARIOS = 5 * MINUTO;
/** Quem já se sentou na cadeira ainda pode ser registrado. */
const TOLERANCIA_DE_ATRASO = 5 * MINUTO;
const MAIOR_ID = 2_147_483_647;

type ServicoEscolhido = { preco: number; duracaoMin: number };

/** Preço (em centavos exatos) e duração dos serviços somados. */
function totais(servicos: ServicoEscolhido[]) {
  return {
    precoTotal: Math.round(servicos.reduce((total, s) => total + s.preco, 0) * 100) / 100,
    duracaoTotal: servicos.reduce((total, s) => total + s.duracaoMin, 0),
  };
}

export interface Periodo {
  inicio: Date;
  fim: Date;
}

function expedienteDe(data: string): Periodo | null {
  const dataUtc = new Date(`${data}T00:00:00Z`);
  const diaDaSemana = dataUtc.getUTCDay();
  if (diaDaSemana === 0) return null;

  const meiaNoite = dataUtc.getTime() - FUSO_BRASILIA;
  return {
    inicio: new Date(meiaNoite + 8 * HORA),
    fim: new Date(meiaNoite + (diaDaSemana === 6 ? 12 : 18) * HORA),
  };
}

function haSobreposicao(a: Periodo, b: Periodo) {
  return a.inicio < b.fim && a.fim > b.inicio;
}

/**
 * Pendentes que ocupam parte do período. Atendimentos encostados não conflitam:
 * um começa no minuto em que o outro termina.
 * `ignorarId` tira da conta o agendamento que está sendo remarcado.
 */
function ocupacao(empresaId: number, { inicio, fim }: Periodo, ignorarId?: number) {
  return {
    empresaId,
    status: 'AGENDADO',
    inicio: { lt: fim },
    fim: { gt: inicio },
    ...(ignorarId === undefined ? {} : { id: { not: ignorarId } }),
  } satisfies Prisma.AgendamentoWhereInput;
}

function comecouHaMuitoTempo(inicio: Date) {
  return inicio.getTime() < Date.now() - TOLERANCIA_DE_ATRASO;
}

function inicioPermitido(texto: string) {
  const inicio = new Date(texto);
  if (!Number.isFinite(inicio.getTime()) || comecouHaMuitoTempo(inicio)) {
    throw new BadRequestException('Escolha um horário futuro ou iniciado há no máximo 5 minutos.');
  }
  return inicio;
}

@Injectable()
export class AgendamentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async disponibilidade(empresaId: number, dto: AgendaQueryDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const { profissionalId, data } = dto;
    if (profissionalId !== undefined) {
      await this.validarProfissional(this.prisma, empresaId, profissionalId);
    }
    const { precoTotal, duracaoTotal } = totais(
      await this.buscarServicos(this.prisma, empresaId, dto.servicoIds),
    );
    const horarios =
      profissionalId === undefined
        ? await this.horariosComQualquerProfissional(empresaId, data, duracaoTotal)
        : await this.horariosLivres(empresaId, profissionalId, data, duracaoTotal);
    return { precoTotal, duracaoTotal, horarios };
  }

  /** Horários para os quais um agendamento pendente pode ser movido, com a duração que ele já tem. */
  async disponibilidadeDeRemarcacao(empresaId: number, id: number, dto: RemarcacaoQueryDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const agendamento = await this.buscarPendente(this.prisma, empresaId, id);
    await this.validarProfissional(this.prisma, empresaId, dto.profissionalId);
    const duracaoTotal = (agendamento.fim.getTime() - agendamento.inicio.getTime()) / MINUTO;
    const horarios = await this.horariosLivres(empresaId, dto.profissionalId, dto.data, duracaoTotal, id);
    return { duracaoTotal, horarios };
  }

  async create(empresaId: number, dto: CreateAgendamentoDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const inicio = inicioPermitido(dto.inicio);

    return this.prisma.$transaction(async (tx) => {
      await this.travarProfissional(tx, empresaId, dto.profissionalId);
      await this.travarCliente(tx, empresaId, dto.clienteId);

      const servicos = await this.buscarServicos(tx, empresaId, dto.servicoIds);
      const { precoTotal, duracaoTotal } = totais(servicos);
      const fim = new Date(inicio.getTime() + duracaoTotal * MINUTO);
      await this.validarPeriodo(tx, empresaId, dto.profissionalId, dto.clienteId, { inicio, fim });

      const agendamento = await tx.agendamento.create({
        data: {
          inicio,
          fim,
          empresaId,
          clienteId: dto.clienteId,
          profissionalId: dto.profissionalId,
          servicos: {
            create: servicos.map((servico) => ({ servicoId: servico.id, precoCobrado: servico.preco })),
          },
        },
        include: DETALHES,
      });
      return { ...agendamento, precoTotal, duracaoTotal };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  /** Muda profissional e horário. Cliente, serviços, preço cobrado e duração continuam os mesmos. */
  async remarcar(empresaId: number, id: number, dto: RemarcarAgendamentoDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const inicio = inicioPermitido(dto.inicio);

    return this.prisma.$transaction(async (tx) => {
      // Serializa duas remarcações do mesmo agendamento.
      await tx.$queryRaw`
        SELECT id FROM agendamentos
        WHERE id = ${id} AND empresaId = ${empresaId}
        FOR UPDATE
      `;
      const atual = await this.buscarPendente(tx, empresaId, id);
      await this.travarProfissional(tx, empresaId, dto.profissionalId);
      if (atual.clienteId !== null) await this.travarCliente(tx, empresaId, atual.clienteId);

      const fim = new Date(inicio.getTime() + atual.fim.getTime() - atual.inicio.getTime());
      await this.validarPeriodo(tx, empresaId, dto.profissionalId, atual.clienteId, { inicio, fim }, id);

      // O Dashboard pode finalizar o agendamento enquanto isso: só altera se ainda estiver pendente.
      const resultado = await tx.agendamento.updateMany({
        where: { id, empresaId, status: 'AGENDADO' },
        data: { inicio, fim, profissionalId: dto.profissionalId },
      });
      if (resultado.count !== 1) {
        throw new ConflictException('Agendamento alterado por outra pessoa. Atualize a lista');
      }
      return tx.agendamento.findFirst({ where: { id, empresaId }, include: DETALHES });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  /** Cada horário em que há alguém livre, indicando o primeiro por ordem de nome. */
  private async horariosComQualquerProfissional(empresaId: number, data: string, duracaoMin: number) {
    const profissionais = await this.prisma.profissional.findMany({
      where: { empresaId, ativo: true },
      orderBy: [{ nome: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    const agendas = await Promise.all(
      profissionais.map(async ({ id }) => {
        const livres = await this.horariosLivres(empresaId, id, data, duracaoMin);
        return livres.map((periodo) => ({ ...periodo, profissionalId: id }));
      }),
    );

    const porInicio = new Map<number, Periodo & { profissionalId: number }>();
    for (const horario of agendas.flat()) {
      const instante = horario.inicio.getTime();
      if (!porInicio.has(instante)) porInicio.set(instante, horario);
    }
    return [...porInicio.values()].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  }

  /** De 5 em 5 minutos, dentro do expediente e sem sobrepor outro atendimento do profissional. */
  private async horariosLivres(
    empresaId: number,
    profissionalId: number,
    data: string,
    duracaoMin: number,
    ignorarId?: number,
  ) {
    const horarios: Periodo[] = [];
    const expediente = expedienteDe(data);
    if (!expediente) return horarios;

    const ocupados = await this.prisma.agendamento.findMany({
      where: { ...ocupacao(empresaId, expediente, ignorarId), profissionalId },
      select: { inicio: true, fim: true },
    });

    const fechamento = expediente.fim.getTime();
    const duracao = duracaoMin * MINUTO;
    for (let instante = expediente.inicio.getTime(); instante + duracao <= fechamento; instante += PASSO_DOS_HORARIOS) {
      if (comecouHaMuitoTempo(new Date(instante))) continue;
      const periodo = { inicio: new Date(instante), fim: new Date(instante + duracao) };
      if (!ocupados.some((ocupado) => haSobreposicao(periodo, ocupado))) {
        horarios.push(periodo);
      }
    }
    return horarios;
  }

  /** Expediente e conflitos de agenda, conferidos já com profissional e cliente travados. */
  private async validarPeriodo(
    tx: Prisma.TransactionClient,
    empresaId: number,
    profissionalId: number,
    clienteId: number | null,
    periodo: Periodo,
    ignorarId?: number,
  ) {
    const { inicio, fim } = periodo;
    const data = new Date(inicio.getTime() + FUSO_BRASILIA).toISOString().slice(0, 10);
    const expediente = expedienteDe(data);
    if (!expediente) {
      throw new BadRequestException('A agenda fica fechada aos domingos.');
    }
    if (inicio < expediente.inicio || fim > expediente.fim) {
      throw new BadRequestException(
        'O atendimento precisa caber no expediente: de segunda a sexta, das 8h às 18h, e aos sábados, das 8h às 12h (Brasília).',
      );
    }

    const conflito = await tx.agendamento.findFirst({
      where: { ...ocupacao(empresaId, periodo, ignorarId), profissionalId },
      select: { id: true },
    });
    // A espera pelas travas pode ter esgotado a tolerância.
    if (conflito || comecouHaMuitoTempo(inicio)) {
      throw new ConflictException('O horário escolhido ficou indisponível. Escolha outro horário.');
    }

    if (clienteId === null) return;
    const conflitoCliente = await tx.agendamento.findFirst({
      where: { ...ocupacao(empresaId, periodo, ignorarId), clienteId },
      select: { id: true },
    });
    if (conflitoCliente) {
      throw new ConflictException('O cliente já tem um agendamento que se sobrepõe a esse horário.');
    }
  }

  /** Serializa confirmações para o mesmo profissional até o commit. */
  private async travarProfissional(tx: Prisma.TransactionClient, empresaId: number, profissionalId: number) {
    const profissionais = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM profissionais
      WHERE id = ${profissionalId} AND empresaId = ${empresaId}
      FOR UPDATE
    `;
    if (profissionais.length === 0) {
      throw new NotFoundException('Profissional não encontrado nesta empresa');
    }
    await this.validarProfissional(tx, empresaId, profissionalId);
  }

  /** Serializa também reservas do mesmo cliente com profissionais diferentes. */
  private async travarCliente(tx: Prisma.TransactionClient, empresaId: number, clienteId: number) {
    const clientes = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM clientes
      WHERE id = ${clienteId} AND empresaId = ${empresaId}
      FOR UPDATE
    `;
    if (clientes.length === 0) {
      throw new NotFoundException('Cliente não encontrado nesta empresa');
    }
  }

  private async buscarPendente(db: Prisma.TransactionClient, empresaId: number, id: number) {
    if (id <= 0 || id > MAIOR_ID) {
      throw new BadRequestException('Identificador inválido');
    }
    const agendamento = await db.agendamento.findFirst({ where: { id, empresaId } });
    if (!agendamento) {
      throw new NotFoundException('Agendamento não encontrado nesta empresa');
    }
    if (agendamento.status !== 'AGENDADO') {
      throw new ConflictException('Este agendamento já foi finalizado');
    }
    return agendamento;
  }

  private async validarProfissional(db: Prisma.TransactionClient, empresaId: number, profissionalId: number) {
    const profissional = await db.profissional.findFirst({
      where: { id: profissionalId, empresaId },
      select: { ativo: true },
    });
    if (!profissional) {
      throw new NotFoundException('Profissional não encontrado nesta empresa');
    }
    if (!profissional.ativo) {
      throw new BadRequestException('Profissional inativo não recebe agendamentos');
    }
  }

  private async buscarServicos(db: Prisma.TransactionClient, empresaId: number, ids: number[]) {
    const servicos = await db.servico.findMany({ where: { empresaId, id: { in: ids } } });
    if (servicos.length !== ids.length) {
      throw new NotFoundException('Serviço não encontrado nesta empresa');
    }
    const inativos = servicos.filter((servico) => !servico.ativo);
    if (inativos.length > 0) {
      const nomes = inativos.map((servico) => servico.nome).join(', ');
      throw new BadRequestException(`Serviço inativo não pode ser agendado: ${nomes}`);
    }
    return servicos;
  }
}
