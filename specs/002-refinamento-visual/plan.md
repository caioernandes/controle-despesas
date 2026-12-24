# Plano — Spec 002

**Status:** Rascunho, aguardando aprovação do dono

## 1. O que muda e o que fica
- **Fica:** regras de situação das despesas, leitura de valores, hospedagem e publicação.
- **Muda:** banco (casa e renda), `src/data`, `src/ui`, `src/features`, `src/App.tsx`, `src/index.css`, CSV e ícones.
- **Entra:** `src/features/home/`, `src/features/income/` e cálculos novos em `src/domain/`.
- **Dependência nova:** só a fonte `@fontsource-variable/hanken-grotesk` (licença OFL-1.1, arquivo latino de 35 KB), incluída no pacote do site e guardada para uso sem internet.

## 2. Banco

### Tabelas novas
| Tabela | Conteúdo |
|---|---|
| `homes` | a casa |
| `home_members` | `user_id` (chave: cada conta em uma só casa), `home_id`, nome mostrado no app |
| `incomes` | nome, de quem é, quando cai (dia fixo ou último dia útil), valor padrão opcional, primeiro e último mês |
| `income_entries` | renda no mês em que cai: data prevista, valor (nulo = sem valor), ajustado à mão, recebido em, observação; única por renda e mês |

### Tabelas atuais
- `expenses` e `entries`: `home_id` no lugar de `user_id`, preenchido sozinho com a casa de quem grava.
- `expenses` e `entries`: parte que paga (`pay_part`): primeira do mês, segunda do mês ou primeira do mês seguinte. Vazio na despesa = pelo dia do vencimento (1 a 19, 20 a 27, 28 em diante); vazio no lançamento = o que a despesa disser.
- `month` continua sendo o mês do vencimento, ou o mês em que a renda cai. O mês em que cada linha **conta** é calculado no domínio, sem mexer nos lançamentos que já existem.
- `entries` e `income_entries`: quem registrou (`settled_by`) e um número de versão, que aumenta a cada gravação.
- `expenses`: de quem é (`owner_id`, um membro da casa); vazio significa Família, e é assim que ficam as despesas atuais. É só uma etiqueta: a RLS não a usa.
- Apagar uma conta não apaga os dados da casa.

### Regras
- RLS em todas as tabelas: só linhas da casa de quem está conectado. A casa é obtida por uma função em um esquema que não fica exposto na API.
- `home_members` é só leitura pelo app: ninguém entra na casa pela tela nem por chamada direta.
- `settled_by` é preenchido pelo banco, não pelo navegador.
- Gravação informa a versão que a pessoa estava vendo; se já mudou, nada é gravado e o app mostra o valor atual (US2 CA5).
- `open_months` passa a abrir também as rendas; `change_default_income` segue as regras da versão de despesas.
- `grant` só para `authenticated`; nada para `anon`.

### Dados que já existem
O banco é um só e já pode ter dados reais. Por isso:
1. a migração cria uma casa para a conta atual e passa tudo para ela, na mesma transação;
2. é ensaiada antes no próprio banco, em uma transação desfeita no final, conferindo contagens e somas de antes e depois;
3. antes da aplicação é guardada uma cópia dos dados, fora do Git;
4. **só é aplicada com a autorização do dono**;
5. o site que está no ar precisa continuar funcionando entre a migração e a publicação, e isso entra no ensaio.

## 3. Segunda conta
O cadastro fica fechado. O dono cria a conta da esposa no painel do Supabase (**Authentication → Users → Add user**), com uma senha provisória que ela troca em Ajustes. Depois, com a autorização do dono, a conta é ligada à casa. O e-mail dela não vai para o código nem para o Git.

**Limite conhecido:** no plano gratuito, o Supabase só envia e-mails para quem é da equipe do projeto ([documentação](https://supabase.com/docs/guides/auth/auth-smtp)). Por isso, "Esqueci a senha" não chega para ela. Se ela esquecer, uma nova senha provisória é definida pelo dono. A tela "Esqueci a senha" explica isso. Para o e-mail funcionar para as duas pessoas seria preciso contratar ou configurar um serviço de envio, o que fica fora desta spec.

## 4. Cálculos novos (`src/domain`, com teste antes)
| Função | Para quê |
|---|---|
| `incomeStatusOf` | sem valor, a receber, recebida |
| `monthBalance` | renda, despesas, sobra e o que ainda está sem valor |
| `payDate` | data em que a renda cai: dia fixo adiantado no fim de semana, ou último dia útil |
| `partOf` | mês e parte em que uma conta ou renda conta |
| `currentPart` | parte em uso hoje, para abrir no mês certo |
| `partBalances` | renda por pessoa, contas, sobra e sem valor de cada parte |
| `yearBalance` | o mesmo por mês, semestre e ano, com a marca de incompleto |
| `balanceLabel` | "Deve sobrar", "Sobrou", "Vai faltar", "Faltou" |
| `dueByDay` | vencimentos por dia, separados em pago, a pagar, vencido e sem valor |
| `totalsByKind` | soma por tipo, da maior para a menor |
| `compareMonths` | diferença para o mês anterior, ou quantos valores faltam |
| `groupByUrgency` | vencidas, a vencer e pagas |
| `daysUntil` | "em 2 dias", "hoje", "há 3 dias" |
| `matchesSearch` | busca sem acentos nem maiúsculas |
| `expenseStats` | média, maior valor e pago no ano |
| `periodProgress` (ajuste) | contar as parcelas anteriores à primeira controlada (D7) |

Média e maior valor usam só meses até o atual com valor informado acima de zero.

Teste obrigatório: em qualquer mês, a soma das duas partes é igual à sobra do mês.

Como janeiro conta contas e salário do fim de dezembro, e a comparação usa o mês anterior, o Início pede de novembro do ano anterior a dezembro do ano mostrado (14 meses, dentro do limite de 24 da função no banco). As despesas e rendas podem começar em dezembro de 2026, para janeiro de 2027 já nascer completo.

## 5. Cores dos gráficos
Conferidas com um validador de paletas para daltonismo (diferença mínima recomendada: 8):
- no destaque escuro (`#0c2a33`), renda `#4fb3e8` e pago `#6fdca6`: 8,2 no pior caso;
- em Vencimentos do mês, pago e vencido: 11,5 no tema claro (`#14693c` e `#ec6a58`) e 15,6 no escuro (`#6fdca6` e `#e8604f`);
- em Entra e sai, renda na cor principal e despesas em cinza-azulado, um par que se separa também pela claridade.

Toda cor vem com legenda, valor escrito ou descrição em texto.

## 6. Larguras
| Largura | Menu | Início | Despesas |
|---|---|---|---|
| até 700 px | embaixo | uma coluna | lista ou detalhe |
| 701 a 1180 px | lateral estreito | uma coluna até 980 px, depois duas | lista ou detalhe |
| 1181 a 1399 px | lateral estreito | duas colunas | lista e detalhe |
| 1400 px ou mais | lateral completo | duas colunas | lista e detalhe |

## 7. Como entregar sem quebrar
- Trabalho em uma branch `spec-002`. O site no ar só muda quando a branch entra na `main`, depois de o dono ver o resultado com dados fictícios.
- Ordem no dia da troca: cópia dos dados, migração, publicação, conferência, segunda conta.
- Verificação em 340, 390, 820, 1280, 1440 e 1920 px, nos dois temas, com teste automático de rolagem lateral e de contraste.
- Os testes de ponta a ponta da spec 001 são adaptados às telas novas sem perder nenhuma conferência.

## 8. O que depende do dono
- Aprovar esta spec e o plano.
- Autorizar a migração no banco e a ida ao ar.
- Criar a conta da esposa no painel do Supabase.

## 9. Riscos
- **Conta do fim do mês fora do mês do vencimento:** pode confundir quem procura em março uma conta de 30/03. Por isso ela aparece em "Para resolver" no mês em que vence, e a data de vencimento está sempre escrita.
- **Migração com dados reais:** é o ponto mais delicado; ver os cuidados da seção 2.
- **Sobra otimista:** contas sem valor fazem a sobra parecer maior. Por isso o aviso é obrigatório onde ela aparecer.
- **Muita informação no celular:** o destaque e "Para resolver" vêm primeiro.
- **Ícone novo:** o Android pode demorar a trocar o ícone do app já instalado.
