import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsInt, Max, Min } from "class-validator";

export class CreateAgendamentoDto {
    @IsInt()
    clienteId: number;

    @IsInt()
    profissionalId: number;

    @IsDateString()
    inicio: string;

    @IsArray()
    @ArrayMinSize(1, { message: 'Selecione um serviço.' })
    @ArrayMaxSize(1, { message: 'Selecione apenas um serviço.' })
    @IsInt({ each: true })
    @Min(1, { each: true })
    @Max(2_147_483_647, { each: true })
    servicoIds: number[];
}
