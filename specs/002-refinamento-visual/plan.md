# Plano — Spec 002

**Status:** Rascunho, aguardando aprovação do dono

## 1. O que muda e o que fica
- **Fica:** banco, login, `src/data`, regras de situação, leitura de valores e exportação.
- **Muda:** `src/ui`, `src/features`, `src/App.tsx`, `src/index.css` e os ícones em `public/`.
- **Entra:** `src/features/home/` e cálculos novos em `src/domain/`.
- **Dependência nova:** só a fonte `@fontsource-variable/hanken-grotesk` (licença OFL-1.1, arquivo latino de 35 KB), incluída no pacote do site e guardada para uso sem internet.

## 2. Cálculos novos (`src/domain`, com teste antes)
| Função | Para quê |
|---|---|
| `dueByDay` | vencimentos por dia, separados em pago, a pagar, vencido e sem valor |
| `totalsByKind` | soma por tipo, da maior para a menor |
| `compareMonths` | diferença para o mês anterior, ou quantos valores faltam |
| `groupByUrgency` | vencidas, a vencer e pagas |
| `daysUntil` | "em 2 dias", "hoje", "há 3 dias" |
| `matchesSearch` | busca sem acentos nem maiúsculas |
| `expenseStats` | média, maior valor e pago no ano |
| `periodProgress` (ajuste) | contar as parcelas anteriores à primeira controlada (D4) |

Média e maior valor usam só meses até o atual com valor informado acima de zero.

## 3. Dados
O Início e o detalhe da despesa usam `listEntries`, que já aceita intervalo. O Início pede de dezembro do ano anterior a dezembro do ano mostrado (13 meses, dentro do limite de 24 da função no banco). Em janeiro de 2027 não há mês anterior, e a comparação não aparece.

## 4. Cores dos gráficos
Conferidas com o validador de paletas para daltonismo e contraste, sobre o fundo do destaque (`#0c2a33`):
- pago `#6fdca6`, vencido `#e8604f`, a pagar `#c3d3d8` (cinza neutro de propósito);
- entre pago e vencido, diferença de 15,6 na pior simulação de daltonismo (o mínimo recomendado é 8).

As cores do destaque têm sempre legenda e descrição em texto. Barras de tipo e de mês usam uma cor só.

## 5. Larguras
| Largura | Menu | Início | Despesas |
|---|---|---|---|
| até 700 px | embaixo | uma coluna | lista ou detalhe |
| 701 a 1180 px | lateral estreito | uma coluna até 980 px, depois duas | lista ou detalhe |
| 1181 a 1399 px | lateral estreito | duas colunas | lista e detalhe |
| 1400 px ou mais | lateral completo | duas colunas | lista e detalhe |

## 6. Como entregar sem quebrar
- Trabalho em uma branch `spec-002`. O site no ar só muda quando a branch entra na `main`, depois de o dono ver o resultado.
- Verificação em 340, 390, 820, 1280, 1440 e 1920 px, nos dois temas, com teste automático de rolagem lateral e de contraste.
- Os testes de ponta a ponta da spec 001 são adaptados às telas novas sem perder nenhuma conferência.

## 7. Riscos
- **Muita informação no celular:** o Início fica comprido. Por isso o destaque e "Para resolver" vêm primeiro.
- **Muitas despesas no mesmo dia:** as barras do gráfico se empilham; o detalhe do dia lista todas.
- **Ícone novo:** o Android pode demorar a trocar o ícone do app já instalado.
