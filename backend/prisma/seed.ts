// Dados de demonstração. Pode ser executado várias vezes sem duplicar registros.
//   pnpm db:seed
// Com RECRIAR_AGENDA=1, apaga e recria a agenda das empresas de demonstração,
// para as datas voltarem a ser relativas a hoje.
import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  PrismaClient,
  type Prisma,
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
      { nome: 'Beatriz Andrade', telefone: '11988880004' },
      { nome: 'Daniel Nogueira', telefone: '11988880005' },
      { nome: 'Henrique Melo', telefone: '11988880006' },
      { nome: 'Letícia Ramos', telefone: '11988880007' },
      { nome: 'Marcelo Lima', telefone: '11988880008' },
      { nome: 'Natália Farias', telefone: '11988880009' },
      { nome: 'Otávio Ribeiro', telefone: '11988880010' },
      { nome: 'Samuel Correia', telefone: '11988880011' },
      { nome: 'Vítor Azevedo', telefone: '11988880012' },
    ],
    profissionais: [
      { nome: 'Renan', ativo: true },
      { nome: 'Diego', ativo: true },
      { nome: 'Paulo (desligado)', ativo: false },
      { nome: 'Caio', ativo: true },
      { nome: 'Tatiana', ativo: true },
      { nome: 'Hugo', ativo: true },
    ],
    servicos: [
      { nome: 'Corte', preco: 45, duracaoMin: 30, ativo: true },
      { nome: 'Barba', preco: 35, duracaoMin: 20, ativo: true },
      { nome: 'Corte + barba', preco: 70, duracaoMin: 50, ativo: true },
      { nome: 'Sobrancelha', preco: 20, duracaoMin: 10, ativo: true },
      { nome: 'Relaxamento', preco: 80, duracaoMin: 60, ativo: false },
      { nome: 'Corte na tesoura', preco: 55, duracaoMin: 40, ativo: true },
      { nome: 'Barboterapia', preco: 60, duracaoMin: 40, ativo: true },
      {
        nome: 'Camuflagem de grisalhos',
        preco: 65,
        duracaoMin: 35,
        ativo: true,
      },
      { nome: 'Hidratação capilar', preco: 45, duracaoMin: 25, ativo: true },
    ],
  },
  {
    nome: 'Barbearia do Bairro',
    cnpj: '22222222000122',
    telefone: '11922220000',
    clientes: [
      { nome: 'Ana Souza', telefone: '11977770001' },
      { nome: 'Bruno Ferreira', telefone: '11977770002' },
      { nome: 'Adriana Lima', telefone: '11977770003' },
      { nome: 'Bruno Menezes', telefone: '11977770004' },
      { nome: 'Cecília Barros', telefone: '11977770005' },
      { nome: 'Diego Tavares', telefone: '11977770006' },
      { nome: 'Elisa Ferreira', telefone: '11977770007' },
      { nome: 'Fábio Carvalho', telefone: '11977770008' },
      { nome: 'Giovana Melo', telefone: '11977770009' },
      { nome: 'Leonardo Alves', telefone: '11977770010' },
      { nome: 'Ricardo Cunha', telefone: '11977770011' },
    ],
    profissionais: [
      { nome: 'Sérgio', ativo: true },
      { nome: 'Lívia', ativo: true },
      { nome: 'Douglas', ativo: true },
      { nome: 'Mauro', ativo: false },
    ],
    servicos: [
      { nome: 'Corte simples', preco: 30, duracaoMin: 30, ativo: true },
      { nome: 'Corte + barba', preco: 55, duracaoMin: 50, ativo: true },
      { nome: 'Corte infantil', preco: 28, duracaoMin: 30, ativo: true },
      { nome: 'Barba expressa', preco: 22, duracaoMin: 15, ativo: true },
      { nome: 'Pezinho', preco: 12, duracaoMin: 10, ativo: true },
      { nome: 'Lavagem e finalização', preco: 20, duracaoMin: 20, ativo: true },
    ],
  },
  {
    nome: 'Barbearia Estação 12',
    cnpj: '33333333000133',
    telefone: '11933330000',
    clientes: [
      { nome: 'Felipe Martins', telefone: '11966660001' },
      { nome: 'Rafael Martins', telefone: '11966660002' },
      { nome: 'Gabriel Costa', telefone: '11966660003' },
      { nome: 'Isabela Rocha', telefone: '11966660004' },
      { nome: 'Lucas Almeida', telefone: '11966660005' },
      { nome: 'Aline Moreira', telefone: '11966660006' },
      { nome: 'Bernardo Costa', telefone: '11966660007' },
      { nome: 'Camila Nunes', telefone: '11966660008' },
      { nome: 'Davi Almeida', telefone: '11966660009' },
      { nome: 'Fernanda Leite', telefone: '11966660010' },
      { nome: 'Hélio Castro', telefone: '11966660011' },
      { nome: 'Júlia Martins', telefone: '11966660012' },
      { nome: 'Nicolas Freitas', telefone: '11966660013' },
      { nome: 'Rodrigo Pires', telefone: '11966660014' },
    ],
    profissionais: [
      { nome: 'André', ativo: true },
      { nome: 'Bianca', ativo: true },
      { nome: 'Leandro (desligado)', ativo: false },
      { nome: 'Rafaela', ativo: true },
      { nome: 'Igor', ativo: true },
      { nome: 'Cristiano', ativo: true },
    ],
    servicos: [
      { nome: 'Degradê', preco: 50, duracaoMin: 40, ativo: true },
      {
        nome: 'Barba com toalha quente',
        preco: 40,
        duracaoMin: 25,
        ativo: true,
      },
      { nome: 'Acabamento', preco: 20, duracaoMin: 15, ativo: true },
      { nome: 'Corte com desenho', preco: 60, duracaoMin: 50, ativo: true },
      { nome: 'Corte na máquina', preco: 35, duracaoMin: 25, ativo: true },
      {
        nome: 'Sobrancelha na navalha',
        preco: 18,
        duracaoMin: 10,
        ativo: true,
      },
      { nome: 'Tonalização da barba', preco: 45, duracaoMin: 25, ativo: false },
    ],
  },
  {
    nome: 'Barbearia Vila Nova',
    cnpj: '44444444000144',
    telefone: '11944440000',
    clientes: [
      { nome: 'Eduardo Santos', telefone: '11955550001' },
      { nome: 'Gustavo Pereira', telefone: '11955550002' },
      { nome: 'Pedro Henrique Santos', telefone: '11955550003' },
      { nome: 'Tiago Ribeiro', telefone: '11955550004' },
      { nome: 'Renata Oliveira', telefone: '11955550005' },
      { nome: 'Alice Oliveira', telefone: '11955550006' },
      { nome: 'Arthur Rocha', telefone: '11955550007' },
      { nome: 'Clara Santos', telefone: '11955550008' },
      { nome: 'Enzo Martins', telefone: '11955550009' },
      { nome: 'Flávia Cardoso', telefone: '11955550010' },
      { nome: 'Jorge Vidal', telefone: '11955550011' },
      { nome: 'Luiz Henrique Campos', telefone: '11955550012' },
      { nome: 'Miguel Pereira', telefone: '11955550013' },
      { nome: 'Patrícia Braga', telefone: '11955550014' },
    ],
    profissionais: [
      { nome: 'Juliana', ativo: true },
      { nome: 'Mateus', ativo: true },
      { nome: 'Vinícius', ativo: true },
      { nome: 'Beatriz', ativo: true },
      { nome: 'Felipe', ativo: true },
      { nome: 'Nando', ativo: false },
    ],
    servicos: [
      { nome: 'Corte clássico', preco: 42, duracaoMin: 30, ativo: true },
      { nome: 'Barba modelada', preco: 32, duracaoMin: 25, ativo: true },
      { nome: 'Corte infantil', preco: 35, duracaoMin: 30, ativo: true },
      { nome: 'Pigmentação', preco: 25, duracaoMin: 15, ativo: true },
      { nome: 'Alisamento', preco: 85, duracaoMin: 60, ativo: false },
      {
        nome: 'Corte social com lavagem',
        preco: 52,
        duracaoMin: 40,
        ativo: true,
      },
      { nome: 'Barba na navalha', preco: 38, duracaoMin: 25, ativo: true },
      { nome: 'Esfoliação facial', preco: 30, duracaoMin: 20, ativo: true },
      {
        nome: 'Finalização para cachos',
        preco: 32,
        duracaoMin: 25,
        ativo: true,
      },
    ],
  },
];

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

const diaEmBrasilia = (instante: number) =>
  new Date(instante + FUSO_BRASILIA).toISOString().slice(0, 10);

/** Horário de Brasília em um dia de funcionamento relativo a hoje. */
function emDias(agora: number, dias: number, hora: string) {
  let instante = agora;
  const sentido = Math.sign(dias);
  for (let restantes = Math.abs(dias); restantes > 0;) {
    instante += sentido * DIA;
    const dia = new Date(`${diaEmBrasilia(instante)}T00:00:00Z`);
    if (dia.getUTCDay() !== 0) restantes--;
  }
  return new Date(`${diaEmBrasilia(instante)}T${hora}:00-03:00`);
}

interface Exemplo {
  inicio: Date;
  status: StatusAgendamento;
  /** Posição na lista de profissionais ativos. */
  profissional?: number;
  /** Atendimento antigo de quem já saiu da barbearia. */
  desligado?: boolean;
  variosServicos?: boolean;
  motivoCancelamento?: string;
}

function agendaDeExemplo(agora: number): Exemplo[] {
  const em = (dias: number, hora: string) => emDias(agora, dias, hora);
  const abertura = em(0, '08:00');
  const diaDaSemana = abertura.getUTCDay();
  const fechamento = em(0, diaDaSemana === 6 ? '12:00' : '18:00');
  const passo = 5 * MINUTO;
  const primeiroHorario = Math.max(
    abertura.getTime(),
    Math.floor(agora / passo) * passo,
  );
  const hoje: Exemplo[] =
    diaDaSemana === 0
      ? []
      : [0, 75, 150].map((minutos, i) => ({
          inicio: new Date(primeiroHorario + minutos * MINUTO),
          status: 'AGENDADO' as const,
          profissional: i,
        }));

  return [
    { inicio: em(-10, '09:00'), status: 'CONCLUIDO', desligado: true },
    { inicio: em(-5, '10:00'), status: 'CONCLUIDO', variosServicos: true },
    { inicio: em(-3, '08:30'), status: 'CONCLUIDO', profissional: 1 },
    { inicio: em(-2, '09:00'), status: 'CONCLUIDO' },
    {
      inicio: em(-2, '10:30'),
      status: 'CANCELADO',
      motivoCancelamento: 'Cliente avisou que não poderia comparecer.',
    },
    { inicio: em(-1, '08:30'), status: 'FALTOU' },
    { inicio: em(-1, '09:30'), status: 'AGENDADO' },
    { inicio: em(-1, '10:30'), status: 'AGENDADO', profissional: 1 },
    ...hoje.filter(
      ({ inicio }) => inicio.getTime() + 60 * MINUTO <= fechamento.getTime(),
    ),
    { inicio: em(1, '08:30'), status: 'AGENDADO' },
    {
      inicio: em(1, '10:00'),
      status: 'AGENDADO',
      profissional: 1,
      variosServicos: true,
    },
    { inicio: em(2, '09:00'), status: 'AGENDADO', profissional: 2 },
    { inicio: em(2, '10:30'), status: 'AGENDADO' },
    { inicio: em(4, '09:00'), status: 'AGENDADO', variosServicos: true },
    { inicio: em(6, '10:00'), status: 'AGENDADO', profissional: 1 },
  ];
}

async function criarAgenda(
  tx: Prisma.TransactionClient,
  empresaId: number,
  agora: number,
) {
  const clientes = await tx.cliente.findMany({
    where: { empresaId },
    orderBy: { id: 'asc' },
  });
  const profissionais = await tx.profissional.findMany({
    where: { empresaId },
    orderBy: { id: 'asc' },
  });
  const ativos = profissionais.filter((p) => p.ativo);
  const desligado = profissionais.find((p) => !p.ativo);
  const servicos = await tx.servico.findMany({
    where: { empresaId, ativo: true },
    orderBy: { id: 'asc' },
  });

  if (clientes.length === 0 || servicos.length === 0) return;

  for (const [i, exemplo] of agendaDeExemplo(agora).entries()) {
    const { inicio, status, motivoCancelamento } = exemplo;
    const profissional = exemplo.desligado
      ? desligado
      : ativos[(exemplo.profissional ?? 0) % ativos.length];
    // A empresa sem profissional desligado não tem esse histórico.
    if (!profissional) continue;
    const servicosDoAtendimento = exemplo.variosServicos
      ? servicos.slice(0, 2)
      : [servicos[i % servicos.length]];
    const duracao = servicosDoAtendimento.reduce(
      (total, servico) => total + servico.duracaoMin,
      0,
    );
    const fim = new Date(inicio.getTime() + duracao * MINUTO);
    const almoco = expedienteDe(diaEmBrasilia(inicio.getTime()))?.almoco;
    if (almoco && haSobreposicao({ inicio, fim }, almoco)) continue;

    await tx.agendamento.create({
      data: {
        inicio,
        fim,
        status,
        motivoCancelamento,
        empresaId,
        clienteId: clientes[i % clientes.length].id,
        profissionalId: profissional.id,
        servicos: {
          create: servicosDoAtendimento.map((servico) => ({
            servicoId: servico.id,
            precoCobrado: servico.preco,
          })),
        },
      },
    });
  }
}

async function main() {
  const recriarAgenda = process.env.RECRIAR_AGENDA === '1';
  const agora = Date.now();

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

    await prisma.$transaction(async (tx) => {
      if (recriarAgenda) {
        await tx.agendamentoServico.deleteMany({
          where: { agendamento: { empresaId } },
        });
        await tx.agendamento.deleteMany({ where: { empresaId } });
      }

      // Só cria a agenda de exemplo se a empresa ainda não tiver agendamentos.
      if ((await tx.agendamento.count({ where: { empresaId } })) === 0) {
        await criarAgenda(tx, empresaId, agora);
      }
    });
  }

  console.log('Seed concluído.');
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
