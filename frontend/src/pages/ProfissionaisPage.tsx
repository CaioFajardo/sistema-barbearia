// Responsável: Pessoa 5
import EmConstrucao from '../components/EmConstrucao'

export default function ProfissionaisPage() {
  return (
    <EmConstrucao
      titulo="Profissionais"
      responsavel="Pessoa 5"
      tarefas={[
        'Cadastrar e editar profissionais.',
        'Inativar com ativo: false, preservando o histórico.',
      ]}
    />
  )
}
