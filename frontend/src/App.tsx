import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { RotaProtegida } from './contexts/EmpresaContext'
import AgendamentosPage from './pages/AgendamentosPage'
import ClientesPage from './pages/ClientesPage'
import DashboardPage from './pages/DashboardPage'
import EmpresasPage from './pages/EmpresasPage'
import ProfissionaisPage from './pages/ProfissionaisPage'
import ServicosPage from './pages/ServicosPage'

// Rotas globais: já estão completas. Cada integrante edita apenas a própria página.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<EmpresasPage />} />

      <Route element={<RotaProtegida />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/agendamentos" element={<AgendamentosPage />} />
          <Route path="/clientes" element={<ClientesPage />} />
          <Route path="/profissionais" element={<ProfissionaisPage />} />
          <Route path="/servicos" element={<ServicosPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
