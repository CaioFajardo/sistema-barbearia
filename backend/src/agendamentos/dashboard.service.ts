// Responsável: Pessoa 2 (Dashboard).
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmpresasService } from '../empresas/empresas.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { DashboardQueryDto } from './dashboard.query.js';
import {
  STATUS_FINAIS,
  type UpdateStatusDto,
} from './dto/update-status.dto.js';

const DETALHES = {
  cliente: { select: { id: true, nome: true, telefone: true } },
  profissional: { select: { id: true, nome: true } },
  servicos: {
    include: {
      servico: { select: { id: true, nome: true, duracaoMin: true } },
    },
  },
} satisfies Prisma.AgendamentoInclude;

// Datas operacionais usam São Paulo (UTC-03 nas datas atuais).
export function intervaloDoDia(data: string) {
  const calendario = new Date(`${data}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(data) ||
    !Number.isFinite(calendario.getTime()) ||
    calendario.toISOString().slice(0, 10) !== data
  ) {
    throw new BadRequestException('Data inválida');
  }
  const inicio = new Date(`${data}T00:00:00-03:00`);
  const fim = new Date(inicio.getTime() + 86_400_000);
  return { gte: inicio, lt: fim };
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async listar(empresaId: number, query: DashboardQueryDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    const filtro = query.filtro ?? 'pendentes';
    const where: Prisma.AgendamentoWhereInput = { empresaId };
    if (filtro !== 'todos') where.status = 'AGENDADO';
    if (query.data) where.inicio = intervaloDoDia(query.data);
    // Atrasados são um subconjunto dos pendentes, calculado sem mudar o status.
    if (filtro === 'atrasados') {
      where.AND = [{ fim: { lt: new Date() } }];
    }
    return this.prisma.agendamento.findMany({
      where,
      include: DETALHES,
      orderBy: [{ inicio: 'asc' }, { id: 'asc' }],
    });
  }

  async atualizarStatus(empresaId: number, id: number, dto: UpdateStatusDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) {
      throw new BadRequestException('Identificador inválido');
    }
    if (!STATUS_FINAIS.includes(dto.status))
      throw new BadRequestException('Status inválido');
    const motivo = typeof dto.motivoCancelamento === 'string' ? dto.motivoCancelamento.trim() : '';
    if (dto.status === 'CANCELADO' && (!motivo || motivo.length > 500)) {
      throw new BadRequestException('Informe um motivo de cancelamento de até 500 caracteres.');
    }
    const existente = await this.prisma.agendamento.findFirst({
      where: { id, empresaId },
    });
    if (!existente)
      throw new NotFoundException('Agendamento não encontrado nesta empresa');
    if (existente.status !== 'AGENDADO')
      throw new ConflictException('Este agendamento já foi finalizado');
    // Cancelar vale a qualquer momento; concluir ou marcar falta, só depois do início.
    if (dto.status !== 'CANCELADO' && existente.inicio > new Date())
      throw new ConflictException(
        'O horário ainda não começou. Antes dele, só é possível cancelar.',
      );

    // A condição é conferida pelo banco no mesmo comando que altera o registro.
    // Duas requisições concorrentes não conseguem finalizar o mesmo agendamento,
    // nem finalizar um que acabou de ser remarcado para outro horário.
    const resultado = await this.prisma.agendamento.updateMany({
      where: { id, empresaId, status: 'AGENDADO', inicio: existente.inicio },
      data: { status: dto.status, motivoCancelamento: dto.status === 'CANCELADO' ? motivo : null },
    });
    if (resultado.count !== 1)
      throw new ConflictException(
        'Agendamento alterado por outra pessoa. Atualize a lista',
      );
    return this.prisma.agendamento.findFirst({
      where: { id, empresaId },
      include: DETALHES,
    });
  }
}
