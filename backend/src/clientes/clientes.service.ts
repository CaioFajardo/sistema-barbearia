import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmpresasService } from '../empresas/empresas.service.js';

@Injectable()
export class ClientesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly empresas: EmpresasService,
  ) {}

  async create(empresaId: number, dto: CreateClienteDto) {
    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.validaTelefoneDisponivel(empresaId, dto.telefone);

    return this.prisma.cliente.create({
      data: {
        nome: dto.nome,
        telefone: dto.telefone,
        empresaId,
      },
    });
  }

  async findAll(empresaId: number, busca?: string) {
    await this.empresas.validarEmpresaAtiva(empresaId);

    const termo = busca?.trim();
    // "Ana 2" é um nome: só procura no telefone quando o termo não tem letras.
    const digitos = termo && !/\p{L}/u.test(termo) ? termo.replace(/\D/g, '') : '';

    return this.prisma.cliente.findMany({
      where: {
        empresaId,
        ...(termo
          ? {
              OR: [
                { nome: { contains: termo } },
                ...(digitos ? [{ telefone: { contains: digitos } }] : []),
              ],
            }
          : {}),
      },
      orderBy: { nome: 'asc' },
    });
  }

  async findOne(data: { id: number; empresaId: number }) {
    const { id, empresaId } = data;

    await this.empresas.validarEmpresaAtiva(empresaId);

    return this.validaCliente(empresaId, id);
  }

  async update(data: { id: number; clienteData: UpdateClienteDto; empresaId: number }) {
    const { clienteData, empresaId, id } = data;
    await this.empresas.validarEmpresaAtiva(empresaId);

    await this.validaCliente(empresaId, id);

    if (clienteData.telefone) {
      await this.validaTelefoneDisponivel(empresaId, clienteData.telefone, id);
    }

    return this.prisma.cliente.update({
      data: {
        ...(clienteData.nome !== undefined ? { nome: clienteData.nome } : {}),
        ...(clienteData.telefone !== undefined ? { telefone: clienteData.telefone } : {}),
      },
      where: {
        id,
        empresaId,
      },
    });
  }

  async remove(data: { id: number; empresaId: number }) {
    const { id, empresaId } = data;

    await this.empresas.validarEmpresaAtiva(empresaId);
    await this.validaCliente(empresaId, id);

    const totalAgendamentos = await this.prisma.agendamento.count({
      where: { clienteId: id, empresaId },
    });

    if (totalAgendamentos > 0) {
      throw new ConflictException(
        'Não é possível excluir um cliente que possui agendamentos registrados.',
      );
    }

    return this.prisma.cliente.delete({
      where: {
        empresaId,
        id,
      },
    });
  }

  private async validaCliente(empresaId: number, id: number) {
    const cliente = await this.prisma.cliente.findFirst({
      where: {
        id,
        empresaId,
      },
    });

    if (!cliente) {
      throw new NotFoundException('Cliente não encontrado');
    }

    return cliente;
  }

  private async validaTelefoneDisponivel(
    empresaId: number,
    telefone: string,
    ignorarId?: number,
  ) {
    const existe = await this.prisma.cliente.findUnique({
      where: { empresaId_telefone: { empresaId, telefone } },
    });

    if (existe && existe.id !== ignorarId) {
      throw new ConflictException('Telefone já cadastrado nesta empresa');
    }
  }
}