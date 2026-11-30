import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Novo agendamento (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const empresasCriadas: number[] = [];
  const data = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  const horario = (hora: string) => new Date(`${data}T${hora}:00-03:00`).toISOString();

  async function criarEmpresa() {
    const empresa = await prisma.empresa.create({
      data: { nome: 'Barbearia de teste', cnpj: randomUUID() },
    });
    const empresaId = empresa.id;
    empresasCriadas.push(empresaId);
    const cliente = await prisma.cliente.create({
      data: { empresaId, nome: 'Cliente de teste', telefone: '32987654321' },
    });
    const profissional = await prisma.profissional.create({
      data: { empresaId, nome: 'Profissional de teste' },
    });
    const corte = await prisma.servico.create({
      data: { empresaId, nome: 'Corte', preco: 29.9, duracaoMin: 30 },
    });
    const barba = await prisma.servico.create({
      data: { empresaId, nome: 'Barba', preco: 10.2, duracaoMin: 10 },
    });

    return {
      empresaId,
      clienteId: cliente.id,
      profissionalId: profissional.id,
      servicoIds: [corte.id, barba.id],
    };
  }

  type Dados = Awaited<ReturnType<typeof criarEmpresa>>;

  function consultar(dados: Dados, servicoIds = dados.servicoIds) {
    const query = new URLSearchParams({ data, profissionalId: String(dados.profissionalId) });
    servicoIds.forEach((id) => query.append('servicoIds', String(id)));
    return request(app.getHttpServer())
      .get(`/agendamentos/disponibilidade?${query}`)
      .set('x-empresa-id', String(dados.empresaId));
  }

  function confirmar({ empresaId, ...dados }: Dados, hora: string) {
    return request(app.getHttpServer())
      .post('/agendamentos')
      .set('x-empresa-id', String(empresaId))
      .send({ ...dados, inicio: horario(hora) });
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    try {
      if (empresasCriadas.length === 0) return;
      const filtro = { empresaId: { in: empresasCriadas } };
      await prisma.$transaction([
        prisma.agendamentoServico.deleteMany({ where: { agendamento: filtro } }),
        prisma.agendamento.deleteMany({ where: filtro }),
        prisma.cliente.deleteMany({ where: filtro }),
        prisma.profissional.deleteMany({ where: filtro }),
        prisma.servico.deleteMany({ where: filtro }),
        prisma.empresa.deleteMany({ where: { id: filtro.empresaId } }),
      ]);
    } finally {
      await app?.close();
    }
  });

  it('soma serviços e aplica os mesmos limites de ocupação na consulta e na confirmação', async () => {
    const dados = await criarEmpresa();
    const cotacao = await consultar(dados).expect(200);
    expect(cotacao.body).toMatchObject({ precoTotal: 40.1, duracaoTotal: 40 });
    const reserva = await confirmar(dados, '10:00').expect(201);
    expect(reserva.body).toMatchObject({
      inicio: horario('10:00'),
      fim: horario('10:40'),
      precoTotal: 40.1,
      duracaoTotal: 40,
      servicos: expect.arrayContaining([
        expect.objectContaining({ precoCobrado: 29.9 }),
        expect.objectContaining({ precoCobrado: 10.2 }),
      ]),
    });

    const [corteId] = dados.servicoIds;
    const { body } = await consultar(dados, [corteId]).expect(200);
    const horarios = body.horarios.map(({ inicio }: { inicio: string }) => inicio);
    expect(horarios).toContain(horario('09:30'));
    expect(horarios).not.toContain(horario('09:45'));
    expect(horarios).toContain(horario('10:45'));
    await confirmar({ ...dados, servicoIds: [corteId] }, '09:45').expect(409);
    await confirmar({ ...dados, servicoIds: [corteId] }, '09:30').expect(201);

    await prisma.agendamento.update({ where: { id: reserva.body.id }, data: { status: 'CANCELADO' } });
    const agendaAtual = await consultar(dados).expect(200);
    expect(agendaAtual.body.horarios).toContainEqual({ inicio: horario('10:00'), fim: horario('10:40') });
  });

  it('oferece e confirma apenas atendimentos que cabem das 8h às 18h', async () => {
    const empresa = await criarEmpresa();
    const dados = { ...empresa, servicoIds: [empresa.servicoIds[0]] };
    const { body } = await consultar(dados).expect(200);
    expect(body.horarios[0]).toEqual({ inicio: horario('08:00'), fim: horario('08:30') });
    expect(body.horarios.at(-1)).toEqual({ inicio: horario('17:30'), fim: horario('18:00') });

    await confirmar(dados, '07:45').expect(400);
    await confirmar(dados, '17:45').expect(400);
    await confirmar(dados, '18:00').expect(400);
    await confirmar(dados, '08:00').expect(201);
    await confirmar(dados, '17:30').expect(201);
  });

  it('só confirma um dos períodos concorrentes e permite escolher outro horário', async () => {
    const dados = await criarEmpresa();
    const consulta = await consultar(dados).expect(200);
    expect(consulta.body.horarios).toContainEqual({ inicio: horario('14:00'), fim: horario('14:40') });
    expect(consulta.body.horarios).toContainEqual({ inicio: horario('14:15'), fim: horario('14:55') });

    const respostas = await Promise.all([confirmar(dados, '14:00'), confirmar(dados, '14:15')]);
    expect(respostas.map((resposta) => resposta.status).sort()).toEqual([201, 409]);
    expect(respostas.find((resposta) => resposta.status === 409)?.body.message).toMatch(/Escolha outro horário/);

    const atualizada = await consultar(dados).expect(200);
    const horarios = atualizada.body.horarios.map(({ inicio }: { inicio: string }) => inicio);
    expect(horarios).not.toContain(horario('14:00'));
    expect(horarios).not.toContain(horario('14:15'));
    expect(horarios).toContain(horario('15:00'));
    await confirmar(dados, '15:00').expect(201);
  });

  it('grava uma única reserva quando três clientes disputam o mesmo horário', async () => {
    const dados = await criarEmpresa();
    const outrosClientes = await Promise.all(
      ['32987654322', '32987654323'].map((telefone) =>
        prisma.cliente.create({
          data: { empresaId: dados.empresaId, nome: 'Cliente concorrente', telefone },
        }),
      ),
    );
    const clientes = [dados.clienteId, ...outrosClientes.map(({ id }) => id)];
    const inicio = horario('11:00');
    const agenda = await consultar(dados).expect(200);
    expect(agenda.body.horarios).toContainEqual({ inicio, fim: horario('11:40') });

    const respostas = await Promise.all(
      clientes.map((clienteId) => confirmar({ ...dados, clienteId }, '11:00')),
    );
    expect(respostas.map(({ status }) => status).sort()).toEqual([201, 409, 409]);

    const vencedora = respostas.find(({ status }) => status === 201);
    const reservas = await prisma.agendamento.findMany({
      where: { empresaId: dados.empresaId, profissionalId: dados.profissionalId, inicio },
      select: { id: true, clienteId: true },
    });
    expect(reservas).toEqual([{ id: vencedora?.body.id, clienteId: vencedora?.body.clienteId }]);
  });

  it('isola clientes, profissionais, serviços e reservas por empresa ativa', async () => {
    const a = await criarEmpresa();
    const b = await criarEmpresa();
    await consultar({ ...a, profissionalId: b.profissionalId }).expect(404);
    await consultar(a, b.servicoIds).expect(404);
    await confirmar({ ...a, clienteId: b.clienteId }, '16:00').expect(404);
    await confirmar({ ...a, profissionalId: b.profissionalId }, '16:00').expect(404);
    await confirmar({ ...a, servicoIds: b.servicoIds }, '16:00').expect(404);
    await confirmar(a, '16:00').expect(201);
    await confirmar(b, '16:00').expect(201);
    await prisma.empresa.update({ where: { id: b.empresaId }, data: { ativa: false } });
    await consultar(b).expect(400);
    await confirmar(b, '17:00').expect(400);
  });
});
