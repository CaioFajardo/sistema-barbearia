import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { RotaProtegida } from './contexts/EmpresaContext'
import AgendaPage from './pages/AgendaPage'
import AgendamentosPage from './pages/AgendamentosPage'
import ClientesPage from './pages/ClientesPage'
import DashboardPage from './pages/DashboardPage'
import EmpresasPage from './pages/EmpresasPage'
import ProfissionaisPage from './pages/ProfissionaisPage'
import ServicosPage from './pages/ServicosPage'

// O "?" torna o "/novo" opcional na mesma rota: a tela não é recriada ao abrir o formulário.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<EmpresasPage />} />

      <Route element={<RotaProtegida />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/agendamentos" element={<AgendaPage />} />
          <Route path="/agendamentos/novo" element={<AgendamentosPage />} />
          <Route path="/clientes/novo?" element={<ClientesPage />} />
          <Route path="/profissionais/novo?" element={<ProfissionaisPage />} />
          <Route path="/servicos/novo?" element={<ServicosPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
