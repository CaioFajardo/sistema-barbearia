import { ArgumentsHost, Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '../generated/prisma/client.js';

const BANCO_INDISPONIVEL = 'Banco de dados indisponível. Tente novamente em instantes.';

// Códigos do Prisma para falha de conexão ou tempo esgotado
const CODIGOS_DE_CONEXAO = ['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2037'];

/**
 * Tratamento global: converte erros do banco em respostas HTTP legíveis.
 * Exceções do NestJS (NotFoundException etc.) seguem o formato padrão.
 */
@Catch()
export class ErrosFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(ErrosFilter.name);

  catch(erro: unknown, host: ArgumentsHost) {
    const traduzido = this.traduzir(erro);

    if (traduzido) {
      this.logger.warn(erro instanceof Error ? erro.message : String(erro));
      return super.catch(traduzido, host);
    }

    return super.catch(erro, host);
  }

  private traduzir(erro: unknown): HttpException | null {
    if (erro instanceof HttpException) return null;

    if (erro instanceof Prisma.PrismaClientKnownRequestError) {
      if (erro.code === 'P2002') {
        return this.resposta(HttpStatus.CONFLICT, this.mensagemDeDuplicidade(erro));
      }
      if (erro.code === 'P2003') {
        return this.resposta(HttpStatus.CONFLICT, 'O registro está vinculado a outros dados.');
      }
      if (erro.code === 'P2025') {
        return this.resposta(HttpStatus.NOT_FOUND, 'Registro não encontrado.');
      }
    }

    if (erro instanceof Prisma.PrismaClientValidationError) {
      return this.resposta(HttpStatus.BAD_REQUEST, 'Dados inválidos.');
    }

    if (this.falhaDeConexao(erro)) {
      return this.resposta(HttpStatus.SERVICE_UNAVAILABLE, BANCO_INDISPONIVEL);
    }

    return null;
  }

  private resposta(status: HttpStatus, mensagem: string) {
    return new HttpException({ statusCode: status, message: mensagem }, status);
  }

  private mensagemDeDuplicidade(erro: Prisma.PrismaClientKnownRequestError) {
    const detalhes = JSON.stringify(erro.meta ?? {});
    if (detalhes.includes('telefone')) return 'Telefone já cadastrado nesta empresa';
    if (detalhes.includes('cnpj')) return 'Já existe empresa com este CNPJ';
    return 'Já existe um registro com esses dados.';
  }

  private falhaDeConexao(erro: unknown) {
    if (erro instanceof Prisma.PrismaClientInitializationError) return true;
    if (!(erro instanceof Error)) return false;

    const codigo = (erro as { code?: unknown }).code;
    return (
      (typeof codigo === 'string' && CODIGOS_DE_CONEXAO.includes(codigo)) ||
      /pool (timeout|failed to retrieve)|ECONNREFUSED|ECONNRESET|ETIMEDOUT|connection.*(closed|lost)|can't reach database/i.test(
        erro.message,
      )
    );
  }
}
