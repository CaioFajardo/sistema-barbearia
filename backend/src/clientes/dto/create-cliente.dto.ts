import { Transform } from "class-transformer";
import { IsNotEmpty, IsString, Matches, MaxLength } from "class-validator";

export class CreateClienteDto {
    // Apara antes de validar: um nome só com espaços é recusado.
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString({ message: 'O nome deve ser um texto.' })
    @IsNotEmpty({ message: 'Informe o nome.' })
    @MaxLength(191, { message: 'O nome deve ter no máximo 191 caracteres.' })
    nome: string;

    @Matches(/^\d{10,11}$/, {
        message: 'Telefone deve ter DDD + Número, só dígitos (10 ou 11)'
    })
    telefone: string;
}
