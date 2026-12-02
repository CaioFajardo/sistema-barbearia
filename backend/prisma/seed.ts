// Dados de demonstração. Pode ser executado várias vezes sem duplicar registros.
//   pnpm db:seed
// Com RECRIAR_AGENDA=1, apaga e recria a agenda das empresas de demonstração,
// para as datas voltarem a ser relativas a hoje.
import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  PrismaClient,
  type StatusAgendamento,
} from '../src/generated/prisma/client.js';
import { expedienteDe, FUSO_BRASILIA, haSobreposicao } from '../src/agendamentos/expediente.js';

const prisma = new PrismaClient({
  adapter: new PrismaMariaDb(process.env.DATABASE_URL!),
});

const EMPRESAS = [
  {
    nome: 'Barbearia Navalha de Ouro',
    cnpj: '11111111000111',
    telefone: '11911110000',
    clientes: [
      { nome: 'Carlos Andrade', telefone: '11988880001' },
      { nome: 'Marcos Vinícius', telefone: '11988880002' },
      { nome: 'João Pedro Lima', telefone: '11988880003' },
    ],
    profissionais: [
      { nome: 'Renan', ativo: true },
      { nome: 'Diego', ativo: true },
      { nome: 'Paulo (desligado)', ativo: false },
    ],
    servicos: [
      { nome: 'Corte', preco: 45, duracaoMin: 30, ativo: true },
      { nome: 'Barba', preco: 35, duracaoMin: 20, ativo: true },
      { nome: 'Corte + barba', preco: 70, duracaoMin: 50, ativo: true },
      { nome: 'Sobrancelha', preco: 20, duracaoMin: 10, ativo: true },
      { nome: 'Relaxamento', preco: 80, duracaoMin: 60, ativo: false },
    ],
  },
  {
    nome: 'Barbearia do Bairro',
    cnpj: '22222222000122',
    telefone: '11922220000',
    clientes: [
      { nome: 'Ana Souza', telefone: '11977770001' },
      { nome: 'Bruno Ferreira', telefone: '11977770002' },
    ],
    profissionais: [{ nome: 'Sérgio', ativo: true }],
    servicos: [
      { nome: 'Corte simples', preco: 30, duracaoMin: 30, ativo: true },
      { nome: 'Corte + barba', preco: 55, duracaoMin: 50, ativo: true },
    ],
  },
];

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

const diaEmBrasilia = (instante: number) =>
  new Date(instante + FUSO_BRASILIA).toISOString().slice(0, 10);

/** Horário de Brasília em um dia relativo a hoje (-1 é ontem). Pula o domingo. */
function emDias(dias: number, hora: string) {
  let instante = Date.now() + dias * DIA;
  if (new Date(`${diaEmBrasilia(instante)}T00:00:00Z`).getUTCDay() === 0) {
    instante += Math.sign(dias) * DIA;
  }
  return new Date(`${diaEmBrasilia(instante)}T${hora}:00-03:00`);
}

/** Relativo a agora, na grade de 5 minutos. */
function daquiA(minutos: number) {
  const passo = 5 * MINUTO;
  return new Date(Math.round((Date.now() + minutos * MINUTO) / passo) * passo);
}

interface Exemplo {
  inicio: Date;
  status: StatusAgendamento;
  /** Posição na lista de profissionais ativos. */
  profissional?: number;
  /** Atendimento antigo de quem já saiu da barbearia. */
  desligado?: boolean;
  motivoCancelamento?: string;
}

function agendaDeExemplo(): Exemplo[] {
  return [
    { inicio: emDias(-10, '15:00'), status: 'CONCLUIDO', desligado: true },
    { inicio: emDias(-2, '10:00'), status: 'CONCLUIDO' },
    {
      inicio: emDias(-2, '14:00'),
      status: 'CANCELADO',
      motivoCancelamento: 'Cliente avisou que não poderia comparecer.',
    },
    { inicio: emDias(-1, '11:00'), status: 'FALTOU' },
    { inicio: emDias(-1, '16:00'), status: 'AGENDADO' }, // atrasado
    { inicio: daquiA(-15), status: 'AGENDADO' }, // em andamento
    { inicio: daquiA(60), status: 'AGENDADO' },
    { inicio: daquiA(120), status: 'AGENDADO', profissional: 1 },
    { inicio: emDias(1, '09:00'), status: 'AGENDADO' },
    { inicio: emDias(1, '15:30'), status: 'AGENDADO', profissional: 1 },
  ];
}

async function criarAgenda(empresaId: number) {
  const clientes = await prisma.cliente.findMany({
    where: { empresaId },
    orderBy: { id: 'asc' },
  });
  const profissionais = await prisma.profissional.findMany({
    where: { empresaId },
    orderBy: { id: 'asc' },
  });
  const ativos = profissionais.filter((p) => p.ativo);
  const desligado = profissionais.find((p) => !p.ativo);
  const servicos = await prisma.servico.findMany({
    where: { empresaId, ativo: true },
    orderBy: { id: 'asc' },
  });

  for (const [i, exemplo] of agendaDeExemplo().entries()) {
    const { inicio, status, motivoCancelamento } = exemplo;
    const profissional = exemplo.desligado
      ? desligado
      : ativos[(exemplo.profissional ?? 0) % ativos.length];
    // A empresa sem profissional desligado não tem esse histórico.
    if (!profissional) continue;
    const servico = servicos[i % servicos.length];
    const fim = new Date(inicio.getTime() + servico.duracaoMin * MINUTO);
    const almoco = expedienteDe(diaEmBrasilia(inicio.getTime()))?.almoco;
    if (almoco && haSobreposicao({ inicio, fim }, almoco)) continue;

    await prisma.agendamento.create({
      data: {
        inicio,
        fim,
        status,
        motivoCancelamento,
        empresaId,
        clienteId: clientes[i % clientes.length].id,
        profissionalId: profissional.id,
        servicos: {
          create: [{ servicoId: servico.id, precoCobrado: servico.preco }],
        },
      },
    });
  }
}

async function main() {
  const recriarAgenda = process.env.RECRIAR_AGENDA === '1';

  for (const dados of EMPRESAS) {
    const { clientes, profissionais, servicos, ...empresaDados } = dados;

    const empresa = await prisma.empresa.upsert({
      where: { cnpj: empresaDados.cnpj },
      update: {},
      create: empresaDados,
    });
    const empresaId = empresa.id;

    for (const cliente of clientes) {
      await prisma.cliente.upsert({
        where: {
          empresaId_telefone: { empresaId, telefone: cliente.telefone },
        },
        update: {},
        create: { ...cliente, empresaId },
      });
    }

    for (const profissional of profissionais) {
      const existe = await prisma.profissional.findFirst({
        where: { empresaId, nome: profissional.nome },
      });
      if (!existe) {
        await prisma.profissional.create({
          data: { ...profissional, empresaId },
        });
      }
    }

    for (const servico of servicos) {
      const existe = await prisma.servico.findFirst({
        where: { empresaId, nome: servico.nome },
      });
      if (!existe) {
        await prisma.servico.create({ data: { ...servico, empresaId } });
      }
    }

    if (recriarAgenda) {
      await prisma.$transaction([
        prisma.agendamentoServico.deleteMany({
          where: { agendamento: { empresaId } },
        }),
        prisma.agendamento.deleteMany({ where: { empresaId } }),
      ]);
    }

    // Só cria a agenda de exemplo se a empresa ainda não tiver agendamentos.
    if ((await prisma.agendamento.count({ where: { empresaId } })) === 0) {
      await criarAgenda(empresaId);
    }
  }

  console.log('Seed concluído.');
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
