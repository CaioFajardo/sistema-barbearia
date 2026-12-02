import 'reflect-metadata';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { DashboardService, intervaloDoDia } from './dashboard.service.js';
import { DashboardQueryDto } from './dashboard.query.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { EmpresasService } from '../empresas/empresas.service.js';

describe('Dashboard operacional', () => {
  const banco = {
    agendamento: { findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
  };
  const empresas = { validarEmpresaAtiva: vi.fn() };
  const jaComecou = new Date('2020-01-01T12:00:00Z');
  const aindaNaoComecou = new Date('2999-01-01T12:00:00Z');
  const service = new DashboardService(
    banco as unknown as PrismaService,
    empresas as unknown as EmpresasService,
  );
  beforeEach(() => vi.resetAllMocks());

  it('restringe pendentes à empresa ativa e inclui os dados da tela', async () => {
    banco.agendamento.findMany.mockResolvedValue([]);
    await service.listar(7, {});
    expect(empresas.validarEmpresaAtiva).toHaveBeenCalledWith(7);
    expect(banco.agendamento.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { empresaId: 7, status: 'AGENDADO' },
        include: expect.objectContaining({
          cliente: expect.anything(),
          profissional: expect.anything(),
          servicos: expect.anything(),
        }),
      }),
    );
  });

  it('combina data e atraso sem sobrescrever o limite do dia', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-29T15:00:00Z'));
    try {
      await service.listar(7, { data: '2026-11-29', filtro: 'atrasados' });
      expect(banco.agendamento.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            empresaId: 7,
            status: 'AGENDADO',
            inicio: {
              gte: new Date('2026-11-29T03:00:00Z'),
              lt: new Date('2026-11-30T03:00:00Z'),
            },
            AND: [{ fim: { lt: new Date('2026-11-29T15:00:00Z') } }],
          },
        }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('permite consultar todos os status', async () => {
    await service.listar(2, { filtro: 'todos' });
    expect(banco.agendamento.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { empresaId: 2 } }),
    );
  });

  it.each(['2026-02-30', '2026-13-01', 'abc', '2026-2-01'])(
    'rejeita data inválida %s',
    (data) => {
      expect(() => intervaloDoDia(data)).toThrow(BadRequestException);
    },
  );
  it('aceita dia bissexto e usa limite superior exclusivo', () => {
    expect(intervaloDoDia('2028-02-29').lt.toISOString()).toBe(
      '2028-03-01T03:00:00.000Z',
    );
  });

  it('não consulta agendamentos de empresa inativa', async () => {
    empresas.validarEmpresaAtiva.mockRejectedValue(
      new BadRequestException('Empresa inativa'),
    );
    await expect(service.listar(1, {})).rejects.toThrow('Empresa inativa');
    await expect(
      service.atualizarStatus(1, 3, { status: 'CONCLUIDO' }),
    ).rejects.toThrow('Empresa inativa');
    expect(banco.agendamento.findMany).not.toHaveBeenCalled();
    expect(banco.agendamento.updateMany).not.toHaveBeenCalled();
  });

  it.each(['CONCLUIDO', 'CANCELADO', 'FALTOU'] as const)(
    'finaliza AGENDADO como %s',
    async (status) => {
      banco.agendamento.findFirst.mockResolvedValue({
        id: 3,
        status: 'AGENDADO',
        inicio: jaComecou,
      });
      banco.agendamento.updateMany.mockResolvedValue({ count: 1 });
      const motivoCancelamento = status === 'CANCELADO' ? 'Cliente solicitou' : undefined;
      await service.atualizarStatus(7, 3, { status, motivoCancelamento });
      expect(banco.agendamento.updateMany).toHaveBeenCalledWith({
        where: { id: 3, empresaId: 7, status: 'AGENDADO', inicio: jaComecou },
        data: { status, motivoCancelamento: motivoCancelamento ?? null },
      });
    },
  );

  it.each(['CONCLUIDO', 'CANCELADO', 'FALTOU'])(
    'impede alterar estado final %s',
    async (status) => {
      banco.agendamento.findFirst.mockResolvedValue({ id: 3, status });
      await expect(
        service.atualizarStatus(7, 3, { status: 'CONCLUIDO' }),
      ).rejects.toThrow(ConflictException);
      expect(banco.agendamento.updateMany).not.toHaveBeenCalled();
    },
  );

  it('não encontra identificador de outra empresa nem o altera', async () => {
    banco.agendamento.findFirst.mockResolvedValue(null);
    await expect(
      service.atualizarStatus(7, 3, { status: 'CONCLUIDO' }),
    ).rejects.toThrow(NotFoundException);
    expect(banco.agendamento.findFirst).toHaveBeenCalledWith({
      where: { id: 3, empresaId: 7 },
    });
    expect(banco.agendamento.updateMany).not.toHaveBeenCalled();
  });

  it.each(['CONCLUIDO', 'FALTOU'] as const)(
    'impede marcar %s antes do início',
    async (status) => {
      banco.agendamento.findFirst.mockResolvedValue({
        id: 3,
        status: 'AGENDADO',
        inicio: aindaNaoComecou,
      });
      await expect(
        service.atualizarStatus(7, 3, { status }),
      ).rejects.toThrow(ConflictException);
      expect(banco.agendamento.updateMany).not.toHaveBeenCalled();
    },
  );

  it('permite cancelar antes do início', async () => {
    banco.agendamento.findFirst.mockResolvedValue({
      id: 3,
      status: 'AGENDADO',
      inicio: aindaNaoComecou,
    });
    banco.agendamento.updateMany.mockResolvedValue({ count: 1 });
    await service.atualizarStatus(7, 3, {
      status: 'CANCELADO',
      motivoCancelamento: 'Cliente solicitou',
    });
    expect(banco.agendamento.updateMany).toHaveBeenCalled();
  });

  it('somente uma de duas finalizações concorrentes tem sucesso', async () => {
    banco.agendamento.findFirst.mockResolvedValue({
      id: 3,
      status: 'AGENDADO',
      inicio: jaComecou,
    });
    banco.agendamento.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const resultados = await Promise.allSettled([
      service.atualizarStatus(7, 3, { status: 'CONCLUIDO' }),
      service.atualizarStatus(7, 3, { status: 'CANCELADO', motivoCancelamento: 'Cliente solicitou' }),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.find((r) => r.status === 'rejected')).toMatchObject({
      reason: expect.any(ConflictException),
    });
  });

  it.each([0, -1, 1.5, 2_147_483_648])('rejeita id inválido %s', async (id) => {
    await expect(
      service.atualizarStatus(1, id, { status: 'CONCLUIDO' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('valida parâmetros e status pelo DTO', async () => {
    expect(
      await validate(
        Object.assign(new DashboardQueryDto(), { filtro: 'desconhecido' }),
      ),
    ).not.toHaveLength(0);
    expect(
      await validate(
        Object.assign(new UpdateStatusDto(), { status: 'AGENDADO' }),
      ),
    ).not.toHaveLength(0);
    expect(
      await validate(
        Object.assign(new UpdateStatusDto(), { status: 'CONCLUIDO' }),
      ),
    ).toHaveLength(0);
  });
});
