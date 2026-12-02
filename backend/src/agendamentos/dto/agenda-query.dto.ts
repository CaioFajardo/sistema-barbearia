import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, Max, Min } from 'class-validator';
import { RemarcacaoQueryDto } from './remarcar-agendamento.dto.js';

const MAIOR_ID = 2_147_483_647;

export class AgendaQueryDto extends RemarcacaoQueryDto {
  @Type(() => Number)
  @Transform(({ value }) => (typeof value === 'number' ? [value] : value))
  @IsArray()
  @ArrayMinSize(1, { message: 'Selecione um serviço.' })
  @ArrayMaxSize(1, { message: 'Selecione apenas um serviço.' })
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(MAIOR_ID, { each: true })
  servicoIds: number[];
}
