import { IsDateString, Matches } from 'class-validator';

export class DiaQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'data deve estar no formato AAAA-MM-DD',
  })
  @IsDateString({ strict: true }, { message: 'Informe uma data válida.' })
  data: string;
}
