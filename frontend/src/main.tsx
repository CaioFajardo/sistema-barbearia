import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import AvisoDeConexao from './components/AvisoDeConexao.tsx'
import ErroInesperado from './components/ErroInesperado.tsx'
import { EmpresaProvider } from './contexts/EmpresaContext.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErroInesperado>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <EmpresaProvider>
          <App />
          <AvisoDeConexao />
        </EmpresaProvider>
      </BrowserRouter>
    </ErroInesperado>
  </StrictMode>,
)
