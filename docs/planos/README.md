# Plano para fechar o sistema (uma pessoa codificando)

Base: commit `cbbeb14`, comparado com o documento "Desafio de Produto — Sistema de Barbearia".

Os blocos estão em ordem de prioridade. Cada item vira um commit e deixa o sistema funcionando, então dá para parar onde o prazo exigir. **Os blocos 0 a 4 são o mínimo; o 5 só se sobrar tempo.**

## Situação em 02/12/2026

Blocos 1 a 5 codificados no branch `feat/fechar-sistema`. PR: https://github.com/CaioFajardo/sistema-barbearia/pull/7.

| Bloco | Commit | Situação |
| --- | --- | --- |
| 0 · Ambiente | `39b0429` | Só a correção do teste. Falta rodar tudo com o MySQL. |
| 1 · Destravar | `54c6999` | Codificado. |
| 2 · O que o documento exige | `6744ae6` | Codificado. |
| 3 · Erros | `9391559` | Codificado. |
| 4 · Entrega | `dd67e24` | "Divisão da equipe" preenchida; o grupo precisa conferir. Clone limpo feito sem a parte do banco. |
| 5 · Extras | `051cbb1` a `d1ed4a4` | Codificado. |

**Verificado:** build do back-end e do front-end e testes unitários (67) passando, também em um clone limpo. A API compilada foi executada com um banco **falso, em memória**: os testes e2e de agendamento (8) passaram e, no Edge, foram percorridos escolha de empresa, atrasados, marcação com cliente novo, remarcação, conclusão, falta, cancelamento, Agenda, F5 (no servidor de desenvolvimento), API fora do ar e troca de empresa.

**Não verificado:** nada foi executado com MySQL (migração, seed, `pnpm test:e2e`, travas de concorrência), e o F5 não foi testado no GitHub Pages.

`[x]` significa feito e conferido como descrito acima.

## Regras de negócio

- **Pendente:** todo agendamento `AGENDADO`, de qualquer data.
- **Atrasado:** pendente cujo `fim` já passou.
- **Concluído e Faltou:** só depois do `inicio`.
- **Cancelado:** a qualquer momento enquanto pendente, com motivo.
- **Concluído, Faltou e Cancelado são definitivos.**
- **De um a dez serviços** diferentes por agendamento, com preço e duração somados.
- **Remarcação** de pendente: muda profissional e horário, mantém serviços, preço e duração.
- **Início** futuro ou há no máximo 5 minutos.
- **Expediente** igual para todas as empresas: segunda a sexta 8h–18h, sábado 8h–12h, domingo fechado.

## Bloco 0 · Ambiente

- [ ] Instalar MySQL 8 e criar o banco `barbearia`. — *Não verificado se já está instalado.*
- [ ] Criar `backend/.env`, rodar `pnpm prisma migrate dev`, `pnpm prisma generate`, `pnpm db:seed`. — *Falta. Só o `prisma generate` foi executado; as dependências já estão instaladas.*
- [ ] Subir back e front e percorrer cada tela. Anotar o que falhar. — *Falta.*
- [ ] Rodar `pnpm test:e2e`. — *Falta rodar contra o MySQL. O teste foi atualizado para os extras e passa com o banco em memória.*

## Bloco 1 · Destravar

- [x] **F5:** em `frontend/src/main.tsx`, `<BrowserRouter basename={import.meta.env.BASE_URL}>`. No `deploy.yml`, `cp dist/index.html dist/404.html`. No README, o endereço passa a ser `http://localhost:5173/sistema-barbearia/`. — *Conferido no servidor de desenvolvimento; falta no GitHub Pages.*
- [x] **Remover o modo demonstração:** apagar `services/apiDemo.ts` e `modoDemo` em `services/api.ts`. Sem isso, cada regra teria de ser escrita duas vezes.
- [x] **Seed** (`backend/prisma/seed.ts`): datas relativas a hoje, com atrasado, em andamento, próximos de hoje e de amanhã, concluído, cancelado com motivo, falta e histórico do profissional desligado. Criar "Corte + barba" na Navalha de Ouro. `RECRIAR_AGENDA=1` recria a agenda só das empresas de demonstração. — *Falta executar contra o banco.*

## Bloco 2 · O que o documento exige

- [x] **Dashboard** (`DashboardPage.tsx`): buscar `/agendamentos?filtro=pendentes` sem data. Seções: Atrasados (em vermelho, com contador), Em andamento, Hoje, Próximos dias. Fazer junto com a Agenda, para o histórico não sumir.
- [x] **Submenus** (`Layout.tsx`, `App.tsx`):
  - Agendamento: Agenda (`/agendamentos`) e Novo (`/agendamentos/novo`).
  - Cliente, Profissional e Serviço: Lista e Novo (`/…/novo` abre o formulário que já existe).
- [x] **Agenda** (`AgendaPage.tsx`, nova): escolher a data e listar todos os agendamentos do dia com a situação e o motivo do cancelamento (`filtro=todos&data=`).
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
- [x] Registrar as limitações: um serviço por agendamento, sem remarcação, horário livre exige escolher o profissional, não registra atendimento já iniciado, expediente fixo, intervalo de 1 minuto (um corte das 8h às 8h30 libera 8h35). — *O Bloco 5 resolveu parte delas.*
- [x] Atualizar a seção "Divisão da equipe" para o que de fato aconteceu. — *Preenchida pelo histórico do Git; o grupo precisa conferir.*
- [x] Corrigir `backend/routes.http` e substituir o `backend/README.md` padrão do NestJS.
- [ ] Clone limpo, seguindo só o README. — *Instalação, `prisma generate`, testes e builds funcionaram; faltam `migrate` e seed, que exigem o MySQL.*

## Bloco 5 · Se sobrar tempo, nesta ordem

- [x] Tirar o intervalo de 1 minuto (`agendamentos.service.ts`, `janelasLivres` no dashboard e o teste e2e).
- [x] Confirmar antes de "Alterar empresa" com formulário preenchido.
- [x] Remarcar: `PATCH /agendamentos/:id` com profissional e início, mantendo preço e duração.
- [x] Vários serviços por agendamento.
- [x] Horário livre com qualquer profissional e atendimento iniciado há até 5 minutos.

Cada item feito aqui saiu da lista de limitações do README.

## Apresentação

O documento exige que **todos** apresentem. Quem não codificar ainda pode:

- seguir o roteiro abaixo e anotar o que quebrar;
- redigir respostas do README;
- estudar a parte que vai explicar.

**Roteiro:** escolher a empresa → ver os atrasados → marcar para cliente novo, com dois serviços → remarcar → concluir um, marcar falta em outro e cancelar um terceiro → conferir na Agenda → F5 → desligar e religar a API → trocar de empresa.
