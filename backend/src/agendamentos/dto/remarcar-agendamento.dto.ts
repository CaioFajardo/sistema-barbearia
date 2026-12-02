import { Type } from 'class-transformer';
import { IsDateString, IsInt, Max, Min } from 'class-validator';
import { DiaQueryDto } from './dia-query.dto.js';

const MAIOR_ID = 2_147_483_647;

/** Horários de um profissional em um dia, para remarcar. */
export class RemarcacaoQueryDto extends DiaQueryDto {
  @Type(() => Number)
  @IsInt({ message: 'Selecione um profissional.' })
  @Min(1, { message: 'Selecione um profissional.' })
  @Max(MAIOR_ID, { message: 'Selecione um profissional.' })
  profissionalId: number;
}

export class RemarcarAgendamentoDto {
  @IsInt({ message: 'Selecione um profissional.' })
  @Min(1, { message: 'Selecione um profissional.' })
  @Max(MAIOR_ID, { message: 'Selecione um profissional.' })
  profissionalId: number;

  @IsDateString({}, { message: 'Selecione um horário válido.' })
  inicio: string;
}
