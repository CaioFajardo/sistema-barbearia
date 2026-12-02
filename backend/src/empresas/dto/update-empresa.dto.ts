import { PartialType } from '@nestjs/mapped-types';
import { CreateEmpresaDto } from './create-empresa.dto.js';
import { IsBoolean, ValidateIf } from 'class-validator';

// null não vale como "não alterar"; só o telefone aceita (herda o @IsOptional).
export class UpdateEmpresaDto extends PartialType(CreateEmpresaDto, { skipNullProperties: false }) {
    @ValidateIf((_, valor) => valor !== undefined)
    @IsBoolean({ message: 'ativa deve ser verdadeiro ou falso' })
    ativa?: boolean
}
