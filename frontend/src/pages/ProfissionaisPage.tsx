// Responsável: Pessoa 5
import TelaDeCadastro from '../components/cadastros/TelaDeCadastro'
import type { Profissional } from '../types'

export default function ProfissionaisPage() {
  return (
    <TelaDeCadastro<Profissional>
      titulo="Profissionais"
      singular="profissional"
      recurso="/profissionais"
      campos={[{ nome: 'nome', rotulo: 'Nome', input: { maxLength: 191 } }]}
      avisoDeInativacao="O profissional deixa de receber novos agendamentos. Os já marcados e o histórico são mantidos."
    />
  )
}
