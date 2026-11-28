import {
  ArrowLeftRight,
  CalendarPlus,
  LayoutDashboard,
  Scissors,
  Store,
  UserRound,
  Users,
} from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEmpresa } from '../contexts/EmpresaContext'
import ErroInesperado from './ErroInesperado'

const LINKS = [
  { para: '/dashboard', texto: 'Dashboard', Icone: LayoutDashboard },
  { para: '/agendamentos', texto: 'Agendamento', Icone: CalendarPlus },
  { para: '/clientes', texto: 'Cliente', Icone: Users },
  { para: '/profissionais', texto: 'Profissional', Icone: UserRound },
  { para: '/servicos', texto: 'Serviço', Icone: Scissors },
]

export default function Layout() {
  const { empresa, limparEmpresa } = useEmpresa()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  function alterarEmpresa() {
    limparEmpresa()
    navigate('/')
  }

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 flex w-64 flex-col bg-slate-900 text-slate-300">
        <div className="m-4 rounded-xl bg-amber-400 p-4 text-slate-900">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
            <Store size={14} /> Empresa ativa
          </p>
          <p className="mt-1 text-lg leading-tight font-bold break-words">{empresa?.nome}</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {LINKS.map(({ para, texto, Icone }) => (
            <NavLink
              key={para}
              to={para}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-slate-700 text-white' : 'hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icone size={18} /> {texto}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-700 p-3">
          <button
            type="button"
            onClick={alterarEmpresa}
            className="btn w-full border border-slate-600 hover:bg-slate-800 hover:text-white"
          >
            <ArrowLeftRight size={16} /> Alterar empresa
          </button>
        </div>
      </aside>

      <main className="ml-64 p-8">
        {/* A key recria a tela (e recarrega os dados) quando a empresa muda. */}
        {/* Um erro em uma tela não derruba o menu; trocar de rota limpa o erro. */}
        <ErroInesperado key={`${empresa?.id}${pathname}`}>
          <Outlet />
        </ErroInesperado>
      </main>
    </div>
  )
}
