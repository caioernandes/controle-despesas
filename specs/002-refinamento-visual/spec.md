# Spec 002 — Refinamento, renda e uso a dois

**Status:** Rascunho, aguardando aprovação do dono
**O que o app passa a ser:** o controle de gastos **da família**. As duas pessoas, o dono e a esposa, têm a mesma visão do todo, cada uma com a própria conta.
**Pedidos do dono (23/12/2026):**
1. Site com cara de controle de despesas robusto, completo, moderno e sofisticado, com boa responsividade, UI e UX.
2. A esposa também vai usar.
3. Registrar a renda e ver quanto sobra no mês, sem precisar de calculadora.
4. Cada um vê as despesas do outro: é o controle de gastos da família.
5. (24/12/2026) O salário do dono cai em duas partes, no dia 20 e no último dia útil do mês, e cada parte paga contas diferentes. Ver quanto sobra de cada uma.

**Protótipo:** [`mockups/002-refinamento/prototipo.html`](../../mockups/002-refinamento/prototipo.html), navegável, com dados e nomes fictícios. Em caso de diferença, vale o que está escrito aqui.

## 1. Problema
O app da spec 001 mostra só o dinheiro que sai, atende uma pessoa e foi feito com o essencial. Revisão das telas em celular, tablet e computador:

| Onde | O que atrapalha |
|---|---|
| Geral | Não mostra a renda: para saber quanto sobra é preciso fazer a conta por fora. |
| Geral | Cada conta só enxerga os próprios dados; duas pessoas não conseguem cuidar das mesmas despesas. |
| Geral | Aparência genérica, sem marca. No computador, o Mês usa uma coluna estreita e deixa o resto da tela vazio. |
| Mês | As vencidas ficam no meio da lista e só mudam a cor do texto. Todos os botões "Pagar" têm o mesmo peso. Não há busca e os filtros são cortados na borda. |
| Mês | O aviso com "Desfazer" cobre linhas da lista. |
| Ano | Em tela de 1440 px só aparecem os meses até setembro. "A pagar" e "Sem valor" se repetem em quase toda célula. Despesa sem valor soma "R$ 0,00", como se fosse de graça. |
| Despesas | Lista simples: sem ícones, sem histórico e sem o andamento de escola e financiamento. |
| Cadastro | Uma coluna longa de campos, com a mesma cara para qualquer tipo de despesa. |

## 2. Objetivos
- Abrir o app e saber, **sem rolar a tela e sem calculadora**, quanto entra, quanto sai e quanto deve sobrar no mês.
- A família tem **uma visão só**: cada pessoa, no próprio celular, vê tudo o que a outra vê, e nada é pago duas vezes.
- Usar bem cada tamanho de tela, do celular pequeno ao monitor.
- Manter o que já funciona: pagar com um toque, desfazer, totais calculados e situação sempre escrita.

## 3. Conceitos novos
- **Casa**: o conjunto de dados que as duas contas compartilham.
- **De quem é**: cada despesa é da família, de uma pessoa ou da outra. Serve para identificar e filtrar; **não esconde nada** de ninguém.
- **Renda**: dinheiro que entra, pelo **valor líquido** (o que cai na conta). Tem nome, de quem é, dia previsto e, se for fixa, valor padrão.
- **Situação da renda**: Sem valor, A receber ou Recebida.
- **Partes do mês**: cada mês é pago por duas partes, nesta ordem:

| Parte | Quando o dinheiro cai | Contas que paga |
|---|---|---|
| Salário do fim do mês | último dia útil do mês **anterior** | vencimento de 28 do mês anterior a 19 |
| Salário do dia 20 | dia 20 | vencimento de 20 a 27 |

  Exemplo: abril é pago pelo salário de 31/03 (contas de 28/03 a 19/04) e pelo do dia 20/04 (contas de 20 a 27/04). Uma conta que vence em 30/03 conta em **abril**, porque é o salário de 31/03 que a paga.
- **Mês**, no app inteiro, é portanto o conjunto das contas que vencem de 28 do mês anterior a 27.
- **Sobra de cada parte** = renda da parte − contas da parte.
- **Sobra do mês** = renda do mês − despesas do mês, contando o que já aconteceu e o que ainda está previsto. É **sempre igual** à soma das duas partes.

| Mês | Texto |
|---|---|
| Atual ou futuro, sobra zero ou positiva | "Deve sobrar" |
| Passado, sobra zero ou positiva | "Sobrou" |
| Atual ou futuro, sobra negativa | "Vai faltar" |
| Passado, sobra negativa | "Faltou" |

Renda ou despesa **sem valor não entra na conta**, e o app sempre avisa quais são. A sobra nunca aparece como definitiva enquanto faltar algum valor.

## 4. Identidade
- **Cores:** azul-petróleo escuro no menu e no destaque do mês; fundo claro acinzentado; verde, laranja e vermelho **só** para situação e para sobra negativa; azul para a renda no destaque. Tema claro e tema escuro, cada um com as próprias cores.
- **Letra:** Hanken Grotesk (licença livre), servida pelo próprio site e disponível sem internet. Números alinhados em colunas.
- **Marca:** o nome "Controle de Despesas" com um símbolo de barras, no menu e no ícone do app instalado.
- **Ícones:** um por tipo de despesa, sempre com o nome ao lado.

## 5. Histórias e critérios de aceite

### US1 — Renda (P1)
- CA1: cadastro uma renda com nome, de quem é, quando cai, primeiro mês e, se quiser, valor padrão e último mês. "Quando cai" pode ser um **dia fixo** ou o **último dia útil do mês**.
- CA2: renda fixa (ex.: salário) já nasce preenchida em cada mês; renda variável nasce "Sem valor".
- CA3: renda de uma vez só (ex.: 13º, férias, venda) é cadastrada para um único mês.
- CA4: **Recebi**, com um toque, registra o valor inteiro com a data de hoje; dá para **Desfazer**.
- CA5: posso mudar o valor de um mês (ex.: hora extra, desconto) sem alterar os outros, corrigir a data e escrever uma observação.
- CA6: mudar o valor padrão (ex.: aumento) pergunta a partir de qual mês vale e não altera meses já recebidos nem ajustados à mão.
- CA7: encerrar uma renda a tira dos meses seguintes e mantém o histórico; só dá para excluir uma renda nunca recebida.
- CA8: a tela Renda mostra, por mês, Renda, Recebido, Despesas e a Sobra, e a lista em A receber e Recebidas.
- CA9: renda não recebida depois do dia previsto mostra há quantos dias era esperada.

### US11 — Duas partes do salário (P1)
- CA1: o salário é cadastrado como duas rendas, uma do dia 20 e outra do último dia útil, cada uma com o seu valor.
- CA2: quando o dia fixo cai em sábado ou domingo, o app mostra a data adiantada para a sexta-feira. A data real pode ser corrigida no mês.
- CA3: a divisão das contas usa sempre os dias 28 a 19 e 20 a 27, pelo dia de vencimento cadastrado. O adiantamento do salário e os meses curtos **não mudam** a parte de nenhuma conta.
- CA4: cada conta entra sozinha na parte do seu vencimento. Dá para trocar a parte de uma conta, em todos os meses ou só em um, sem mudar o vencimento.
- CA5: o Início mostra as duas partes lado a lado (uma sobre a outra no celular): quando cai, o que entra, separado por pessoa, as contas e **quanto sobra ou falta**. A parte que está em uso fica em destaque.
- CA6: se faltar dinheiro em uma parte e a sobra da outra cobrir, o app diz isso.
- CA7: a renda da outra pessoa e as rendas extras entram na parte do dia em que caem: de 1 a 19, na primeira; de 20 a 27, na segunda; de 28 em diante ou no último dia útil, na primeira parte do mês seguinte.
- CA8: conta sem valor aparece como aviso na sua parte.
- CA9: conta que vence **antes** de o salário da sua parte cair (ex.: vence em 30/03 e o salário cai em 31/03) recebe um aviso com as duas datas.
- CA10: a partir do último dia útil, o app já abre no mês seguinte, que é o que esse salário paga.

### US2 — Duas pessoas, os mesmos dados (P1)
- CA1: cada pessoa entra com o próprio e-mail e senha; o cadastro público continua fechado.
- CA2: as duas veem e alteram tudo: as despesas da família, as próprias e as da outra, além de rendas, pagamentos e cadastros. Não existe despesa particular ou oculta.
- CA3: cada pagamento e cada recebimento mostra **quem registrou** e quando.
- CA4: ao voltar para o app, os dados são atualizados; não é preciso recarregar.
- CA5: se as duas mexerem no mesmo lançamento, a segunda gravação é recusada com aviso e mostra o valor atual, em vez de apagar o que a outra fez.
- CA6: cada pessoa troca a própria senha em Ajustes.
- CA7: quem não é da casa não lê nem grava nada, mesmo com uma conta no sistema.
- CA8: tudo que já foi cadastrado antes desta spec continua lá, marcado como "Família", e pode ser mudado.
- CA9: cada despesa mostra **de quem é**: Família (o padrão), uma pessoa ou a outra.
- CA10: todos os totais, gráficos e a sobra são **sempre da família inteira**. Só o filtro "De quem" separa por pessoa, e apenas a lista.

### US3 — Início, a nova tela de abertura (P1)
- CA1: o app abre no **Início**, no mês do salário em uso (US11 CA10), com setas para mudar de mês.
- CA2: o destaque mostra a **sobra do mês** em número grande e duas barras na mesma escala: **Entra** (recebido e a receber) e **Sai** (pago e falta pagar), todas com valores escritos.
- CA3: se houver valores não informados, o aviso aparece logo abaixo da sobra. Também mostra quantas estão vencidas e quantas sem valor; tocar leva a elas.
- CA4: sem renda no mês, o destaque mostra **Falta pagar** e convida a cadastrar a renda, em vez de uma sobra negativa falsa.
- CA5: o gráfico **Vencimentos do mês** mostra dia a dia quanto vence, separado em pago, a pagar e vencido, com a marca de hoje. Despesa sem valor aparece tracejada. Passar o mouse, tocar ou usar o teclado mostra as despesas do dia.
- CA6: **Para resolver** lista o que não foi pago, por vencimento, com quanto falta e em quantos dias vence ou há quantos dias venceu. Dá para pagar dali mesmo. No mês atual, inclui tudo que está vencido de meses anteriores e o que vence até o fim do mês, mesmo que conte no mês seguinte; nesse caso, a linha diz em que mês conta.
- CA7: **Para onde vai** mostra a soma das despesas do mês por tipo, da maior para a menor.
- CA8: **Entra e sai** compara renda e despesas nos meses do ano até o atual. A frase que compara as despesas com as do mês anterior só aparece quando os dois meses têm todos os valores; antes disso, o app diz quantos faltam.
- CA9: **Compromissos** mostra o andamento de escola e financiamentos: pagas, quantas faltam e a soma pelo valor atual, com o aviso de que não é o saldo de quitação do banco.
- CA10: sem nenhum cadastro, o Início explica os primeiros passos, em vez de gráficos vazios.
- CA11: ao lado da sobra do mês ficam as duas partes do mês, como na US11.

### US4 — Mês mais claro (P1)
- CA1: no alto, Falta pagar, Pago, Total do mês e Sem valor.
- CA2: a lista vem em três grupos, com quantidade e soma: **Vencidas**, **A vencer** e **Pagas**. "Sem cobrança" fica junto das pagas.
- CA3: busca por nome (sem diferenciar acentos nem maiúsculas) e filtros por tipo e por pessoa, que funcionam juntos. Os números do alto continuam sendo da família; as somas dos grupos seguem o filtro. Sem resultado, o app diz isso e oferece limpar.
- CA4: o botão Pagar é cheio nas vencidas e de contorno nas demais.
- CA5: quem está sem valor pode ser preenchido na própria linha, com a mesma leitura e as mesmas mensagens de erro da spec 001.
- CA6: tocar na linha continua abrindo o lançamento, para valor, pagamento parcial, data e observação.
- CA7: a lista pode ser vista **Por situação** ou **Por salário**. Por salário, cada parte mostra o que entra, as contas e a sobra. O app lembra a última escolha no aparelho.

### US5 — Ano que cabe na tela (P1)
- CA1: a tabela termina com três linhas: **Despesas**, **Renda** e **Sobra**, por mês, semestre e ano.
- CA2: a partir de 1280 px de largura, os 12 meses, os semestres e o total aparecem **sem rolar para o lado**, com despesas mensais de até R$ 9.999,99 e renda mensal de até R$ 99.999,99. Em telas menores ou com valores maiores, a tabela rola e o nome fica fixo.
- CA3: só pago, parcial e vencida têm cor, sempre com símbolo e legenda. A pagar fica sem cor e sem valor vira "—".
- CA4: soma sem nenhum valor informado aparece como "—", nunca "0,00".
- CA5: sobra de mês, semestre ou ano com valores faltando leva um asterisco, explicado abaixo da tabela.
- CA6: no celular, o Ano abre em resumo, um mês por linha com renda, despesas e sobra; tocar abre aquele mês. "Ver tabela" mostra a tabela completa.

### US6 — Despesas com histórico (P1)
- CA1: lista agrupada por tipo, com ícone, vencimento, de quem é e valor, ou "Valor varia" quando não há valor padrão. As encerradas ficam no fim, recolhidas.
- CA2: escolher uma despesa mostra média, maior valor, vencimento, pago no ano, gráfico dos meses e, se for escola ou financiamento, o andamento.
- CA3: em telas largas, o detalhe abre ao lado da lista; no celular, ocupa a tela e tem "Voltar à lista".
- CA4: Editar, Encerrar e Excluir seguem as regras da spec 001.

### US7 — Cadastro mais fácil (P1)
- CA1: o botão no alto cria uma despesa; na tela Renda, cria uma renda. Em Ajustes ele não aparece.
- CA2: na despesa, o primeiro passo é escolher o tipo em botões com ícone; os campos seguintes mudam conforme o tipo. "De quem é" já vem como Família.
- CA3: no financiamento, o app mostra na hora o mês da última parcela.
- CA4: o erro aparece junto do campo, e o que foi digitado não se perde.
- CA5: no celular, o formulário ocupa a tela toda e o botão Salvar fica sempre visível, mesmo com o teclado aberto.

### US8 — Bom em qualquer tela (P1)
- CA1: menu com Início, Mês, Renda, Ano e Despesas: embaixo no celular, estreito com ícone e nome no tablet e em notebooks, e completo a partir de 1400 px. Ajustes fica no alto da tela no celular e no pé do menu nas demais.
- CA2: de 340 px a 1920 px, nenhuma tela rola para o lado, exceto a tabela do Ano dentro do próprio quadro.
- CA3: no celular, tudo que se toca tem pelo menos 44 px de altura.
- CA4: o aviso com "Desfazer" não cobre a última linha da lista nem o menu.

### US9 — Acabamento e acessibilidade (P1)
- CA1: textos com contraste mínimo de 4,5:1 nos dois temas.
- CA2: tudo funciona pelo teclado, com foco visível; gráficos têm descrição em texto.
- CA3: ao carregar, a tela mostra o formato do conteúdo em cinza, sem saltos.
- CA4: telas vazias, com erro ou sem internet dizem o que houve e o que fazer.
- CA5: animações curtas, desligadas para quem pede menos movimento no aparelho.
- CA6: Entrar, redefinir senha e Ajustes seguem o mesmo visual.

### US10 — Exportar com a renda (P2)
- CA1: o CSV do ano passa a incluir as rendas, com uma coluna que diz se a linha é Entrada ou Saída, de quem é e quem registrou.

## 6. Decisões propostas
- D1 O **Início** passa a ser a tela de abertura, no lugar do Mês.
- D2 **As duas pessoas veem tudo, inclusive as despesas e a renda uma da outra**, e têm as mesmas permissões.
- D3 A renda conta no mês **das contas que ela paga**. O salário do último dia útil de março é renda de abril; o do dia 20 de abril também. Assim, a sobra do mês e a das partes nunca se contradizem, e as contas de janeiro de 2027 já contam com o salário do fim de dezembro de 2026.
- D4 A sobra de um mês **não passa** para o seguinte, e não é o saldo do banco: é a diferença entre o que entra e o que sai naquele mês.
- D5 Renda não tem recebimento parcial: se vier diferente, corrige-se o valor daquele mês.
- D6 Nenhum gráfico de pizza nem biblioteca de gráficos: barras simples, leves e fáceis de comparar.
- D7 No andamento do financiamento, as parcelas anteriores à primeira controlada contam como pagas: quem começa na 15 de 48 começa com 14 pagas.
- D8 A sobra de uma parte não é somada na outra automaticamente; o app só avisa quando uma cobre a falta da outra.
- D9 O último dia útil considera só fins de semana, não feriados; nesses casos, a data é corrigida no mês.
- D10 A sobra de cada parte soma a renda das duas pessoas, com o valor de cada uma à vista (confirmado pelo dono em 24/12/2026).

## 7. O que muda em relação à spec 001
- "Usuário: 1 pessoa" passa a duas; "receitas e salário" e "várias pessoas" deixam de estar fora do escopo. Os cartões da esposa também entram.
- US3: a tela inicial passa a ser o Início.
- Constituição, princípio 8: cada linha passa a pertencer a uma **casa**, e só quem é da casa acessa.

## 8. Fora do escopo
Metas de gasto por tipo, estimativa automática de contas sem valor, saldo bancário, sobra acumulada, divisão de despesas entre as duas pessoas, mais de uma casa, outros dias de divisão além do 20 e do último dia útil, feriados, notificações, compras dentro da fatura e importação de dados. Cada item pode virar uma spec própria.

## 9. Perguntas abertas
- Nenhuma. Q1 respondida pelo dono em 24/12/2026: contas que vencem de 28 a 31 são pagas com o salário do último dia útil do mesmo mês e, por isso, contam no mês seguinte.
- As decisões da seção 6 valem com a aprovação da spec; basta apontar o que mudar.
