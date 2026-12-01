// Responsável: Pessoa 2 (Dashboard).
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { EmpresaId } from '../common/empresa-id.decorator.js';
import { DashboardService } from './dashboard.service.js';
import { DashboardQueryDto } from './dashboard.query.js';
import { UpdateStatusDto } from './dto/update-status.dto.js';

@Controller('agendamentos')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  listar(@EmpresaId() empresaId: number, @Query() query: DashboardQueryDto) {
    return this.dashboardService.listar(empresaId, query);
  }

  @Patch(':id/status')
  atualizarStatus(
    @EmpresaId() empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.dashboardService.atualizarStatus(empresaId, id, dto);
  }
}
