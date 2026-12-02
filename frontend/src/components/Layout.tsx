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
import { haFormularioPendente } from '../utils/formularioPendente'
import ErroInesperado from './ErroInesperado'

// Os submenus ficam sempre abertos: um clique a menos com o cliente na linha.
const SECOES = [
  { texto: 'Agendamento', Icone: CalendarPlus, caminho: '/agendamentos', lista: 'Agenda' },
  { texto: 'Cliente', Icone: Users, caminho: '/clientes', lista: 'Lista' },
  { texto: 'Profissional', Icone: UserRound, caminho: '/profissionais', lista: 'Lista' },
  { texto: 'Serviço', Icone: Scissors, caminho: '/servicos', lista: 'Lista' },
]

const classeDoLink = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-slate-700 text-white' : 'hover:bg-slate-800 hover:text-white'
  }`

export default function Layout() {
  const { empresa, limparEmpresa } = useEmpresa()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // Nos cadastros, "/novo" só abre o formulário: a tela por baixo não deve ser recriada.
  const tela = pathname.replace(/^\/(clientes|profissionais|servicos)\/novo$/, '/$1')

  function alterarEmpresa() {
    if (haFormularioPendente() && !confirm('Alterar de empresa?\n\nO que foi preenchido nesta tela será perdido.')) {
      return
    }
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

        <nav className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
          <NavLink to="/dashboard" className={classeDoLink}>
            <LayoutDashboard size={18} /> Dashboard
          </NavLink>
          {SECOES.map(({ texto, Icone, caminho, lista }) => (
            <div key={caminho} role="group" aria-label={texto}>
              <p className="flex items-center gap-3 px-3 py-1 text-sm font-semibold text-slate-100">
                <Icone size={18} /> {texto}
              </p>
              <div className="ml-5 border-l border-slate-700 pl-3">
                <NavLink to={caminho} end className={classeDoLink}>
                  {lista}
                </NavLink>
                <NavLink to={`${caminho}/novo`} className={classeDoLink}>
                  Novo
                </NavLink>
              </div>
            </div>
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
        <ErroInesperado key={`${empresa?.id}${tela}`}>
          <Outlet />
        </ErroInesperado>
      </main>
    </div>
  )
}
