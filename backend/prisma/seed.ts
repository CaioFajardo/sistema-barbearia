// Dados de demonstração. Pode ser executado várias vezes sem duplicar registros.
//   pnpm db:seed
import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  PrismaClient,
  type StatusAgendamento,
} from '../src/generated/prisma/client.js';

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

// Horário relativo a hoje (ex.: dias = -1 é ontem)
function emDias(dias: number, hora: number, minuto = 0) {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  data.setHours(hora, minuto, 0, 0);
  return data;
}

async function main() {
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

    // Só cria a agenda de exemplo se a empresa ainda não tiver agendamentos.
    if ((await prisma.agendamento.count({ where: { empresaId } })) > 0) {
      continue;
    }

    const clientesDb = await prisma.cliente.findMany({
      where: { empresaId },
      orderBy: { id: 'asc' },
    });
    const profissional = await prisma.profissional.findFirstOrThrow({
      where: { empresaId, ativo: true },
      orderBy: { id: 'asc' },
    });
    const servico = await prisma.servico.findFirstOrThrow({
      where: { empresaId, ativo: true },
      orderBy: { id: 'asc' },
    });

    const agenda: { inicio: Date; status: StatusAgendamento }[] = [
      { inicio: emDias(-2, 10), status: 'CONCLUIDO' },
      { inicio: emDias(-2, 14), status: 'CANCELADO' },
      { inicio: emDias(-1, 11), status: 'FALTOU' },
      { inicio: emDias(-1, 16), status: 'AGENDADO' }, // atrasado
      { inicio: emDias(1, 9), status: 'AGENDADO' },
      { inicio: emDias(1, 15, 30), status: 'AGENDADO' },
    ];

    for (const [i, item] of agenda.entries()) {
      await prisma.agendamento.create({
        data: {
          ...item,
          fim: new Date(item.inicio.getTime() + servico.duracaoMin * 60_000),
          empresaId,
          clienteId: clientesDb[i % clientesDb.length].id,
          profissionalId: profissional.id,
          servicos: {
            create: [{ servicoId: servico.id, precoCobrado: servico.preco }],
          },
        },
      });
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
