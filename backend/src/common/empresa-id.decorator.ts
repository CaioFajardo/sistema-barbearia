import { BadRequestException, ExecutionContext, createParamDecorator } from "@nestjs/common";
import { Request } from "express";

// Maior valor aceito por uma coluna INT do MySQL
const MAIOR_ID = 2_147_483_647;

/**
 * Lê o id da empresa ativa no header x-empresa-id.
 * Só valida o formato: quem confere se a empresa existe e está ativa é
 * EmpresasService.validarEmpresaAtiva, e todo service deve filtrar por empresaId.
 */
export const EmpresaId = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): number => {
        const request = ctx.switchToHttp().getRequest<Request>();
        const valor = request.headers['x-empresa-id'];

        if (!valor) {
            throw new BadRequestException('Header x-empresa-id é obrigatório');
        }

        // Apenas dígitos: Number() sozinho aceitaria "1e0" ou "0x1"
        if (typeof valor !== 'string' || !/^[1-9]\d*$/.test(valor) || Number(valor) > MAIOR_ID) {
            throw new BadRequestException('Header x-empresa-id inválido');
        }

        return Number(valor);
    });
