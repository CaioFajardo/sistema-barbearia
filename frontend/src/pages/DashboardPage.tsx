// Responsável: Pessoa 2
import EmConstrucao from '../components/EmConstrucao'

export default function DashboardPage() {
  return (
    <EmConstrucao
      titulo="Dashboard"
      responsavel="Pessoa 2"
      tarefas={[
        'Listar agendamentos não finalizados (pendentes e atrasados).',
        'Finalizar como Concluído, Cancelado ou Não compareceu.',
        'Back-end: implementar em dashboard.controller.ts as rotas GET /agendamentos (filtrando pela empresa) e PATCH /agendamentos/:id/status.',
      ]}
    />
  )
}
