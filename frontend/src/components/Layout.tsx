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

// Um item por seção; o cadastro é aberto pelo botão "Novo" da própria tela.
const SECOES = [
  { texto: 'Dashboard', Icone: LayoutDashboard, caminho: '/dashboard' },
  { texto: 'Agendamento', Icone: CalendarPlus, caminho: '/agendamentos' },
  { texto: 'Cliente', Icone: Users, caminho: '/clientes' },
  { texto: 'Profissional', Icone: UserRound, caminho: '/profissionais' },
  { texto: 'Serviço', Icone: Scissors, caminho: '/servicos' },
]

const classeDoLink = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 border-l-2 px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'border-acao bg-menu-hover text-menu-destaque'
      : 'border-transparent hover:bg-menu-hover hover:text-menu-destaque'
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
      <aside className="fixed inset-y-0 left-0 flex w-64 flex-col bg-menu text-menu-texto">
        <div className="m-4 border-y border-menu-borda px-2 py-4">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-acao uppercase">
            <Store size={14} /> Empresa ativa
          </p>
          <p className="mt-1 text-lg leading-tight font-bold break-words text-menu-destaque">{empresa?.nome}</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {SECOES.map(({ texto, Icone, caminho }) => (
            <NavLink key={caminho} to={caminho} className={classeDoLink}>
              <Icone size={18} /> {texto}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-menu-borda p-3">
          <button
            type="button"
            onClick={alterarEmpresa}
            className="btn w-full border border-menu-borda hover:bg-menu-hover hover:text-menu-destaque"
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
