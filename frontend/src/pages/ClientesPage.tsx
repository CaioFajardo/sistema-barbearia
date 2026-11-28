// Responsável: Pessoa 4
import EmConstrucao from '../components/EmConstrucao'

export default function ClientesPage() {
  return (
    <EmConstrucao
      titulo="Clientes"
      responsavel="Pessoa 4"
      tarefas={[
        'Busca parcial por nome ou telefone.',
        'Cadastrar, editar e excluir clientes.',
        'Completar o ModalNovoCliente em src/components.',
      ]}
    />
  )
}
