import { Module } from '@nestjs/common';
import { AgendamentosService } from './agendamentos.service.js';
import { AgendamentosController } from './agendamentos.controller.js';
import { EmpresasModule } from '../empresas/empresas.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  controllers: [AgendamentosController, DashboardController],
  providers: [AgendamentosService, DashboardService],
  imports: [EmpresasModule]
})
export class AgendamentosModule { }
