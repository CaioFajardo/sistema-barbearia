import { Transform, Type } from 'class-transformer';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsDateString, IsInt, Matches, Max, Min } from 'class-validator';

const MAIOR_ID = 2_147_483_647;

export class AgendaQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAIOR_ID)
  profissionalId: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'data deve estar no formato AAAA-MM-DD',
  })
  @IsDateString({ strict: true }, { message: 'Informe uma data válida.' })
  data: string;

  @Type(() => Number)
  @Transform(({ value }) => (typeof value === 'number' ? [value] : value))
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(MAIOR_ID, { each: true })
  servicoIds: number[];
}
