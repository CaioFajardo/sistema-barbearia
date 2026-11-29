import { IsIn, IsOptional, Matches } from 'class-validator';

export class DashboardQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'data deve estar no formato AAAA-MM-DD',
  })
  data?: string;

  @IsOptional()
  @IsIn(['todos', 'pendentes', 'atrasados'], {
    message: 'filtro deve ser todos, pendentes ou atrasados',
  })
  filtro?: 'todos' | 'pendentes' | 'atrasados';
}
