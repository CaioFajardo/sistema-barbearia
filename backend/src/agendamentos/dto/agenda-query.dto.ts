import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsInt, Max, Min } from 'class-validator';
import { RemarcacaoQueryDto } from './remarcar-agendamento.dto.js';

const MAIOR_ID = 2_147_483_647;

export class AgendaQueryDto extends RemarcacaoQueryDto {
  @Type(() => Number)
  @Transform(({ value }) => (typeof value === 'number' ? [value] : value))
  @IsArray()
  @ArrayMinSize(1, { message: 'Selecione um serviço.' })
  @ArrayMaxSize(10, { message: 'Selecione no máximo 10 serviços.' })
  @ArrayUnique({ message: 'Não repita o mesmo serviço.' })
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(MAIOR_ID, { each: true })
  servicoIds: number[];
}
