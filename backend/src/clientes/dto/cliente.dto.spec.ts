import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { ArgumentMetadata, BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateClienteDto } from './create-cliente.dto.js';
import { UpdateClienteDto } from './update-cliente.dto.js';
import { UpdateEmpresaDto } from '../../empresas/dto/update-empresa.dto.js';
import { UpdateProfissionaisDto } from '../../profissionais/dto/update-profissional.dto.js';
import { UpdateServicoDto } from '../../servicos/dto/update-servico.dto.js';

const pipe = new ValidationPipe({ whitelist: true, transform: true });
const validar = (metatype: ArgumentMetadata['metatype'], corpo: object) =>
  pipe.transform(corpo, { type: 'body', metatype });

describe('Validação dos cadastros', () => {
  it('apara o nome do cliente', async () => {
    await expect(
      validar(CreateClienteDto, { nome: '  Ana  ', telefone: '11999999999' }),
    ).resolves.toMatchObject({ nome: 'Ana' });
  });

  it.each(['   ', 'a'.repeat(192)])('recusa o nome "%s"', async (nome) => {
    await expect(
      validar(CreateClienteDto, { nome, telefone: '11999999999' }),
    ).rejects.toThrow(BadRequestException);
  });

  it.each(['nome', 'telefone'])('recusa %s de empresa maior que a coluna do banco', async (campo) => {
    await expect(
      validar(UpdateEmpresaDto, { [campo]: 'a'.repeat(192) }),
    ).rejects.toThrow(BadRequestException);
  });

  it.each([
    [UpdateClienteDto, { nome: null }],
    [UpdateClienteDto, { telefone: null }],
    [UpdateProfissionaisDto, { nome: null }],
    [UpdateServicoDto, { preco: null }],
    [UpdateServicoDto, { duracaoMin: null }],
    [UpdateEmpresaDto, { nome: null }],
    [UpdateEmpresaDto, { cnpj: null }],
    [UpdateEmpresaDto, { ativa: null }],
  ])('recusa null na edição (%o)', async (dto, corpo) => {
    await expect(validar(dto, corpo)).rejects.toThrow(BadRequestException);
  });

  it('permite apagar o telefone da empresa e editar um só campo', async () => {
    await expect(validar(UpdateEmpresaDto, { telefone: null })).resolves.toMatchObject({
      telefone: null,
    });
    await expect(validar(UpdateServicoDto, { ativo: false })).resolves.toMatchObject({
      ativo: false,
    });
  });
});
