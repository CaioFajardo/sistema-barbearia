# Sistema de Barbearia

Sistema para o atendente de recepção registrar agendamentos de várias barbearias, sem login.

- `backend/`: NestJS + Prisma + MySQL (porta 3000)
- `frontend/`: React + Vite + TypeScript + Tailwind CSS (porta 5173)

As [respostas às perguntas de produto](#respostas-às-perguntas-de-produto), com o que foi descartado e por quê, vêm depois das instruções para rodar.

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

O seed cadastra quatro barbearias fictícias. Na Agenda e no Dashboard, os exemplos incluem horários atrasados e futuros, atendimentos concluídos, faltas, cancelamentos com motivo e agendamentos com mais de um serviço. Os horários do dia dependem de quando o seed é executado e do expediente.

Para atualizar as datas de exemplo, `RECRIAR_AGENDA=1` apaga e recria os agendamentos **das quatro empresas de demonstração**, incluindo marcações feitas manualmente nelas. A execução padrão preenche apenas agendas vazias.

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

## Respostas às perguntas de produto

As perguntas do desafio que mais pesaram no projeto. Cada uma traz o que o grupo adotou e o que descartou, com o motivo.

- [O atendente](#o-atendente)
- [Dashboard](#dashboard)
- [Cliente](#cliente)
- [Profissional e serviço](#profissional-e-serviço)
- [Agendamento](#agendamento)
- [Erros e casos estranhos](#erros-e-casos-estranhos)
- [A API](#a-api)

### O atendente

#### Quem usa o sistema, e o que muda por ele estar com o cliente no telefone?

**Adotado:** consideramos alguém da recepção que recebe pedidos por telefone, WhatsApp e balcão, às vezes de mais de uma barbearia, e é interrompido com frequência. O que mais atrapalha é procurar informação com o cliente esperando. Por isso o menu mostra todas as seções, sem nada recolhido, a marcação cabe em uma única tela e uma operação recusada não apaga o que foi digitado.

**Descartado:**

- Submenus recolhíveis: um clique a mais para cada ação.
- Um item "Novo" no menu para cada seção: repetia o botão da tela e alongava o menu.
- Marcação dividida em etapas: o cliente muda de ideia durante a ligação, e o atendente teria de voltar telas para trocar o serviço ou o dia.

#### Como o atendente sabe em qual empresa está? E se errar?

**Adotado:** o nome da empresa ativa fica em destaque no topo do menu, em todas as telas, e "Alterar empresa" fica no fim dele. Com uma marcação preenchida e não confirmada, a troca pede confirmação. Se errar de empresa, nada se mistura, porque cada uma só enxerga os próprios dados: o agendamento é cancelado com o motivo e refeito na empresa certa.

**Descartado:** pedir confirmação da empresa a cada gravação, porque atrasaria todos os atendimentos para prevenir um erro raro.

### Dashboard

#### O que o atendente precisa ver primeiro, de manhã e no meio da tarde?

**Adotado:** todos os pendentes, de qualquer data, em quatro grupos: Atrasados, Em andamento, Hoje e Próximos dias. A ordem é a mesma o dia todo, e os agendamentos mudam de grupo conforme o relógio. No topo ficam os profissionais livres nos próximos 90 minutos, para responder "tem horário agora?". O histórico fica na Agenda, consultada por dia.

**Descartado:**

- Mostrar só o dia de hoje: um atendimento esquecido ontem sumiria da vista.
- Abas por situação: esconderiam os atrasados atrás de um clique e misturariam o histórico com o que ainda precisa de ação.

#### O que é um agendamento "pendente de finalização"? O que pede ação urgente?

**Adotado:** pendente é todo agendamento ainda não concluído, cancelado ou marcado como falta. O urgente é o atrasado, aquele cujo horário de término já passou: vem primeiro, em vermelho e com contador, até o atendente dar um destino a ele.

**Descartado:** finalizar automaticamente o que passou do horário, porque o sistema não sabe se o cliente veio.

### Cliente

#### Como encontrar um cliente que já veio, sabendo só parte da informação?

**Adotado:** busca por parte do nome ou do telefone, dentro da própria marcação. O telefone só é pesquisado quando o termo não tem letras, e não se repete dentro da mesma empresa.

**Descartado:** escolher o cliente em uma lista sem busca, porque com muitos clientes o atendente teria de rolar a lista enquanto a pessoa espera.

#### Quando o cliente é novo, onde e quando ele é cadastrado?

**Adotado:** durante a marcação, só com nome e telefone, e já fica selecionado.

**Descartado:**

- Exigir o cadastro antes, em outra tela: o atendente perderia o que já tinha preenchido.
- Pedir e-mail ou endereço: não ajudam a marcar o horário.

### Profissional e serviço

#### O que acontece com um profissional que saiu, mas tem histórico?

**Adotado:** é inativado, não excluído. O histórico continua mostrando quem atendeu, e ele deixa de ser oferecido em novas marcações, tanto na tela quanto na API. Os agendamentos já marcados continuam e podem ser finalizados; a tela avisa isso antes de inativar. O mesmo vale para serviços.

**Descartado:**

- Excluir o registro: quebraria o vínculo dos agendamentos antigos e apagaria o histórico.
- Excluir em cascata: apagaria os próprios agendamentos.
- Data de exclusão (`deletedAt`): exigiria mudar o banco, e o campo `ativo` atende ao caso.
- Cancelar os agendamentos pendentes ao inativar: afetaria clientes sem decisão do atendente.
- Impedir a inativação enquanto houver pendências: um profissional desligado continuaria disponível para novas marcações.

#### O preço de um serviço mudou. O que acontece com os agendamentos antigos?

**Adotado:** nada. O preço do momento da marcação é copiado para `AgendamentoServico.precoCobrado`. O horário final também é gravado, então mudar a duração não move o que já está marcado.

**Descartado:**

- Ler o preço atual do serviço: um reajuste mudaria valores já combinados.
- Criar um serviço novo a cada mudança de preço: duplicaria o cadastro.
- Tabela de preços com vigência: mais complexa, sem ganho para o escopo atual.

### Agendamento

#### Quantos passos são aceitáveis para marcar um horário com alguém na linha?

**Adotado:** uma tela só, com quatro escolhas (cliente, profissional, serviços e horário) e a confirmação. A data já vem com hoje. Um agendamento aceita até dez serviços diferentes, com preço e duração somados.

**Descartado:**

- Uma marcação para cada serviço: o atendente repetiria o processo e o cliente ficaria com horários separados.
- Repetir o mesmo serviço, com quantidade: caso raro, que a tabela atual não guarda.

#### Como descobrir um horário livre antes de oferecer ao cliente?

**Adotado:** a API calcula os horários livres de 5 em 5 minutos, considerando a duração dos serviços, o expediente e o que já está marcado. Não há intervalo entre atendimentos: um corte das 8h às 8h30 libera o próximo às 8h30. Com "Qualquer profissional", cada horário mostra quem pode atender (o primeiro livre por ordem de nome).

**Descartado:** digitar o horário livremente, porque o atendente só descobriria o conflito depois de oferecer o horário.

#### O que pode dar errado ao marcar, e como o sistema avisa?

**Adotado:** a API recusa horário ocupado ou fora do expediente, profissional ou serviço inativo, cliente com dois atendimentos ao mesmo tempo e início há mais de 5 minutos. Se o horário foi ocupado nesse meio tempo, a tela avisa e atualiza a lista. A tolerância de 5 minutos permite registrar o cliente que chega e já se senta.

**Descartado:** validar o conflito apenas na tela, porque duas confirmações simultâneas gravariam o mesmo horário.

#### De quantas formas um agendamento termina, e quem decide?

**Adotado:** três, decididas pelo atendente no dashboard: concluído, falta ou cancelado (com motivo). Concluído e falta só depois do início; cancelado, a qualquer momento enquanto pendente. Para mudar horário ou profissional existe "Remarcar", que mantém serviços, preço e duração.

**Descartado:** remarcar cancelando e criando outro, porque o preço seria recalculado e o histórico mostraria um cancelamento que não houve.

### Erros e casos estranhos

#### O que o atendente vê quando a API está fora do ar, demora ou recusa?

**Adotado:**

- Fora do ar (API ou banco): aviso fixo, com nova tentativa de conexão a cada 5 segundos.
- Demora acima de 10 segundos: a mensagem informa e, em uma gravação, pede para conferir se foi salva antes de repetir.
- Recusa: mensagem em português na própria tela, sem apagar o que foi digitado.
- Empresa inativa ou inexistente: volta para a escolha de empresa, com o motivo.

**Descartado:** repetir sozinho uma gravação que falhou, porque poderia duplicar o agendamento.

#### Quais ações não têm volta, e como evitar o clique errado?

**Adotado:** concluir, registrar falta, cancelar e excluir cliente pedem confirmação, e o cancelamento pede o motivo. Cliente com agendamentos não pode ser excluído.

**Descartado:** permitir reabrir um agendamento finalizado, porque o histórico deixaria de ser confiável.

### A API

#### O que faltava na API, e onde ficam as regras de negócio?

**Adotado:** criamos as rotas que as telas pediam (listagem por situação e dia, horários livres, remarcação, finalização e filtro de ativos). As regras são conferidas na API; a tela apenas evita oferecer o que seria recusado. Falhas do banco viram respostas legíveis, em português.

**Descartado:**

- Calcular os horários livres no front-end: a regra ficaria duplicada e poderia divergir da confirmação.
- Modo demonstração com uma API simulada no navegador: cada regra teria de ser escrita duas vezes.

#### Uma empresa consegue enxergar dados de outra?

**Adotado:** a empresa ativa vai no header `x-empresa-id`, e toda consulta e alteração é filtrada por ela. Como não há login, isso separa os dados no uso normal, mas não é proteção de segurança: quem chamar a API direto pode informar outra empresa.

**Descartado:**

- Login e autenticação: o desafio define que o atendente não faz login.
- Receber a empresa no corpo ou na URL: cada rota passaria a identificá-la de um jeito.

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
- Expediente de todas as empresas no horário de Brasília. De segunda a sexta, das 8h às 18h, com pausa para almoço das 12h às 13h. Sábado das 8h às 12h. Domingo fechado.

## Decisões técnicas

Complementam as respostas acima, no mesmo formato.

### 1. Exclusão mantida na API apenas para registros sem uso

**Adotado:** o `DELETE` de profissionais e serviços continua existindo, bloqueado quando há agendamento vinculado. Não há botão de excluir nas telas.

**Descartado:**

- Remover a rota: um registro criado por engano, sem histórico, não teria como ser apagado.
- Permitir excluir qualquer registro: perderia informações.

### 2. Validação dos dados

**Adotado:** a API valida os campos com mensagens em português, remove espaços nas pontas do nome e limita o preço a 2 casas decimais. As telas repetem os limites nos campos.

**Descartado:** validar só no front-end, pois a API pode ser chamada diretamente.

### 3. Uma tela compartilhada para os dois cadastros

**Adotado:** `components/cadastros/` concentra listagem, filtro, formulário e ativação; cada página informa apenas colunas e campos.

**Descartado:** duas telas independentes com o mesmo código duplicado.

### Limitações conhecidas

- A remarcação não guarda o horário anterior e não troca cliente nem serviço.
- Com "Qualquer profissional", o sistema não distribui os atendimentos por igual.
- Um atendimento que começou há mais de 5 minutos não pode mais ser registrado.
- O expediente é fixo e igual para todas as empresas, sem feriados.
- Não há tela para editar ou inativar uma empresa; só pela API.
- Só o preço é copiado para o agendamento. Renomear um serviço ou profissional muda o nome exibido no histórico. Guardar o nome no agendamento exigiria alterar o banco.
- O preço é armazenado como `Float`. `Decimal` seria mais adequado para valores monetários, mas exigiria migração e conversão na API.

## Divisão da equipe

Quem fez o quê, conforme o histórico de commits e pull requests do repositório.

| Integrante | Entrada | O que fez |
| --- | --- | --- |
| Daniel Ventura de Almeida | commits diretos | Início da API: tabelas e migrações, empresas, clientes, profissionais, serviços e o começo dos agendamentos. |
| Gustavo Barcelos | PR #1 e #7 | Estrutura do monorepo, base do front-end e tratamento global de erros. Fechamento: dashboard reorganizado, Agenda, submenus, registro de falta, validações, extras e README. |
| Camile (camilev07) | PR #2 | Ativação e inativação de profissionais e serviços e a tela compartilhada dos dois cadastros. |
| Caio Fajardo | PR #3 e #5 | Busca, cadastro e edição de clientes, cadastro rápido e a publicação do front-end no GitHub Pages. |
| OnofreAugusto | PR #5 | Primeira versão do Dashboard: listagem, filtros e finalização por empresa. |
| Gustavo Duarte | PR #4 e #6 | Novo agendamento: horários livres, bloqueio de sobreposição, expediente e testes e2e. Motivo do cancelamento e melhorias no Dashboard. |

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
