# Spec 001 — Despesas mensais

**Status:** Aprovada pelo dono em 23/12/2026
**Usuário:** 1 pessoa. **Plataforma:** web instalável (PWA), usada principalmente no Android.

> **Mudou na spec 002:** duas pessoas usam o app, a renda entrou no controle e a tela inicial passou a ser o Início. Onde as duas specs discordarem, vale a 002.

## 1. Problema
As despesas pessoais são controladas em uma planilha do Google. No celular ela é ruim de usar: é preciso rolar para os lados, a cor de "pago" é pintada à mão, cada semestre exige copiar uma tabela nova e os totais dependem de fórmulas mantidas à mão. No 2º semestre de 2024, por exemplo, a coluna "Total semestre" não somou dezembro.

## 2. Objetivos
- Ver em segundos **o que falta pagar no mês** e quanto.
- Marcar como pago com **um toque**.
- Não recriar tabelas: as despesas do mês aparecem sozinhas.
- Reunir cartões, contas da casa, mensalidades escolares, financiamentos e impostos.

## 3. Conceitos
- **Despesa**: algo que se repete todo mês (ex.: Nubank, Energia, Financiamento do carro). Tem tipo e dia de vencimento.
- **Lançamento**: a despesa em um mês, com valor e quanto já foi pago.
- **Tipos**: Cartão, Conta da casa, Mensalidade escolar, Financiamento, Imposto, Outros.
- **Situação**, calculada pelo app:

| Situação | Regra | Cor (como na planilha) |
|---|---|---|
| Sem valor | o valor do mês ainda não foi informado | cinza |
| A pagar | nada foi pago | neutra |
| Parcial | pago mais que zero e menos que o valor | laranja |
| Pago | pago igual ou maior que o valor | verde |
| Sem cobrança | valor informado é zero | cinza |

"Sem valor", "A pagar" e "Parcial" ganham o aviso **Vencida** quando a data de vencimento já passou. A situação aparece sempre em texto, não só pela cor.

## 4. Histórias e critérios de aceite

### US1 — Entrar com segurança (P1)
- CA1: entro com e-mail e senha e continuo conectado no aparelho.
- CA2: não existe cadastro aberto; só a minha conta entra.
- CA3: posso redefinir a senha por e-mail.

### US2 — Cadastrar despesas (P1)
- CA1: informo nome, tipo, dia de vencimento, primeiro mês e, se quiser, valor padrão e último mês.
- CA2: com valor padrão (ex.: internet, mensalidade), os meses já nascem preenchidos; sem ele (ex.: cartão, energia), nascem como "Sem valor".
- CA3: vencimento em dia que o mês não tem (ex.: 31) cai no último dia do mês.
- CA4: mudar o valor padrão pergunta a partir de qual mês vale e nunca altera lançamentos com pagamento nem valores que ajustei à mão.
- CA5: encerrar uma despesa a tira dos meses seguintes e mantém o histórico.
- CA6: só é possível excluir uma despesa sem nenhum pagamento; as demais são encerradas.

### US3 — Ver o mês (P1), tela inicial
- CA1: o app abre no mês atual e avança ou volta com um toque.
- CA2: no alto vejo **Total do mês**, **Pago** e **Falta pagar**. Se houver despesas sem valor, vejo quantas são, pois o total ainda não as inclui.
- CA3: a lista vem por vencimento, com as não pagas primeiro, e pode ser filtrada por tipo.
- CA4: as despesas ativas aparecem sozinhas em cada mês novo, sem duplicar.

### US4 — Informar valor e pagamento (P1)
- CA1: toco no lançamento e digito o valor do mês em formato brasileiro (`1.234,56`, `1234,56` ou `1234`). Texto não entendido é recusado com explicação.
- CA2: **Pagar** com um toque registra o valor inteiro com a data de hoje; posso **Desfazer**.
- CA3: posso registrar só uma parte; a situação vira **Parcial** e o app mostra quanto falta.
- CA4: posso mudar a data do pagamento e escrever uma observação.
- CA5: valor zero significa "Sem cobrança" naquele mês.

### US5 — Mensalidades escolares (P1)
- CA1: cadastro a mensalidade com nome do aluno ou da escola, valor, vencimento, primeiro e último mês (ex.: janeiro a dezembro de 2027).
- CA2: vejo quantas mensalidades foram pagas e quantas faltam no período.

### US6 — Financiamentos (P1)
- CA1: informo o total de parcelas e o número da parcela no primeiro mês controlado (ex.: começar na 15 de 48).
- CA2: cada mês mostra "Parcela 15 de 48"; depois da última, a despesa se encerra sozinha.
- CA3: vejo quantas parcelas faltam e a soma delas pelo valor atual, com o aviso de que não é o saldo para quitação do banco.

### US7 — Ver o ano (P1)
- CA1: tabela com as despesas nas linhas e os 12 meses nas colunas, com as cores da situação, como na planilha.
- CA2: totais por mês, por despesa, por semestre e do ano, sempre calculados e com todos os meses.
- CA3: no celular, o nome da despesa fica fixo enquanto rolo os meses.
- CA4: tocar em uma célula abre aquele lançamento.

### US8 — Instalar no Android (P1)
- CA1: pelo Chrome, consigo instalar o app; ele ganha ícone próprio e abre sem a barra do navegador.
- CA2: sem internet, o app abre e avisa que precisa de conexão para mostrar e salvar os dados.
- CA3: versões novas chegam sem reinstalar.

### US9 — Exportar (P2)
- CA1: baixo os lançamentos de um ano em CSV que abre no Google Planilhas.

## 5. Decisões
- D1 **Começa do zero em janeiro de 2027.** A planilha fica como arquivo; nada dela é importado ou alterado.
- D2 Cores da planilha: verde = pago, laranja = parcial, sem cor = a pagar.
- D3 "Vencida" é um aviso novo, que a planilha não tinha.
- D4 O cartão é controlado pelo **total da fatura**, como na planilha, e não compra a compra.
- D5 Um lançamento guarda o total pago e a data do último pagamento, não uma lista de pagamentos parciais.
- D6 IPVA e IPTU parcelados usam primeiro e último mês.

## 6. Fora do escopo
Compras dentro da fatura, receitas e salário, várias pessoas, notificações de vencimento, conexão com bancos, histórico anterior a 2027, reformas, enxoval, aniversário e cartões de outra pessoa. Cada item pode virar uma spec própria.

## 7. Perguntas abertas
- Nenhuma. Q1 (banco) respondida em 23/12/2026: opção A do `plan.md`, pausar `pipoca-dev` e criar `controle-despesas`.
