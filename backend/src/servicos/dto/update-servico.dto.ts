import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CreateServicoDto } from './create-servico.dto.js';

export class UpdateServicoDto extends PartialType(CreateServicoDto) {
    // Opcional, mas não aceita null.
    @ValidateIf((_, valor) => valor !== undefined)
    @IsBoolean({ message: 'O campo "ativo" deve ser verdadeiro ou falso.' })
    ativo?: boolean;
}
