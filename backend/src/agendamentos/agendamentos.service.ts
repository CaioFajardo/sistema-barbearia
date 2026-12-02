import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AgendaQueryDto } from './dto/agenda-query.dto.js';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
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
const INTERVALO_ENTRE_ATENDIMENTOS = MINUTO;
const PASSO_DOS_HORARIOS = 5 * MINUTO;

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

/**
 * A consulta e a confirmação reservam um minuto entre atendimentos do mesmo
 * profissional. Um corte das 13h às 13h40 permite o próximo início às 13h41.
 * O intervalo vale antes e depois para manter a mesma regra em qualquer ordem de reserva.
 */
function periodoComIntervalo({ inicio, fim }: Periodo): Periodo {
  return {
    inicio: new Date(inicio.getTime() - INTERVALO_ENTRE_ATENDIMENTOS),
    fim: new Date(fim.getTime() + INTERVALO_ENTRE_ATENDIMENTOS),
  };
}

function haSobreposicao(a: Periodo, b: Periodo) {
  return a.inicio < b.fim && a.fim > b.inicio;
}

function agendamentosNoPeriodo(empresaId: number, profissionalId: number, periodo: Periodo) {
  const { inicio, fim } = periodoComIntervalo(periodo);
  return {
    empresaId,
    profissionalId,
    status: 'AGENDADO',
    inicio: { lt: fim },
    fim: { gt: inicio },
  } satisfies Prisma.AgendamentoWhereInput;
}

@Injectable()
export class AgendamentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async disponibilidade(empresaId: number, dto: AgendaQueryDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.validarProfissional(this.prisma, empresaId, dto.profissionalId);
    const servico = await this.buscarServico(this.prisma, empresaId, dto.servicoIds[0]);
    const { preco: precoTotal, duracaoMin: duracaoTotal } = servico;

    const expediente = expedienteDe(dto.data);
    if (!expediente) return { precoTotal, duracaoTotal, horarios: [] };
    const abertura = expediente.inicio.getTime();
    const fechamento = expediente.fim.getTime();
    const duracao = duracaoTotal * MINUTO;
    const ocupados = await this.prisma.agendamento.findMany({
      where: agendamentosNoPeriodo(empresaId, dto.profissionalId, expediente),
      select: { inicio: true, fim: true },
    });

    const horarios: Periodo[] = [];
    const agora = Date.now();
    for (let instante = abertura; instante + duracao <= fechamento; instante += PASSO_DOS_HORARIOS) {
      if (instante <= agora) continue;
      const periodo = { inicio: new Date(instante), fim: new Date(instante + duracao) };
      const periodoComFolga = periodoComIntervalo(periodo);
      if (!ocupados.some((ocupado) => haSobreposicao(periodoComFolga, ocupado))) {
        horarios.push(periodo);
      }
    }

    return { precoTotal, duracaoTotal, horarios };
  }

  async create(empresaId: number, dto: CreateAgendamentoDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const inicio = new Date(dto.inicio);
    if (!Number.isFinite(inicio.getTime()) || inicio <= new Date()) {
      throw new BadRequestException('Escolha um horário futuro para o agendamento.');
    }

    return this.prisma.$transaction(async (tx) => {
      // Serializa confirmações para o mesmo profissional até o commit.
      const profissionais = await tx.$queryRaw<{ id: number }[]>`
        SELECT id FROM profissionais
        WHERE id = ${dto.profissionalId} AND empresaId = ${empresaId}
        FOR UPDATE
      `;
      if (profissionais.length === 0) {
        throw new NotFoundException('Profissional não encontrado nesta empresa');
      }
      await this.validarProfissional(tx, empresaId, dto.profissionalId);

      // Serializa também reservas do mesmo cliente com profissionais diferentes.
      const clientes = await tx.$queryRaw<{ id: number }[]>`
        SELECT id FROM clientes
        WHERE id = ${dto.clienteId} AND empresaId = ${empresaId}
        FOR UPDATE
      `;
      if (clientes.length === 0) {
        throw new NotFoundException('Cliente não encontrado nesta empresa');
      }

      const servico = await this.buscarServico(tx, empresaId, dto.servicoIds[0]);
      const { preco: precoTotal, duracaoMin: duracaoTotal } = servico;
      const fim = new Date(inicio.getTime() + duracaoTotal * MINUTO);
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
        where: agendamentosNoPeriodo(empresaId, dto.profissionalId, { inicio, fim }),
        select: { id: true },
      });
      if (conflito || inicio <= new Date()) {
        throw new ConflictException('O horário escolhido ficou indisponível. Escolha outro horário.');
      }

      const conflitoCliente = await tx.agendamento.findFirst({
        where: {
          empresaId,
          clienteId: dto.clienteId,
          status: 'AGENDADO',
          inicio: { lt: fim },
          fim: { gt: inicio },
        },
        select: { id: true },
      });
      if (conflitoCliente) {
        throw new ConflictException('O cliente já tem um agendamento que se sobrepõe a esse horário.');
      }

      const agendamento = await tx.agendamento.create({
        data: {
          inicio,
          fim,
          empresaId,
          clienteId: dto.clienteId,
          profissionalId: dto.profissionalId,
          servicos: {
            create: { servicoId: servico.id, precoCobrado: precoTotal },
          },
        },
        include: DETALHES,
      });
      return { ...agendamento, precoTotal, duracaoTotal };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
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

  private async buscarServico(db: Prisma.TransactionClient, empresaId: number, servicoId: number) {
    const servico = await db.servico.findFirst({ where: { empresaId, id: servicoId } });
    if (!servico) {
      throw new NotFoundException('Serviço não encontrado nesta empresa');
    }
    if (!servico.ativo) {
      throw new BadRequestException(`Serviço inativo não pode ser agendado: ${servico.nome}`);
    }
    return servico;
  }
}
