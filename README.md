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

Testes, na pasta `backend/`:

```bash
pnpm test         # unitários, sem banco
pnpm test:e2e     # usa o banco da DATABASE_URL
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

## Agendamentos

Todas as rotas exigem o header `x-empresa-id`.

| Rota | Efeito |
| --- | --- |
| `GET /agendamentos` | Lista por situação: `filtro=pendentes` (padrão), `atrasados` ou `todos`; `data=AAAA-MM-DD` limita a um dia. |
| `GET /agendamentos/disponibilidade` | Horários livres para `data` e `servicoIds`. Sem `profissionalId`, considera todos os ativos e indica um em cada horário. |
| `POST /agendamentos` | Marca: `clienteId`, `profissionalId`, `servicoIds` (de um a dez, sem repetir) e `inicio`. |
| `GET /agendamentos/:id/disponibilidade` | Horários para remarcar um pendente: `profissionalId` e `data`. |
| `PATCH /agendamentos/:id` | Remarca um pendente: `profissionalId` e `inicio`. |
| `PATCH /agendamentos/:id/status` | Finaliza como `CONCLUIDO`, `FALTOU` ou `CANCELADO` (com `motivoCancelamento`). |

Regras:

- **Pendente** é todo agendamento ainda não finalizado, de qualquer data. **Atrasado** é o pendente cujo horário de término já passou. "Atrasado" e "Em andamento" são calculados, não gravados.
- Remarcar vale para qualquer pendente. Muda profissional e horário; cliente, serviço, preço cobrado e duração continuam, mesmo que o serviço tenha sido editado ou inativado depois.
- Concluído e Faltou só depois do início; Cancelado, a qualquer momento enquanto pendente. Os três são definitivos.
- Expediente de todas as empresas: segunda a sexta das 8h às 18h, sábado das 8h às 12h, domingo fechado (horário de Brasília).

## Respostas às perguntas de produto

Cada resposta registra a solução adotada e o que foi descartado, com o motivo. Profissionais e serviços estão em [Decisões do projeto](#decisões-do-projeto).

### O atendente

**Premissa:** é quem fica na recepção, recebe pedidos por telefone, WhatsApp e balcão, às vezes de mais de uma barbearia, e é interrompido com frequência. O que mais atrapalha é procurar informação enquanto o cliente espera.

**Adotado:**

- Menu com os submenus sempre abertos e marcação em uma única tela.
- O nome da empresa ativa fica em destaque no topo do menu, em todas as telas. "Alterar empresa" fica no fim do menu.
- Com a marcação preenchida e não confirmada, "Alterar empresa" pede confirmação antes de descartar o que foi digitado.
- Se errar de empresa, nada se mistura: cada uma só enxerga os próprios dados. Um agendamento marcado na empresa errada é cancelado com o motivo e refeito na certa.

**Descartado:**

- Submenus recolhíveis: um clique a mais para cada ação.
- Pedir confirmação da empresa a cada gravação: atrasaria todos os atendimentos para prevenir um erro raro.

### Dashboard

**Adotado:**

- Mostra todos os pendentes, de qualquer data, em quatro grupos: Atrasados, Em andamento, Hoje e Próximos dias. A ordem é a mesma de manhã e à tarde, e os agendamentos mudam de grupo conforme o relógio.
- O que pede ação urgente são os atrasados: vêm primeiro na lista, em vermelho e com contador. Cada um precisa ser concluído, marcado como falta ou cancelado.
- Os profissionais livres nos próximos 90 minutos aparecem no topo, para responder "tem horário agora?".
- O histórico fica na Agenda, consultada por dia.

**Descartado:**

- Mostrar só o dia de hoje: um atendimento esquecido ontem sumiria da vista.
- Finalizar automaticamente o que passou do horário: o sistema não sabe se o cliente veio.
- Abas por situação no dashboard: escondiam os atrasados atrás de um clique e misturavam o histórico com o que ainda precisa de ação.

### Cliente

**Adotado:**

- Busca por parte do nome ou do telefone. O telefone só é pesquisado quando o termo não tem letras.
- O cliente novo é cadastrado dentro da própria marcação (nome e telefone) e já fica selecionado.
- O telefone não se repete dentro da mesma empresa.
- Cliente com agendamentos não pode ser excluído.

**Descartado:**

- Exigir o cadastro antes, em outra tela: o atendente perderia o que já tinha preenchido.
- Pedir mais dados (e-mail, endereço): não ajudam a marcar o horário.

### Agendamento

**Adotado:**

- Uma tela só: cliente, profissional, data (já vem com hoje), serviço, horário e confirmação.
- Os horários livres são calculados pela API, de 5 em 5 minutos, considerando a duração do serviço, o expediente e o que já está marcado. Não há intervalo entre atendimentos: um corte das 8h às 8h30 libera o próximo às 8h30.
- "Qualquer profissional" mostra, em cada horário, quem pode atender (o primeiro livre por ordem de nome). Para escolher outra pessoa, basta selecioná-la.
- Dá para registrar um atendimento iniciado há até 5 minutos, para o cliente que chega e já se senta.
- A API recusa horário iniciado há mais de 5 minutos, ocupado ou fora do expediente, profissional ou serviço inativo e cliente com dois atendimentos ao mesmo tempo. Se o horário foi ocupado nesse meio tempo, a tela avisa e atualiza a lista.
- Remarcar fica no cartão do Dashboard: escolhe profissional, data e um dos horários livres, sem perder o preço combinado.
- Um agendamento termina de três formas: concluído, falta ou cancelado. Quem decide é o atendente, pelo dashboard.
- Um agendamento pode ter até dez serviços diferentes: a duração e o preço são somados, e o preço de cada um é guardado. Combinações com preço próprio continuam podendo ser cadastradas como serviço ("Corte + barba").

**Descartado:**

- Digitar o horário livremente: o atendente só descobriria o conflito depois de oferecer o horário.
- Validar conflito apenas na tela: duas confirmações simultâneas gravariam o mesmo horário.
- Repetir o mesmo serviço no agendamento (com quantidade): caso raro, que a tabela atual não guarda.
- Remarcar cancelando e criando outro: o preço seria recalculado e o histórico mostraria um cancelamento que não houve.

### Erros e casos estranhos

**Adotado:**

- API ou banco fora do ar: um aviso fixo aparece e o sistema tenta reconectar a cada 5 segundos.
- Demora acima de 10 segundos: a mensagem informa e, em uma gravação, pede para conferir se a alteração foi salva antes de repetir.
- Operação recusada: a mensagem aparece em português na própria tela, sem apagar o que foi digitado.
- Empresa inativa ou inexistente: volta para a escolha de empresa, com o motivo.
- Não podem ser desfeitos: concluir, registrar falta, cancelar e excluir cliente. Todos pedem confirmação, e o cancelamento pede o motivo.

**Descartado:**

- Repetir sozinho uma gravação que falhou: poderia duplicar o agendamento.
- Permitir reabrir um agendamento finalizado: o histórico deixaria de ser confiável.

### A API

**Adotado:**

- Rotas criadas para o que as telas precisam: listagem por situação e dia, horários livres, finalização e filtro de ativos.
- As regras de negócio são conferidas na API; a tela apenas evita oferecer o que seria recusado.
- Toda consulta e alteração de dados de uma barbearia é filtrada pela empresa do header.
- Falhas do banco são convertidas em respostas legíveis, em português.

**Descartado:**

- Calcular os horários livres da marcação no front-end: a regra ficaria duplicada e poderia divergir da confirmação.
- Modo demonstração com uma API simulada no navegador: cada regra teria de ser escrita duas vezes.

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

- A remarcação não guarda o horário anterior e não troca cliente nem serviço.
- Com "Qualquer profissional", o sistema não distribui os atendimentos por igual.
- Um atendimento que começou há mais de 5 minutos não pode mais ser registrado.
- O expediente é fixo e igual para todas as empresas, sem feriados.
- Não há tela para editar ou inativar uma empresa; só pela API.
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
