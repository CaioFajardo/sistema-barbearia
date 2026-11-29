// Responsável: Pessoa 5
import TelaDeCadastro from '../components/cadastros/TelaDeCadastro'
import type { Servico } from '../types'
import { formatarMoeda } from '../utils/formatos'

export default function ServicosPage() {
  return (
    <TelaDeCadastro<Servico>
      titulo="Serviços"
      singular="serviço"
      recurso="/servicos"
      colunas={[
        { titulo: 'Preço', valor: (servico) => formatarMoeda(servico.preco) },
        { titulo: 'Duração', valor: (servico) => `${servico.duracaoMin} min` },
      ]}
      campos={[
        { nome: 'nome', rotulo: 'Nome', input: { maxLength: 191 } },
        {
          nome: 'preco',
          rotulo: 'Preço (R$)',
          input: { type: 'number', min: 0.01, max: 100000, step: 0.01 },
        },
        {
          nome: 'duracaoMin',
          rotulo: 'Duração (minutos)',
          input: { type: 'number', min: 5, max: 1440, step: 1 },
        },
      ]}
      avisoDeInativacao="O serviço deixa de ser aceito em novos agendamentos. Os já registrados mantêm o preço cobrado."
    />
  )
}
