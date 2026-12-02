// Responsável: Pessoa 3 (Novo Agendamento).
import { Controller, Get, Post, Patch, Body, Query, Param, ParseIntPipe } from '@nestjs/common';
import { AgendamentosService } from './agendamentos.service.js';
import { AgendaQueryDto } from './dto/agenda-query.dto.js';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
import { RemarcacaoQueryDto, RemarcarAgendamentoDto } from './dto/remarcar-agendamento.dto.js';
import { EmpresaId } from '../common/empresa-id.decorator.js';

@Controller('agendamentos')
export class AgendamentosController {
  constructor(private readonly agendamentosService: AgendamentosService) {}

  @Get('disponibilidade')
  disponibilidade(@EmpresaId() empresaId: number, @Query() dto: AgendaQueryDto) {
    return this.agendamentosService.disponibilidade(empresaId, dto);
  }

  @Post()
  create(@EmpresaId() empresaId: number, @Body() dto: CreateAgendamentoDto) {
    return this.agendamentosService.create(empresaId, dto);
  }

  @Get(':id/disponibilidade')
  disponibilidadeDeRemarcacao(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query() dto: RemarcacaoQueryDto,
  ) {
    return this.agendamentosService.disponibilidadeDeRemarcacao(empresaId, id, dto);
  }

  @Patch(':id')
  remarcar(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RemarcarAgendamentoDto,
  ) {
    return this.agendamentosService.remarcar(empresaId, id, dto);
  }
}
