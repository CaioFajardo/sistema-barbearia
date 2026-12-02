# Plano para fechar o sistema (uma pessoa codificando)

Base: commit `cbbeb14`, comparado com o documento "Desafio de Produto — Sistema de Barbearia".

Os blocos estão em ordem de prioridade. Cada item vira um commit e deixa o sistema funcionando, então dá para parar onde o prazo exigir. **Os blocos 0 a 4 são o mínimo; o 5 só se sobrar tempo.**

## Situação em 02/12/2026

Blocos 1 a 4 codificados no branch `feat/fechar-sistema` e enviados no PR https://github.com/CaioFajardo/sistema-barbearia/pull/7.

| Bloco | Commit | Situação |
| --- | --- | --- |
| 0 · Ambiente | `39b0429` | Só a correção do teste. Falta rodar tudo com o MySQL. |
| 1 · Destravar | `54c6999` | Codificado. |
| 2 · O que o documento exige | `6744ae6` | Codificado. |
| 3 · Erros | `9391559` | Codificado. |
| 4 · Entrega | `dd67e24` | Faltam "Divisão da equipe" e o clone limpo. |
| 5 · Extras | — | Não iniciado. |

**Verificado:** build do back-end e do front-end e testes unitários (43) passando. **Não verificado:** nada foi executado com banco de dados, e as telas não foram vistas no navegador.

`[x]` significa feito no código ou na documentação, não testado na tela.

## Regras de negócio

- **Pendente:** todo agendamento `AGENDADO`, de qualquer data.
- **Atrasado:** pendente cujo `fim` já passou.
- **Concluído e Faltou:** só depois do `inicio`.
- **Cancelado:** a qualquer momento enquanto pendente, com motivo.
- **Concluído, Faltou e Cancelado são definitivos.**
- **Um serviço por agendamento**, como hoje. Combinações são cadastradas como serviço ("Corte + barba").
- **Sem remarcação:** cancela e cria outro.
- **Expediente** igual para todas as empresas: segunda a sexta 8h–18h, sábado 8h–12h, domingo fechado.

## Bloco 0 · Ambiente

- [ ] Instalar MySQL 8 e criar o banco `barbearia`. — *Não verificado se já está instalado.*
- [ ] Criar `backend/.env`, rodar `pnpm prisma migrate dev`, `pnpm prisma generate`, `pnpm db:seed`. — *Falta. Só o `prisma generate` foi executado; as dependências já estão instaladas.*
- [ ] Subir back e front e percorrer cada tela. Anotar o que falhar. — *Falta.*
- [ ] Rodar `pnpm test:e2e`. Falha esperada: `test/agendamentos.e2e-spec.ts` procura 12:19, fora da grade de 5 minutos; o horário correto é 12:15. — *Horário já corrigido (`39b0429`); falta rodar.*

## Bloco 1 · Destravar

- [x] **F5:** em `frontend/src/main.tsx`, `<BrowserRouter basename={import.meta.env.BASE_URL}>`. No `deploy.yml`, `cp dist/index.html dist/404.html`. No README, o endereço passa a ser `http://localhost:5173/sistema-barbearia/`. — *Falta conferir no navegador.*
- [x] **Remover o modo demonstração:** apagar `services/apiDemo.ts` e `modoDemo` em `services/api.ts`. Sem isso, cada regra teria de ser escrita duas vezes.
- [x] **Seed** (`backend/prisma/seed.ts`): datas relativas a hoje, com atrasado, em andamento, próximos de hoje e de amanhã, concluído, cancelado com motivo, falta e histórico do profissional desligado. Criar "Corte + barba" na Navalha de Ouro. `RECRIAR_AGENDA=1` recria a agenda só das empresas de demonstração. — *Falta executar contra o banco.*

## Bloco 2 · O que o documento exige

- [x] **Dashboard** (`DashboardPage.tsx`): buscar `/agendamentos?filtro=pendentes` sem data. Seções: Atrasados (em vermelho, com contador), Em andamento, Hoje, Próximos dias. Fazer junto com a Agenda, para o histórico não sumir. — *Falta conferir no navegador.*
- [x] **Submenus** (`Layout.tsx`, `App.tsx`): — *Falta conferir no navegador.*
  - Agendamento: Agenda (`/agendamentos`) e Novo (`/agendamentos/novo`).
  - Cliente, Profissional e Serviço: Lista e Novo (`/…/novo` abre o formulário que já existe).
- [x] **Agenda** (`AgendaPage.tsx`, nova): escolher a data e listar todos os agendamentos do dia com a situação e o motivo do cancelamento (`filtro=todos&data=`). — *Falta conferir no navegador.*
- [x] **Falta** (`ModalFinalizar.tsx`): botões Concluir, Não compareceu e Cancelar; os três avisam que não há volta. — *Os três botões ficam no cartão do Dashboard; cada um abre a confirmação.*
- [x] **Regra na API** (`dashboard.service.ts`): `CONCLUIDO` ou `FALTOU` com `inicio` no futuro responde 409. Incluir `inicio` nos testes atuais e criar o caso do futuro. A tela só mostra esses botões depois do início.
- [x] No mesmo arquivo, o filtro `atrasados` passa de `inicio < agora` para `fim < agora`; ajustar o teste.

## Bloco 3 · Erros que o atendente veria

- [x] **Cliente:** aparar o nome antes de validar, `@MaxLength(191)`, mensagens em português.
- [x] **`null` na edição** (cliente, profissional, serviço, empresa): `PartialType(Create…, { skipNullProperties: false })`. Em empresa, `telefone` continua aceitando `null`.
- [x] **Busca de cliente:** procurar no telefone só se o termo não tiver letras (`clientes.service.ts` e `SeletorCliente.tsx`).
- [x] **Mensagens:** tirar "Veja o terminal do back-end" e "PATCH { ativo: false }"; traduzir as de `create-agendamento.dto.ts`; profissional inativo responde 400, não 404.

## Bloco 4 · Entrega

- [x] **README:** responder às perguntas do documento no formato "Adotado / Descartado" (atendente, dashboard, cliente, agendamento, erros, API). Profissional e serviço já estão escritos. — *Escrito; o grupo precisa revisar.*
- [x] Registrar as limitações: um serviço por agendamento, sem remarcação, horário livre exige escolher o profissional, não registra atendimento já iniciado, expediente fixo, intervalo de 1 minuto (um corte das 8h às 8h30 libera 8h35).
- [ ] Atualizar a seção "Divisão da equipe" para o que de fato aconteceu. — *Falta: só o grupo sabe quem fez o quê.*
- [x] Corrigir `backend/routes.http` e substituir o `backend/README.md` padrão do NestJS.
- [ ] Clone limpo, seguindo só o README. — *Falta.*

## Bloco 5 · Se sobrar tempo, nesta ordem — não iniciado

1. Tirar o intervalo de 1 minuto (`agendamentos.service.ts`, `janelasLivres` no dashboard e o teste e2e).
2. Confirmar antes de "Alterar empresa" com formulário preenchido.
3. Remarcar: `PATCH /agendamentos/:id` com profissional e início, mantendo preço e duração.
4. Vários serviços por agendamento.
5. Horário livre com qualquer profissional e atendimento iniciado há até 5 minutos.

Cada item feito aqui sai da lista de limitações do README.

## Apresentação

O documento exige que **todos** apresentem. Quem não codificar ainda pode:

- seguir o roteiro abaixo e anotar o que quebrar;
- redigir respostas do README;
- estudar a parte que vai explicar.

**Roteiro:** escolher a empresa → ver os atrasados → marcar para cliente novo → concluir um, marcar falta em outro e cancelar um terceiro → conferir na Agenda → F5 → desligar e religar a API → trocar de empresa.
