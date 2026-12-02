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
pnpm db:seed              # dados de demonstração (datas relativas a hoje)
pnpm start:dev
```

Para refazer a agenda de exemplo em outro dia (apaga os agendamentos **das duas empresas de demonstração**):

```bash
RECRIAR_AGENDA=1 pnpm db:seed              # Git Bash, Linux ou macOS
$env:RECRIAR_AGENDA=1; pnpm db:seed        # PowerShell; depois: Remove-Item Env:RECRIAR_AGENDA
```

## Front-end (em outro terminal)

```bash
cd frontend
pnpm install
pnpm dev                  # http://localhost:5173/sistema-barbearia/
```

## Profissionais e serviços

Todas as rotas exigem o header `x-empresa-id`. Valem igualmente para `/profissionais` e `/servicos`:

| Rota | Efeito |
| --- | --- |
| `GET /servicos` | Lista ativos e inativos. Com `?ativos=true`, só os ativos. |
| `GET /servicos/:id` | Consulta um registro. |
| `POST /servicos` | Cadastra (sempre ativo). |
| `PATCH /servicos/:id` | Edita. `{ "ativo": false }` inativa e `{ "ativo": true }` reativa. |
| `DELETE /servicos/:id` | Exclui apenas registro nunca usado em agendamento; caso contrário, responde 409. |

Campos: profissional tem `nome`; serviço tem `nome`, `preco` (maior que zero, até 2 casas decimais, máximo 100.000) e `duracaoMin` (inteiro de 5 a 1440).

Regras:

- Profissional ou serviço inativo é recusado em `POST /agendamentos`.
- Inativar não altera nem cancela agendamentos existentes.
- O preço de cada serviço é copiado para `precoCobrado` quando o agendamento é criado. **Telas e relatórios de agendamentos devem usar `precoCobrado`, nunca `servico.preco`.**

## Decisões do projeto

Cada decisão registra a solução adotada e as alternativas descartadas, com o motivo.

### 1. Inativação em vez de exclusão

**Adotado:** profissionais e serviços têm o campo `ativo`. As telas só permitem ativar e inativar, identificam a situação de cada registro e filtram por ela.

**Descartado:**

- Excluir o registro: quebraria o vínculo dos agendamentos antigos e apagaria o histórico.
- Excluir em cascata: apagaria os próprios agendamentos.
- Data de exclusão (`deletedAt`): exigiria mudar o banco, e o campo `ativo` atende ao requisito.

### 2. Exclusão mantida na API apenas para registros sem uso

**Adotado:** o `DELETE` continua existindo, bloqueado quando há agendamento vinculado. Não há botão de excluir nas telas.

**Descartado:**

- Remover a rota: um registro criado por engano, sem histórico, não teria como ser apagado.
- Permitir excluir qualquer registro: perderia informações.

### 3. Preço congelado no agendamento

**Adotado:** `AgendamentoServico.precoCobrado` guarda o preço do momento do agendamento. Editar ou inativar o serviço não altera esse valor. O horário final (`fim`) também é gravado, então mudar a duração não move agendamentos já marcados.

**Descartado:**

- Ler o preço atual do serviço: um reajuste mudaria valores já combinados.
- Criar um serviço novo a cada mudança de preço: duplicaria o cadastro.
- Tabela de histórico de preços com vigência: mais complexa, sem ganho para o escopo atual.

### 4. Inativação com agendamentos pendentes

**Adotado:** é permitida. Os agendamentos já marcados continuam e podem ser finalizados; a tela avisa isso antes de confirmar.

**Descartado:**

- Cancelar os agendamentos automaticamente: afetaria clientes sem decisão do atendente.
- Impedir a inativação até não haver pendências: um profissional desligado continuaria disponível para novos agendamentos.

### 5. Recusa de inativos no back-end

**Adotado:** `POST /agendamentos` valida a situação do profissional e dos serviços.

**Descartado:** apenas esconder os inativos na tela, pois a API continuaria aceitando o agendamento.

### 6. Validação dos dados

**Adotado:** a API valida os campos com mensagens em português, remove espaços nas pontas do nome e limita o preço a 2 casas decimais. As telas repetem os limites nos campos.

**Descartado:** validar só no front-end, pois a API pode ser chamada diretamente.

### 7. Uma tela compartilhada para os dois cadastros

**Adotado:** `components/cadastros/` concentra listagem, filtro, formulário e ativação; cada página informa apenas colunas e campos.

**Descartado:** duas telas independentes com o mesmo código duplicado.

### 8. Isolamento entre barbearias sem login

**Adotado:** a empresa ativa vai no header `x-empresa-id` e toda consulta é filtrada por ela.

**Descartado:**

- Login e autenticação: o sistema é de uso da recepção, sem login. O header não é proteção de segurança.
- Receber a empresa no corpo ou na URL: cada rota passaria a identificá-la de um jeito.

### Limitações conhecidas

- Só o preço é copiado para o agendamento. Renomear um serviço ou profissional muda o nome exibido no histórico. Guardar o nome no agendamento exigiria alterar o banco.
- O preço é armazenado como `Float`. `Decimal` seria mais adequado para valores monetários, mas exigiria migração e conversão na API.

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
