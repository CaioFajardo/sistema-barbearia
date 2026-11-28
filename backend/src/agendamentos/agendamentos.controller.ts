// Responsável: Pessoa 3 (Novo Agendamento).
import { Controller, Post, Body } from '@nestjs/common';
import { AgendamentosService } from './agendamentos.service.js';
import { CreateAgendamentoDto } from './dto/create-agendamento.dto.js';
import { EmpresaId } from '../common/empresa-id.decorator.js';

@Controller('agendamentos')
export class AgendamentosController {
  constructor(private readonly agendamentosService: AgendamentosService) { }

  @Post()
  create(@EmpresaId() empresaId: number, @Body() dto: CreateAgendamentoDto) {
    return this.agendamentosService.create(empresaId, dto);
  }
}
