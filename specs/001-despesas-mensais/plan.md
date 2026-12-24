# Plano — Spec 001

**Status:** Aprovado pelo dono em 23/12/2026, com a opção A para o banco

## 1. Tecnologia
| Parte | Escolha |
|---|---|
| App | Vite, React, TypeScript, Tailwind |
| Instalação no Android | `vite-plugin-pwa` |
| Banco e login | Supabase (Postgres, Auth, RLS) |
| Hospedagem | Cloudflare Workers (site estático), publicando a cada push na `main`: https://controle-despesas.caio-ernandes.workers.dev |
| Testes | Vitest (regras), Playwright (fluxo principal) |
| CI | GitHub Actions: lint, tipos, testes, build |

O navegador fala direto com o Supabase; não há servidor próprio.

## 2. Pastas
- `src/domain/`: regras puras e testadas
- `src/data/`: acesso ao Supabase
- `src/features/`: `auth`, `month`, `expenses`, `year`
- `src/ui/`: componentes visuais
- `supabase/migrations/`: banco

## 3. Modelo de dados

### `expenses` (despesas)
| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | chave |
| `user_id` | uuid | dono, padrão `auth.uid()` |
| `name` | text | obrigatório |
| `kind` | text | `card`, `household`, `school`, `loan`, `tax`, `other` |
| `beneficiary` | text | aluno ou escola, opcional |
| `due_day` | smallint | 1 a 31 |
| `default_amount_cents` | bigint | opcional, >= 0 |
| `first_month` | date | sempre dia 1 |
| `last_month` | date | opcional, dia 1, >= `first_month` |
| `installments_total` | int | só financiamento |
| `first_installment` | int | só financiamento, entre 1 e o total |

No financiamento, `last_month` é calculado a partir das parcelas.

### `entries` (lançamentos)
| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | chave |
| `user_id` | uuid | dono |
| `expense_id` | uuid | despesa do mesmo dono (FK composta com `user_id`) |
| `month` | date | dia 1; único por despesa |
| `due_date` | date | vencimento naquele mês |
| `amount_cents` | bigint | nulo = "Sem valor"; >= 0 |
| `amount_edited` | boolean | valor ajustado à mão (US2 CA4) |
| `paid_cents` | bigint | >= 0, padrão 0; maior que zero exige `amount_cents` |
| `paid_on` | date | obrigatória quando há pagamento |
| `note` | text | opcional |

A situação **não é gravada**: é sempre calculada por `src/domain/status.ts`, para nunca contradizer os valores.

### Funções no banco
- `open_months(from, to)`: cria os lançamentos que faltam no intervalo; repetir a chamada não duplica (`unique` + `on conflict do nothing`). O app a chama ao abrir um mês ou o ano.
- `change_default_amount(expense, amount, from_month)`: muda o valor padrão e atualiza, na mesma transação, só lançamentos sem pagamento e não ajustados à mão.

### Segurança
- RLS nas duas tabelas: `user_id = auth.uid()` para ler e gravar.
- `grant` apenas para `authenticated`; nada para `anon`.
- Funções como `security invoker`, respeitando a RLS.
- Cadastro público desligado depois de criada a conta do dono.

## 4. Telas
1. **Mês** (inicial): resumo, lista e botão Pagar
2. **Ano**: tabela de 12 meses com totais
3. **Despesas**: cadastro
4. **Ajustes**: exportar, tema e sair

No celular, navegação embaixo; no computador, na lateral.

## 5. Banco (Q1): escolhida a opção A
O plano gratuito do Supabase permite **2 projetos ativos** por pessoa; projetos pausados não contam. Hoje os dois lugares estão ocupados por `pipoca-prod` e `pipoca-dev`.

- **A (recomendada):** pausar `pipoca-dev`, que só tem dados de teste, e criar `controle-despesas`. O site da pipoca continua no ar. Para voltar a desenvolver a pipoca no `dev`, será preciso liberar um lugar de novo.
- **B:** assinar o plano pago do Supabase e manter todos ativos.

Com um só projeto de banco, os testes de desenvolvimento usam uma conta de teste separada, isolada pela RLS e removida na publicação.

**Pausa por inatividade:** no plano gratuito, o Supabase pausa projetos após 1 semana sem uso. Abrir o app toda semana evita isso; se pausar, é preciso reativar no painel do Supabase.

## 6. O que depende do dono
- Aprovar a spec e este plano, e escolher A ou B.
- Autorizar a criação do repositório privado no GitHub, do projeto no Supabase e do site no Cloudflare.
- Definir a própria senha.
