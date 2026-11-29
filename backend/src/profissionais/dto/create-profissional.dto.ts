import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class CreateProfissionaisDto {
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString({ message: 'O nome deve ser um texto.' })
    @IsNotEmpty({ message: 'Informe o nome.' })
    @MaxLength(191, { message: 'O nome deve ter no máximo 191 caracteres.' })
    nome: string
}
