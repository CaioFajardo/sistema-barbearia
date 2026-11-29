import { PartialType } from '@nestjs/mapped-types';
import { CreateProfissionaisDto } from './create-profissional.dto.js';
import { IsBoolean, ValidateIf } from 'class-validator';

export class UpdateProfissionaisDto extends PartialType(CreateProfissionaisDto) {
    // Opcional, mas não aceita null.
    @ValidateIf((_, valor) => valor !== undefined)
    @IsBoolean({ message: 'O campo "ativo" deve ser verdadeiro ou falso.' })
    ativo?: boolean;
}
