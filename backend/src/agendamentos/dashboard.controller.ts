// Responsável: Pessoa 2 (Dashboard).
// Rotas esperadas: GET /agendamentos e PATCH /agendamentos/:id/status
import { Controller } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';

@Controller('agendamentos')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}
}
