import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateEmpresaDto } from './dto/create-empresa.dto.js';
import { UpdateEmpresaDto } from './dto/update-empresa.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class EmpresasService {
  constructor(private readonly prisma: PrismaService) { }

  async create(dto: CreateEmpresaDto) {
    await this.validarCnpjDisponivel(dto.cnpj)
    return this.prisma.empresa.create({ data: dto })
  }

  findAll() {
    return this.prisma.empresa.findMany({ orderBy: { nome: `asc` } });
  }

  async findOne(id: number) {
    const empresa = await this.prisma.empresa.findUnique({
      where: { id }
    })

    if (!empresa) {
      throw new NotFoundException('Empresa não encontrada')
    }

    return empresa;
  }

  async update(id: number, dto: UpdateEmpresaDto) {
    await this.findOne(id)
    if (dto.cnpj) {
      await this.validarCnpjDisponivel(dto.cnpj, id)
    }
    return this.prisma.empresa.update({ where: { id }, data: dto });
  }

  // Usada pelos outros módulos. O campo "codigo" avisa o front-end de que a
  // empresa selecionada não pode mais ser usada.
  async validarEmpresaAtiva(id: number) {
    const empresa = await this.prisma.empresa.findUnique({ where: { id } })

    if (!empresa) {
      throw new NotFoundException({
        statusCode: 404,
        codigo: 'EMPRESA_INDISPONIVEL',
        message: 'Empresa não encontrada'
      })
    }

    if (empresa.ativa === false) {
      throw new BadRequestException({
        statusCode: 400,
        codigo: 'EMPRESA_INDISPONIVEL',
        message: 'Empresa inativa'
      })
    }

    return empresa;
  }

  private async validarCnpjDisponivel(cnpj: string, ignorarId?: number) {
    const existente = await this.prisma.empresa.findUnique({ where: { cnpj } })

    if (existente && existente.id !== ignorarId) {
      throw new ConflictException('Já existe empresa com este CNPJ')
    }
  }
}
