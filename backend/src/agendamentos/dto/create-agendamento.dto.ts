import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsInt, Max, Min } from "class-validator";

export class CreateAgendamentoDto {
    @IsInt({ message: 'Selecione um cliente.' })
    clienteId: number;

    @IsInt({ message: 'Selecione um profissional.' })
    profissionalId: number;

    @IsDateString({}, { message: 'Selecione um horário válido.' })
    inicio: string;

    @IsArray({ message: 'Selecione um serviço.' })
    @ArrayMinSize(1, { message: 'Selecione um serviço.' })
    @ArrayMaxSize(1, { message: 'Selecione apenas um serviço.' })
    @IsInt({ each: true, message: 'Serviço inválido.' })
    @Min(1, { each: true, message: 'Serviço inválido.' })
    @Max(2_147_483_647, { each: true, message: 'Serviço inválido.' })
    servicoIds: number[];
}
