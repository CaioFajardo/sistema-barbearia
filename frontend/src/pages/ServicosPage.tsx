// Responsável: Pessoa 5
import EmConstrucao from '../components/EmConstrucao'

export default function ServicosPage() {
  return (
    <EmConstrucao
      titulo="Serviços"
      responsavel="Pessoa 5"
      tarefas={[
        'Cadastrar e editar serviços.',
        'Back-end: aceitar o campo ativo no UpdateServicoDto.',
        'Inativar com ativo: false; preços antigos permanecem no histórico.',
      ]}
    />
  )
}
