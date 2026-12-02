import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Novo agendamento (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const empresasCriadas: number[] = [];
  function proximaData(diaDaSemana: number) {
    const data = new Date(Date.now() + 2 * 86_400_000);
    data.setUTCDate(data.getUTCDate() + (diaDaSemana - data.getUTCDay() + 7) % 7);
    return data.toISOString().slice(0, 10);
  }

  const diaUtil = proximaData(3);
  const horario = (hora: string, data = diaUtil) => new Date(`${data}T${hora}:00-03:00`).toISOString();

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
      data: { empresaId, nome: 'Corte simples', preco: 29.9, duracaoMin: 40 },
    });
    const barba = await prisma.servico.create({
      data: { empresaId, nome: 'Somente barba', preco: 10.2, duracaoMin: 25 },
    });

    const combo = await prisma.servico.create({
      data: { empresaId, nome: 'Corte + barba', preco: 40.1, duracaoMin: 60 },
    });

    return {
      empresaId,
      clienteId: cliente.id,
      profissionalId: profissional.id,
      servicoIds: [corte.id],
      barbaId: barba.id,
      comboId: combo.id,
    };
  }

  type Dados = Awaited<ReturnType<typeof criarEmpresa>>;

  function consultar(dados: Dados, servicoIds = dados.servicoIds, data = diaUtil) {
    const query = new URLSearchParams({ data, profissionalId: String(dados.profissionalId) });
    servicoIds.forEach((id) => query.append('servicoIds', String(id)));
    return request(app.getHttpServer())
      .get(`/agendamentos/disponibilidade?${query}`)
      .set('x-empresa-id', String(dados.empresaId));
  }

  function confirmar({ empresaId, clienteId, profissionalId, servicoIds }: Dados, hora: string, data = diaUtil) {
    return request(app.getHttpServer())
      .post('/agendamentos')
      .set('x-empresa-id', String(empresaId))
      .send({ clienteId, profissionalId, servicoIds, inicio: horario(hora, data) });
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

  it('soma preço e duração dos serviços escolhidos, sem repetir', async () => {
    const dados = await criarEmpresa();
    const varios = [...dados.servicoIds, dados.barbaId];
    const cotacao = await consultar(dados, varios).expect(200);
    expect(cotacao.body).toMatchObject({ precoTotal: 40.1, duracaoTotal: 65 });
    const dupla = await confirmar({ ...dados, servicoIds: varios }, '08:00').expect(201);
    expect(dupla.body).toMatchObject({ precoTotal: 40.1, duracaoTotal: 65, fim: horario('09:05') });
    expect(dupla.body.servicos.map((s: { precoCobrado: number }) => s.precoCobrado).sort()).toEqual([10.2, 29.9]);
    await consultar(dados, []).expect(400);
    await confirmar({ ...dados, servicoIds: [dados.barbaId, dados.barbaId] }, '11:00').expect(400);

    const barba = await consultar(dados, [dados.barbaId]).expect(200);
    expect(barba.body).toMatchObject({ precoTotal: 10.2, duracaoTotal: 25 });
    const combo = await confirmar({ ...dados, servicoIds: [dados.comboId] }, '10:00').expect(201);
    expect(combo.body).toMatchObject({
      precoTotal: 40.1,
      duracaoTotal: 60,
      fim: horario('11:00'),
      servicos: [expect.objectContaining({ precoCobrado: 40.1 })],
    });
  });

  it('libera o próximo horário assim que o atendimento termina', async () => {
    const dados = await criarEmpresa();
    const cotacao = await consultar(dados).expect(200);
    expect(cotacao.body).toMatchObject({ precoTotal: 29.9, duracaoTotal: 40 });
    const reserva = await confirmar(dados, '14:00').expect(201);
    expect(reserva.body).toMatchObject({
      inicio: horario('14:00'),
      fim: horario('14:40'),
      precoTotal: 29.9,
      duracaoTotal: 40,
      servicos: [expect.objectContaining({ precoCobrado: 29.9 })],
    });

    const { body } = await consultar(dados).expect(200);
    const horarios = body.horarios.map(({ inicio }: { inicio: string }) => inicio);
    expect(horarios).toContain(horario('13:20'));
    expect(horarios.some((inicio: string) => inicio > horario('13:20') && inicio < horario('14:40'))).toBe(false);
    expect(horarios).toContain(horario('14:40'));
    await confirmar(dados, '13:25').expect(409);
    await confirmar(dados, '14:35').expect(409);
    await confirmar(dados, '13:20').expect(201);
    await confirmar(dados, '14:40').expect(201);

    await prisma.agendamento.update({ where: { id: reserva.body.id }, data: { status: 'CANCELADO' } });
    const agendaAtual = await consultar(dados).expect(200);
    expect(agendaAtual.body.horarios).toContainEqual({ inicio: horario('14:00'), fim: horario('14:40') });
  });

  it('oferece e confirma apenas atendimentos dentro do expediente e fora do almoço', async () => {
    const empresa = await criarEmpresa();
    const dados = { ...empresa, servicoIds: [empresa.servicoIds[0]] };
    const { body } = await consultar(dados).expect(200);
    expect(body.horarios[0]).toEqual({ inicio: horario('08:00'), fim: horario('08:40') });
    expect(body.horarios.at(-1)).toEqual({ inicio: horario('17:20'), fim: horario('18:00') });
    expect(body.horarios).toContainEqual({ inicio: horario('11:20'), fim: horario('12:00') });
    expect(body.horarios).toContainEqual({ inicio: horario('13:00'), fim: horario('13:40') });
    expect(body.horarios).not.toContainEqual({ inicio: horario('11:25'), fim: horario('12:05') });

    await confirmar(dados, '07:45').expect(400);
    await confirmar(dados, '11:25').expect(400);
    await confirmar(dados, '12:00').expect(400);
    await confirmar(dados, '17:45').expect(400);
    await confirmar(dados, '18:00').expect(400);
    await confirmar(dados, '08:00').expect(201);
    await confirmar(dados, '11:20').expect(201);
    await confirmar(dados, '13:00').expect(201);
    await confirmar(dados, '17:20').expect(201);
  });

  it('fecha aos domingos e aceita aos sábados apenas atendimentos que terminem até meio-dia', async () => {
    const empresa = await criarEmpresa();
    const dados = { ...empresa, servicoIds: [empresa.barbaId] };
    const sabado = proximaData(6);
    const domingo = proximaData(0);
    const agendaSabado = await consultar(dados, dados.servicoIds, sabado).expect(200);
    expect(agendaSabado.body.horarios[0]).toEqual({
      inicio: horario('08:00', sabado), fim: horario('08:25', sabado),
    });
    expect(agendaSabado.body.horarios.at(-1)).toEqual({
      inicio: horario('11:35', sabado), fim: horario('12:00', sabado),
    });

    await confirmar(dados, '11:36', sabado).expect(400);
    await confirmar(dados, '11:35', sabado).expect(201);
    const agendaDomingo = await consultar(dados, dados.servicoIds, domingo).expect(200);
    expect(agendaDomingo.body.horarios).toEqual([]);
    await confirmar(dados, '09:00', domingo).expect(400);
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

  it('sem profissional na consulta, indica quem está livre em cada horário', async () => {
    const dados = await criarEmpresa();
    const outro = await prisma.profissional.create({
      data: { empresaId: dados.empresaId, nome: 'Zeca' },
    });
    await confirmar(dados, '10:00').expect(201);
    const query = new URLSearchParams({ data: diaUtil, servicoIds: String(dados.servicoIds[0]) });
    const { body } = await request(app.getHttpServer())
      .get(`/agendamentos/disponibilidade?${query}`)
      .set('x-empresa-id', String(dados.empresaId))
      .expect(200);
    expect(body.horarios).toContainEqual({ inicio: horario('09:00'), fim: horario('09:40'), profissionalId: dados.profissionalId });
    expect(body.horarios).toContainEqual({ inicio: horario('10:00'), fim: horario('10:40'), profissionalId: outro.id });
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
