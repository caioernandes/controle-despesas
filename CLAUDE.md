# Controle de Despesas — instruções para a IA

App web instalável (PWA) de controle de gastos da família: despesas, renda e sobra. Interface, specs e commits em **pt-BR**; código em inglês.

Projeto **independente**: não ler nem alterar banco, repositório ou site de outros sistemas.

Leia primeiro: `docs/constitution.md` e a spec em andamento em `specs/`.

## Convenções
- Regras em `src/domain/`: funções puras, com teste antes do código.
- Dinheiro em centavos inteiros; formatar só na interface.
- Todo valor digitado passa por `src/domain/parse.ts`.
- Migrações em `supabase/migrations/`, com RLS e `grant` só para `authenticated`.
- Uma task = um commit pequeno. Atualizar `tasks.md` ao concluir.

## Não fazer
- Não implementar nada fora da spec; dúvida vira `[?]`.
- Não commitar `.env`, chaves ou valores financeiros reais, nem em testes.
