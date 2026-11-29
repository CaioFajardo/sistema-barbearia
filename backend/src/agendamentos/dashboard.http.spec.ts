import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';
import { DashboardQueryDto } from './dashboard.query.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';

// Vitest não emite os metadados de parâmetros do compilador Nest/TypeScript.
Reflect.defineMetadata(
  'design:paramtypes',
  [DashboardService],
  DashboardController,
);
Reflect.defineMetadata(
  'design:paramtypes',
  [Number, DashboardQueryDto],
  DashboardController.prototype,
  'listar',
);
Reflect.defineMetadata(
  'design:paramtypes',
  [Number, Number, UpdateStatusDto],
  DashboardController.prototype,
  'atualizarStatus',
);

describe('Dashboard HTTP', () => {
  let app: INestApplication;
  const service = {
    listar: vi.fn().mockResolvedValue([]),
    atualizarStatus: vi.fn().mockResolvedValue({ id: 3, status: 'CONCLUIDO' }),
  };
  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [DashboardController],
      providers: [{ provide: DashboardService, useValue: service }],
    }).compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  it('exige empresa no header', async () => {
    await request(app.getHttpServer()).get('/agendamentos').expect(400);
  });
  it('encaminha empresa e filtros ao service', async () => {
    await request(app.getHttpServer())
      .get('/agendamentos?data=2026-11-29&filtro=atrasados')
      .set('x-empresa-id', '7')
      .expect(200, []);
    expect(service.listar).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ data: '2026-11-29', filtro: 'atrasados' }),
    );
  });
  it('rejeita filtro desconhecido', async () => {
    await request(app.getHttpServer())
      .get('/agendamentos?filtro=incorreto')
      .set('x-empresa-id', '7')
      .expect(400);
  });
  it('atualiza status por PATCH', async () => {
    await request(app.getHttpServer())
      .patch('/agendamentos/3/status')
      .set('x-empresa-id', '7')
      .send({ status: 'CONCLUIDO', empresaId: 99 })
      .expect(200);
    expect(service.atualizarStatus).toHaveBeenCalledWith(
      7,
      3,
      expect.objectContaining({ status: 'CONCLUIDO' }),
    );
    expect(service.atualizarStatus.mock.lastCall?.[2]).not.toHaveProperty(
      'empresaId',
    );
  });
  it('rejeita reabertura e identificador não numérico', async () => {
    await request(app.getHttpServer())
      .patch('/agendamentos/3/status')
      .set('x-empresa-id', '7')
      .send({ status: 'AGENDADO' })
      .expect(400);
    await request(app.getHttpServer())
      .patch('/agendamentos/abc/status')
      .set('x-empresa-id', '7')
      .send({ status: 'CONCLUIDO' })
      .expect(400);
  });
});
