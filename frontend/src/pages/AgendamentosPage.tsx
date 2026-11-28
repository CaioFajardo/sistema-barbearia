// Responsável: Pessoa 3
import EmConstrucao from '../components/EmConstrucao'

export default function AgendamentosPage() {
  return (
    <EmConstrucao
      titulo="Novo agendamento"
      responsavel="Pessoa 3"
      tarefas={[
        'Criar agendamento rápido (POST /agendamentos), usando o ModalNovoCliente.',
        'Listar os horários ocupados do dia (há um AgendaQueryDto pronto no back-end).',
        'Back-end: revisar a validação de conflito e recusar serviços inativos. O preço já é salvo em precoCobrado.',
      ]}
    />
  )
}
