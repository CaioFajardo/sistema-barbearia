// Regras de marcação sem MySQL: um banco em memória aplica os mesmos filtros que o serviço pede.
// As travas (FOR UPDATE) e a concorrência só são cobertas pelo teste e2e.
import 'reflect-metadata';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AgendamentosService } from './agendamentos.service.js';
import { AgendaQueryDto } from './dto/agenda-query.dto.js';
import { RemarcacaoQueryDto } from './dto/remarcar-agendamento.dto.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { EmpresasService } from '../empresas/empresas.service.js';

type Linha = Record<string, any>;

function atende(linha: Linha, where: Linha): boolean {
  return Object.entries(where).every(([campo, condicao]) => {
    const valor = linha[campo];
    if (condicao === null || typeof condicao !== 'object' || condicao instanceof Date) {
      return valor instanceof Date ? valor.getTime() === condicao.getTime() : valor === condicao;
    }
    if ('not' in condicao) return valor !== condicao.not;
    if ('in' in condicao) return condicao.in.includes(valor);
    if ('lt' in condicao && !(valor < condicao.lt)) return false;
    if ('gt' in condicao && !(valor > condicao.gt)) return false;
    return true;
  });
}

const horario = (hora: string, data = '2027-01-05') => new Date(`${data}T${hora}:00-03:00`);

function criarBanco() {
  const agendamentos: Linha[] = [];
  const profissionais: Linha[] = [
    { id: 1, empresaId: 7, nome: 'Renan', ativo: true },
    { id: 2, empresaId: 7, nome: 'Diego', ativo: true },
    { id: 3, empresaId: 7, nome: 'Paulo', ativo: false },
    { id: 9, empresaId: 8, nome: 'De outra empresa', ativo: true },
  ];
  const clientes: Linha[] = [
    { id: 1, empresaId: 7 },
    { id: 2, empresaId: 7 },
  ];
  const servicos: Linha[] = [
    { id: 1, empresaId: 7, nome: 'Corte', preco: 45.1, duracaoMin: 30, ativo: true },
    { id: 2, empresaId: 7, nome: 'Barba', preco: 35.2, duracaoMin: 20, ativo: true },
    { id: 3, empresaId: 7, nome: 'Relaxamento', preco: 80, duracaoMin: 60, ativo: false },
  ];
  const consulta = (linhas: Linha[]) => ({
    findFirst: async ({ where }: Linha) => linhas.find((l) => atende(l, where)) ?? null,
    findMany: async ({ where, orderBy }: Linha) => {
      const achadas = linhas.filter((l) => atende(l, where));
      // Só a ordenação por nome interessa aqui.
      return orderBy ? achadas.sort((a, b) => a.nome.localeCompare(b.nome)) : achadas;
    },
  });

  const db = {
    profissional: consulta(profissionais),
    servico: consulta(servicos),
    agendamento: {
      ...consulta(agendamentos),
      create: async ({ data }: Linha) => {
        const novo = { id: agendamentos.length + 1, status: 'AGENDADO', ...data };
        agendamentos.push(novo);
        return novo;
      },
      updateMany: async ({ where, data }: Linha) => {
        const alvos = agendamentos.filter((l) => atende(l, where));
        alvos.forEach((l) => Object.assign(l, data));
        return { count: alvos.length };
      },
    },
    $queryRaw: async (partes: TemplateStringsArray, id: number, empresaId: number) => {
      const sql = partes.join('?');
      const tabela = sql.includes('FROM clientes')
        ? clientes
        : sql.includes('FROM profissionais')
          ? profissionais
          : agendamentos;
      return tabela.filter((l) => l.id === id && l.empresaId === empresaId);
    },
    $transaction: async (tarefa: (tx: unknown) => unknown) => tarefa(db),
  };
  return { db, agendamentos, profissionais, servicos };
}

describe('Marcação e remarcação', () => {
  let banco: ReturnType<typeof criarBanco>;
  let service: AgendamentosService;

  /** Agendamento já gravado: terça, 10h às 10h30, cliente 1 com o profissional 1. */
  function marcado(dados: Linha = {}) {
    const linha = {
      id: banco.agendamentos.length + 1,
      empresaId: 7,
      clienteId: 1,
      profissionalId: 1,
      status: 'AGENDADO',
      inicio: horario('10:00'),
      fim: horario('10:30'),
      ...dados,
    };
    banco.agendamentos.push(linha);
    return linha;
  }

  const novo = (dados: Linha = {}) =>
    service.create(7, {
      clienteId: 1,
      profissionalId: 1,
      servicoIds: [1],
      inicio: horario('10:00').toISOString(),
      ...dados,
    });

  const remarcar = (id: number, hora: string, profissionalId = 1, data?: string) =>
    service.remarcar(7, id, { profissionalId, inicio: horario(hora, data).toISOString() });

  const inicios = (horarios: { inicio: Date }[]) => horarios.map((h) => h.inicio.getTime());

  beforeEach(() => {
    vi.useFakeTimers();
    // Segunda-feira, antes da abertura.
    vi.setSystemTime(horario('07:00', '2027-01-04'));
    banco = criarBanco();
    service = new AgendamentosService(
      banco.db as unknown as PrismaService,
      { validarEmpresaAtiva: vi.fn() } as unknown as EmpresasService,
    );
  });
  afterEach(() => vi.useRealTimers());

  it('aceita atendimentos encostados, sem intervalo', async () => {
    marcado();
    await expect(novo({ clienteId: 2, inicio: horario('09:30').toISOString() })).resolves.toBeDefined();
    await expect(novo({ clienteId: 2, inicio: horario('10:30').toISOString() })).resolves.toBeDefined();
    await expect(novo({ clienteId: 2, inicio: horario('10:25').toISOString() })).rejects.toThrow(ConflictException);
  });

  it('omite todo atendimento que sobrepõe o almoço nas consultas de horários', async () => {
    const atual = marcado();
    const data = '2027-01-05';
    const consulta = { data, servicoIds: [1] };
    const agendas = await Promise.all([
      service.disponibilidade(7, consulta),
      service.disponibilidade(7, { ...consulta, profissionalId: 1 }),
      service.disponibilidadeDeRemarcacao(7, atual.id, { data, profissionalId: 1 }),
    ]);

    for (const { horarios } of agendas) {
      expect(horarios).toContainEqual(expect.objectContaining({ inicio: horario('11:30'), fim: horario('12:00') }));
      expect(inicios(horarios)).toContain(horario('13:00').getTime());
      expect(horarios.every(({ inicio, fim }) => fim <= horario('12:00') || inicio >= horario('13:00'))).toBe(true);
    }
  });

  it('recusa criar ou remarcar durante o almoço e aceita horários que encostam na pausa', async () => {
    const atual = marcado();
    await expect(novo({ inicio: horario('11:35').toISOString() })).rejects.toThrow('horário de almoço');
    await expect(novo({ inicio: horario('12:00').toISOString() })).rejects.toThrow('horário de almoço');
    await expect(remarcar(atual.id, '11:35')).rejects.toThrow('horário de almoço');
    await expect(remarcar(atual.id, '12:45')).rejects.toThrow('horário de almoço');
    expect(banco.agendamentos).toHaveLength(1);
    expect(atual.inicio).toEqual(horario('10:00'));

    await expect(novo({ inicio: horario('11:30').toISOString() })).resolves.toMatchObject({ fim: horario('12:00') });
    await expect(remarcar(atual.id, '13:00')).resolves.toMatchObject({ inicio: horario('13:00') });
  });

  it('remarca mantendo a duração, mesmo que o serviço tenha mudado', async () => {
    const atual = marcado({ fim: horario('10:40') });
    banco.servicos[0].duracaoMin = 90;
    await remarcar(atual.id, '14:00', 2);
    expect(atual).toMatchObject({ profissionalId: 2, inicio: horario('14:00'), fim: horario('14:40') });
    expect(banco.agendamentos).toHaveLength(1);
  });

  it('não considera o próprio agendamento um conflito', async () => {
    const atual = marcado();
    await remarcar(atual.id, '10:15');
    expect(atual.inicio).toEqual(horario('10:15'));
  });

  it('recusa remarcar sobre outro atendimento do profissional ou do cliente', async () => {
    const atual = marcado();
    marcado({ clienteId: 2, inicio: horario('14:00'), fim: horario('14:30') });
    marcado({ profissionalId: 2, inicio: horario('16:00'), fim: horario('16:30') });
    await expect(remarcar(atual.id, '14:15')).rejects.toThrow('indisponível');
    await expect(remarcar(atual.id, '16:15')).rejects.toThrow('O cliente já tem');
    expect(atual.inicio).toEqual(horario('10:00'));
  });

  it('aplica o expediente e o horário futuro na remarcação', async () => {
    const atual = marcado();
    await expect(remarcar(atual.id, '17:45')).rejects.toThrow(BadRequestException);
    await expect(remarcar(atual.id, '10:00', 1, '2027-01-10')).rejects.toThrow('domingos');
    await expect(remarcar(atual.id, '10:00', 1, '2027-01-02')).rejects.toThrow(BadRequestException);
  });

  it.each(['CONCLUIDO', 'CANCELADO', 'FALTOU'])('não remarca agendamento %s', async (status) => {
    const atual = marcado({ status });
    await expect(remarcar(atual.id, '14:00')).rejects.toThrow(ConflictException);
  });

  it('não remarca para profissional inativo ou de outra empresa, nem agendamento alheio', async () => {
    const atual = marcado();
    const alheio = marcado({ empresaId: 8, profissionalId: 9 });
    await expect(remarcar(atual.id, '14:00', 3)).rejects.toThrow('inativo');
    await expect(remarcar(atual.id, '14:00', 9)).rejects.toThrow(NotFoundException);
    await expect(remarcar(alheio.id, '14:00')).rejects.toThrow(NotFoundException);
    expect(atual.profissionalId).toBe(1);
  });

  it('soma preço e duração de vários serviços e grava o preço de cada um', async () => {
    const consulta = await service.disponibilidade(7, { profissionalId: 1, data: '2027-01-05', servicoIds: [1, 2] });
    expect(consulta).toMatchObject({ precoTotal: 80.3, duracaoTotal: 50 });

    const criado = await novo({ servicoIds: [1, 2] });
    expect(criado).toMatchObject({ precoTotal: 80.3, duracaoTotal: 50, fim: horario('10:50') });
    expect(banco.agendamentos[0].servicos.create).toEqual([
      { servicoId: 1, precoCobrado: 45.1 },
      { servicoId: 2, precoCobrado: 35.2 },
    ]);
  });

  it('recusa a lista com serviço inativo ou de outra empresa', async () => {
    await expect(novo({ servicoIds: [1, 3] })).rejects.toThrow('Serviço inativo não pode ser agendado: Relaxamento');
    await expect(novo({ servicoIds: [1, 99] })).rejects.toThrow(NotFoundException);
    expect(banco.agendamentos).toHaveLength(0);
  });

  it.each([
    [{ servicoIds: '1' }, 0],
    [{ servicoIds: ['1', '2'] }, 0],
    [{ servicoIds: ['1', '1'] }, 1],
    [{ servicoIds: [] }, 1],
    [{}, 1],
  ])('valida os serviços da consulta %o', async (parametros, erros) => {
    vi.useRealTimers();
    const dto = plainToInstance(AgendaQueryDto, { profissionalId: '1', data: '2027-01-05', ...parametros });
    expect(await validate(dto)).toHaveLength(erros);
  });

  it('com qualquer profissional, oferece cada horário em que alguém está livre', async () => {
    marcado({ profissionalId: 2 }); // Diego ocupado das 10h às 10h30
    marcado({ clienteId: 2, inicio: horario('11:00'), fim: horario('11:30') }); // Renan ocupado
    marcado({ profissionalId: 2, inicio: horario('14:00'), fim: horario('14:30') });
    marcado({ clienteId: 2, inicio: horario('14:00'), fim: horario('14:30') });

    const { horarios } = await service.disponibilidade(7, { data: '2027-01-05', servicoIds: [1] });
    const quem = new Map(horarios.map((h) => [h.inicio.getTime(), (h as { profissionalId?: number }).profissionalId]));
    expect(quem.get(horario('09:00').getTime())).toBe(2); // Diego vem antes de Renan
    expect(quem.get(horario('10:00').getTime())).toBe(1);
    expect(quem.get(horario('11:00').getTime())).toBe(2);
    expect(quem.has(horario('14:00').getTime())).toBe(false);
    expect([...quem.keys()]).toEqual([...quem.keys()].sort((a, b) => a - b));
    expect(quem.size).toBe(horarios.length);
  });

  it('aceita atendimento iniciado há até 5 minutos', async () => {
    vi.setSystemTime(horario('10:05'));
    const consulta = { profissionalId: 1, data: '2027-01-05', servicoIds: [1] };
    expect((await service.disponibilidade(7, consulta)).horarios[0].inicio).toEqual(horario('10:00'));
    await expect(novo()).resolves.toBeDefined();
  });

  it('recusa atendimento iniciado há mais de 5 minutos', async () => {
    vi.setSystemTime(horario('10:06'));
    const consulta = { profissionalId: 1, data: '2027-01-05', servicoIds: [1] };
    expect((await service.disponibilidade(7, consulta)).horarios[0].inicio).toEqual(horario('10:05'));
    await expect(novo()).rejects.toThrow('há no máximo 5 minutos');
  });

  it.each([
    [{}, 0],
    [{ profissionalId: '2' }, 0],
    [{ profissionalId: 'abc' }, 1],
    [{ profissionalId: '0' }, 1],
  ])('o profissional é opcional na consulta %o', async (parametros, erros) => {
    vi.useRealTimers();
    const dto = plainToInstance(AgendaQueryDto, { data: '2027-01-05', servicoIds: '1', ...parametros });
    expect(await validate(dto)).toHaveLength(erros);
    const remarcacao = plainToInstance(RemarcacaoQueryDto, { data: '2027-01-05', ...parametros });
    expect((await validate(remarcacao)).length === 0).toBe('profissionalId' in parametros && erros === 0);
  });

  it('oferece para remarcação os horários que ignoram o próprio agendamento', async () => {
    const atual = marcado({ fim: horario('10:40') });
    marcado({ clienteId: 2, inicio: horario('11:00'), fim: horario('11:30') });
    const { duracaoTotal, horarios } = await service.disponibilidadeDeRemarcacao(7, atual.id, {
      profissionalId: 1,
      data: '2027-01-05',
    });
    expect(duracaoTotal).toBe(40);
    expect(inicios(horarios)).toContain(horario('10:00').getTime());
    expect(inicios(horarios)).toContain(horario('10:20').getTime());
    expect(inicios(horarios)).not.toContain(horario('10:25').getTime());
  });
});
