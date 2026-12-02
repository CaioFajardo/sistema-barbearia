import { Type } from 'class-transformer';
import { IsDateString, IsInt, Matches, Max, Min } from 'class-validator';

const MAIOR_ID = 2_147_483_647;

/** Consulta de horários de um profissional em um dia. */
export class RemarcacaoQueryDto {
  @Type(() => Number)
  @IsInt({ message: 'Selecione um profissional.' })
  @Min(1, { message: 'Selecione um profissional.' })
  @Max(MAIOR_ID, { message: 'Selecione um profissional.' })
  profissionalId: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'data deve estar no formato AAAA-MM-DD',
  })
  @IsDateString({ strict: true }, { message: 'Informe uma data válida.' })
  data: string;
}

export class RemarcarAgendamentoDto {
  @IsInt({ message: 'Selecione um profissional.' })
  @Min(1, { message: 'Selecione um profissional.' })
  @Max(MAIOR_ID, { message: 'Selecione um profissional.' })
  profissionalId: number;

  @IsDateString({}, { message: 'Selecione um horário válido.' })
  inicio: string;
}
