import { Transform } from 'class-transformer'
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator'

const normalizarCnpj = ({ value }: { value: unknown }) => {
    return typeof value === 'string' ? value.replace(/[./-]/g, '').toUpperCase() : value
}

const aparar = ({ value }: { value: unknown }) => {
    return typeof value === 'string' ? value.trim() : value
}

// Campo opcional em branco é salvo como vazio (null), não como texto
const apararOpcional = ({ value }: { value: unknown }) => {
    return typeof value === 'string' ? value.trim() || null : value
}

export class CreateEmpresaDto {
    @Transform(aparar)
    @IsString({ message: 'Nome deve ser um texto' })
    @IsNotEmpty({ message: 'Nome é obrigatório' })
    @MaxLength(191, { message: 'O nome deve ter no máximo 191 caracteres' })
    nome: string;

    @Transform(normalizarCnpj)
    @Matches(/^[A-Z0-9]{12}\d{2}$/, {
        message: "CNPJ deve ter 12 letras ou números seguidos de 2 dígitos"
    })
    cnpj: string;

    @Transform(apararOpcional)
    @IsOptional()
    @IsString({ message: 'Telefone deve ser um texto' })
    @MaxLength(191, { message: 'O telefone deve ter no máximo 191 caracteres' })
    telefone?: string;
}
