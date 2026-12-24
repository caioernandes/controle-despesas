# Tasks — Spec 002

**Status:** Aprovado pelo dono em 24/12/2026

## Domínio (teste antes do código)
- [x] T01 Constituição (controle de gastos da família; princípio 8) e notas na spec 001, conforme a seção 7 da spec
- [x] T02 `incomeStatusOf`, `monthBalance`, `yearBalance`, `balanceLabel`; leitura do formulário de renda
- [x] T02b `payDate`, `partOf`, `currentPart`, `partBalances`, com fins de semana, virada de ano e soma das partes (US11)
- [x] T03 `dueByDay`, `totalsByKind`, `compareMonths`
- [x] T04 `groupByUrgency`, `daysUntil`, `matchesSearch`
- [x] T05 `expenseStats` e ajuste de `periodProgress` (D7)

## Banco (escrito e ensaiado; ainda não aplicado)
- [x] T06 Migração: casa, membros e passagem dos dados atuais
- [x] T07 Migração: rendas, partes do mês, de quem é a despesa, quem registrou, versão e funções
- [x] T08 Testes: duas contas da mesma casa, conta de fora, sem login, gravação simultânea
- [x] T09 Ensaio com transação desfeita, comparando contagens e somas; site atual funcionando com o banco novo (em um Postgres local e no banco real, em 24/12/2026)

## Base visual
- [x] T10 Cores, fonte e temas; componentes de `src/ui` no novo visual (US9)
- [x] T11 Estrutura: menu nas três larguras, cabeçalho, aviso com Desfazer (US8)
- [x] T12 Marca e ícones do app
- [x] T13 Componentes de gráfico, com detalhe por toque e teclado

## Telas
- [x] T14 Dados: rendas, quem registrou, conflito e atualização ao voltar para o app, também no modo de demonstração (US1, US2)
- [x] T15 Renda (US1)
- [x] T16 Início, com as duas partes do salário (US3, US11)
- [x] T17 Mês, por situação e por salário (US4, US11)
- [x] T18 Ano (US5)
- [x] T19 Despesas com detalhe (US6)
- [x] T20 Cadastro e edição (US7)
- [x] T21 Entrar, senha e Ajustes (US2 CA6, US9 CA6)
- [x] T22 Exportar com a renda (US10)
- [x] T23 Carregando, vazio, erro e sem internet em todas as telas (US9)

## Conferência e publicação
- [x] T24 Testes de ponta a ponta adaptados e ampliados: renda, sobra, partes do salário, conflito, busca
- [x] T25 Teste automático de rolagem lateral e contraste, nas larguras do plano e nos dois temas
- [x] T26 Mostrar o resultado ao dono, com dados fictícios
- [x] T27 Com a autorização do dono: cópia dos dados, migração, publicação e conferência (24/12/2026; falta só o dono entrar com a conta dele e definir os nomes mostrados)
- [ ] T28 Segunda conta ligada à casa e validação pelas duas pessoas no celular
