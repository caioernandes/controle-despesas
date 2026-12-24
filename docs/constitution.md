# Constituição — Controle de Despesas

Controle de gastos da família: o que entra, o que sai e quanto sobra, mês a mês.

Princípios que valem para toda spec, plano e código. Mudou um princípio? Mude aqui primeiro.

## Produto
1. **Celular primeiro.** Abrir o app, ver o que falta pagar e marcar como pago deve levar segundos.
2. **Dinheiro nunca é impreciso.** Centavos inteiros no código e no banco; nunca `float`.
3. **Totais são sempre calculados.** Ninguém digita nem mantém fórmula de total.
4. **Nunca falhar em silêncio.** Valor não entendido é recusado com mensagem clara; falta de internet é avisada.
5. **Simples primeiro.** Só se constrói o que a spec pede.

## Técnica
6. **Web instalável (PWA)**, sem loja de aplicativos.
7. **Regras em funções puras e testadas** (`src/domain`), sem React nem Supabase.
8. **Dados privados.** RLS em toda tabela, cada linha pertence a uma **casa** e só quem é da casa acessa; cadastro só com convite de quem já é da casa; nenhuma `service_role` no navegador; segredos fora do Git.
9. **Custo zero para operar** (planos gratuitos).
10. **Projeto independente.** Repositório, banco e site próprios; nada compartilhado com outros sistemas.

## Processo (SDD)
11. Spec → plano → tasks → código. Cada etapa começa com a anterior aprovada pelo dono.
12. Dúvida vira `[?]` na spec, não suposição no código.
13. Uma task = um commit pequeno, com lint, tipos, testes e build verdes.
