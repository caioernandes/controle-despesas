# Tasks — Spec 001

Uma task = um commit. Regras de domínio: teste antes do código. Nada começa antes da aprovação da spec e do plano.

## Base
- [x] T01 Projeto Vite + React + TypeScript + Tailwind, lint, Vitest e CI
- [ ] T02 Componentes visuais básicos, tema claro e escuro

## Domínio
- [x] T03 `money` e `parse`: centavos e leitura de valores pt-BR
- [x] T04 `month`: meses, semestres e vencimento em mês curto
- [x] T05 `status`: situação e vencida (tabela da seção 3 da spec)
- [x] T06 `schedule`: quais despesas existem em cada mês; número da parcela
- [x] T07 `totals`: mês, despesa, semestre e ano

## Banco
- [x] T08 Migração: tabelas, checks, RLS e grants
- [ ] T09 Migração: funções `open_months` e `change_default_amount`
- [ ] T10 Testes de isolamento: sem login e com outro usuário não se lê nem grava nada

## Telas
- [ ] T11 Entrar, sair e redefinir senha (US1)
- [ ] T12 Despesas: cadastrar, editar, encerrar e excluir (US2, US5, US6)
- [ ] T13 Mês: resumo, lista, filtro e navegação (US3)
- [ ] T14 Lançamento: valor, pagar, parcial e desfazer (US4)
- [ ] T15 Ano: tabela e totais (US7)
- [ ] T16 Exportar CSV (US9)

## Publicação
- [ ] T17 PWA: ícones, manifesto, aviso sem internet e atualização (US8)
- [ ] T18 Teste de ponta a ponta do fluxo principal em tamanho de celular
- [ ] T19 Publicar no Cloudflare Pages, criar a conta do dono e fechar o cadastro
- [ ] T20 Validação do dono: instalar no Android e conferir os critérios de aceite
