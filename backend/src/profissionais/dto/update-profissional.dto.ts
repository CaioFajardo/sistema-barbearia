import { PartialType } from '@nestjs/mapped-types';
import { CreateProfissionaisDto } from './create-profissional.dto.js';
import { IsBoolean, ValidateIf } from 'class-validator';

// null não vale como "não alterar": é validado e recusado.
export class UpdateProfissionaisDto extends PartialType(CreateProfissionaisDto, { skipNullProperties: false }) {
    // Opcional, mas não aceita null.
    @ValidateIf((_, valor) => valor !== undefined)
    @IsBoolean({ message: 'O campo "ativo" deve ser verdadeiro ou falso.' })
    ativo?: boolean;
}
