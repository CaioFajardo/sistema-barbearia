# Sistema de Barbearia

Sistema para o atendente de recepção registrar agendamentos de várias barbearias, sem login.

- `backend/`: NestJS + Prisma + MySQL (porta 3000)
- `frontend/`: React + Vite + TypeScript + Tailwind CSS (porta 5173)

## Pré-requisitos

- Node.js 24
- pnpm (`npm install -g pnpm`)
- MySQL 8 rodando localmente

Opção com Docker, caso não tenha MySQL instalado:

```bash
docker run -d --name barbearia-mysql -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=barbearia -p 3306:3306 mysql:8.4
```

## Back-end

```bash
cd backend
pnpm install
cp .env.example .env      # ajuste a DATABASE_URL (com o Docker acima: root:root)
pnpm prisma migrate dev   # cria as tabelas
pnpm prisma generate      # gera o Prisma Client
pnpm db:seed              # dados de demonstração
pnpm start:dev
```

## Front-end (em outro terminal)

```bash
cd frontend
pnpm install
pnpm dev                  # http://localhost:5173
```

## Divisão da equipe

| Pessoa | Branch sugerida | Front-end (`frontend/src/`) | Back-end (`backend/src/`) |
| --- | --- | --- | --- |
| 1 · Base | `main` | `App.tsx`, `main.tsx`, `index.css`, `types.ts`, `services/`, `contexts/`, `utils/`, `components/Layout.tsx`, `pages/EmpresasPage.tsx` | `main.ts`, `empresas/`, `../prisma/` |
| 2 · Dashboard | `feat/dashboard` | `pages/DashboardPage.tsx` | `agendamentos/dashboard.*.ts`, `agendamentos/dto/update-status.dto.ts` |
| 3 · Agendamento | `feat/agendamento` | `pages/AgendamentosPage.tsx` | `agendamentos/agendamentos.controller.ts` e `.service.ts`, demais DTOs |
| 4 · Clientes | `feat/clientes` | `pages/ClientesPage.tsx`, `components/ModalNovoCliente.tsx` | `clientes/` |
| 5 · Profissionais, Serviços e README | `feat/cadastros` | `pages/ProfissionaisPage.tsx`, `pages/ServicosPage.tsx` | `profissionais/`, `servicos/` |

Regras para evitar conflitos:

- O banco está congelado: ninguém além da Pessoa 1 altera `prisma/`.
- Pessoas 2 e 3 dividem o módulo `agendamentos/`, já separado por arquivo: a Pessoa 2 usa `dashboard.controller.ts` e `dashboard.service.ts`; a Pessoa 3 usa `agendamentos.controller.ts` e `agendamentos.service.ts`. O `agendamentos.module.ts` já registra os quatro.
- Componentes novos usados por uma só tela ficam em `components/<tela>/`.
- Dependência nova altera o `pnpm-lock.yaml`: combine com a equipe antes.

## Isolamento entre barbearias

Não há login. A empresa ativa vai no header `x-empresa-id`, e o isolamento depende de cada rota. Em toda rota nova:

1. Receba a empresa com `@EmpresaId() empresaId: number` (nunca pelo corpo ou pela URL).
2. Chame `empresas.validarEmpresaAtiva(empresaId)`.
3. Filtre por `empresaId` toda consulta, alteração e exclusão, inclusive os ids relacionados (cliente, profissional, serviços).

## Tratamento de erros

- Back-end: lance as exceções do NestJS com mensagem em português. Erros do banco são convertidos em `common/erros.filter.ts`.
- Front-end: mostre `mensagemDeErro(erro)` na tela. Aviso de API fora do ar, empresa inativa e erro de renderização já são tratados globalmente.

## Como usar a base no front-end

```ts
import { api, mensagemDeErro } from '../services/api'

const clientes = await api.get<Cliente[]>('/clientes') // x-empresa-id é enviado sozinho
```

- Empresa ativa: `useEmpresa()`.
- Estilos prontos: `btn-primario`, `btn-secundario`, `btn-perigo`, `campo`, `rotulo`, `cartao`, `alerta-erro`.
- Formatação de moeda e data: `utils/formatos.ts`.
