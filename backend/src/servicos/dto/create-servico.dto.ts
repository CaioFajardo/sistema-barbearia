import { Transform } from "class-transformer";
import { IsInt, IsNotEmpty, IsNumber, IsPositive, IsString, Max, MaxLength, Min } from "class-validator";

export class CreateServicoDto {
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString({ message: 'O nome deve ser um texto.' })
    @IsNotEmpty({ message: 'Informe o nome.' })
    @MaxLength(191, { message: 'O nome deve ter no máximo 191 caracteres.' })
    nome: string;

    @IsNumber({ maxDecimalPlaces: 2 }, { message: 'O preço deve ser um número com até 2 casas decimais.' })
    @IsPositive({ message: 'O preço deve ser maior que zero.' })
    @Max(100_000, { message: 'O preço deve ser no máximo 100.000.' })
    preco: number;

    @IsInt({ message: 'A duração deve ser um número inteiro de minutos.' })
    @Min(5, { message: 'A duração mínima é de 5 minutos.' })
    @Max(1440, { message: 'A duração máxima é de 1440 minutos.' })
    duracaoMin: number;
}
