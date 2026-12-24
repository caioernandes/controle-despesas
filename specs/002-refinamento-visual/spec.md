# Spec 002 — Refinamento visual e de uso

**Status:** Rascunho, aguardando aprovação do dono
**Pedido do dono (23/12/2026):** site com cara de controle de despesas robusto, completo, moderno e sofisticado, com boa responsividade, UI e UX.
**Protótipo:** [`mockups/002-refinamento/prototipo.html`](../../mockups/002-refinamento/prototipo.html), navegável, com dados fictícios. Em caso de diferença, vale o que está escrito aqui.

## 1. Problema
O app da spec 001 funciona, mas foi feito só com o essencial. Revisão das telas em celular, tablet e computador:

| Onde | O que atrapalha |
|---|---|
| Geral | Aparência genérica, sem marca. No computador, o Mês usa uma coluna estreita e deixa o resto da tela vazio. |
| Geral | Não há visão do todo: para onde vai o dinheiro, como o mês se compara com os outros, o que vence nos próximos dias. |
| Mês | As vencidas ficam no meio da lista e só mudam a cor do texto. Todos os botões "Pagar" têm o mesmo peso. Não há busca e os filtros são cortados na borda. |
| Mês | O aviso com "Desfazer" cobre linhas da lista. |
| Ano | Em tela de 1440 px só aparecem os meses até setembro. "A pagar" e "Sem valor" se repetem em quase toda célula. Despesa sem valor soma "R$ 0,00", como se fosse de graça. |
| Despesas | Lista simples: sem ícones, sem histórico e sem o andamento de escola e financiamento. |
| Cadastro | Uma coluna longa de campos, com a mesma cara para qualquer tipo de despesa. |

## 2. Objetivos
- Abrir o app e entender o mês **sem rolar a tela**: quanto falta, o que venceu e o que vem a seguir.
- Usar bem cada tamanho de tela, do celular pequeno ao monitor.
- Manter o que já funciona: pagar com um toque, desfazer, totais calculados e situação sempre escrita.

## 3. Identidade
- **Cores:** azul-petróleo escuro no menu e no destaque do mês; fundo claro acinzentado; verde, laranja e vermelho **só** para situação (pago, parcial, vencida). Tema claro e tema escuro, cada um com as próprias cores.
- **Letra:** Hanken Grotesk (licença livre), servida pelo próprio site e disponível sem internet. Números alinhados em colunas.
- **Marca:** o nome "Controle de Despesas" com um símbolo de barras, no menu e no ícone do app instalado.
- **Ícones:** um por tipo de despesa, sempre com o nome ao lado.

## 4. Histórias e critérios de aceite

### US1 — Início, a nova tela de abertura (P1)
- CA1: o app abre no **Início**, no mês atual, com setas para mudar de mês.
- CA2: o destaque mostra **Falta pagar** em número grande, a barra do que já foi pago, **Pago** e **Total**. Se houver, mostra quantas estão vencidas e quantas sem valor; tocar leva a elas no Mês.
- CA3: o gráfico **Vencimentos do mês** mostra dia a dia quanto vence, separado em pago, a pagar e vencido, com a marca de hoje. Despesa sem valor aparece tracejada. Passar o mouse, tocar ou usar o teclado mostra as despesas do dia.
- CA4: **Para resolver** lista o que não foi pago, por vencimento, com quanto falta e em quantos dias vence ou há quantos dias venceu. Dá para pagar dali mesmo.
- CA5: **Para onde vai** mostra a soma do mês por tipo, da maior para a menor.
- CA6: **Mês a mês** compara os meses do ano até o atual. A frase "R$ X acima/abaixo do mês anterior" só aparece quando os dois meses têm todos os valores informados; antes disso, o app diz quantos faltam.
- CA7: **Compromissos** mostra o andamento de escola e financiamentos: pagas, quantas faltam e a soma pelo valor atual, com o aviso de que não é o saldo de quitação do banco.
- CA8: sem nenhuma despesa cadastrada, o Início explica o primeiro passo e oferece "Nova despesa", em vez de gráficos vazios.

### US2 — Mês mais claro (P1)
- CA1: no alto, Falta pagar, Pago, Total do mês e Sem valor.
- CA2: a lista vem em três grupos, com quantidade e soma: **Vencidas**, **A vencer** e **Pagas**. "Sem cobrança" fica junto das pagas.
- CA3: busca por nome (sem diferenciar acentos nem maiúsculas) e filtro por tipo, que funcionam juntos. Sem resultado, o app diz isso e oferece limpar.
- CA4: o botão Pagar é cheio nas vencidas e de contorno nas demais.
- CA5: quem está sem valor pode ser preenchido na própria linha, com a mesma leitura e as mesmas mensagens de erro da spec 001.
- CA6: tocar na linha continua abrindo o lançamento, para valor, pagamento parcial, data e observação.

### US3 — Ano que cabe na tela (P1)
- CA1: a partir de 1280 px de largura, os 12 meses, os semestres e o total aparecem **sem rolar para o lado**, com valores mensais de até R$ 9.999,99. Em telas menores ou com valores maiores, a tabela rola e o nome da despesa fica fixo.
- CA2: só pago, parcial e vencida têm cor, sempre com símbolo e legenda. A pagar fica sem cor e sem valor vira "—".
- CA3: soma sem nenhum valor informado aparece como "—", nunca "0,00".
- CA4: no celular, o Ano abre em resumo, um mês por linha com barra e total; tocar abre aquele mês. O botão "Ver tabela" mostra a tabela completa.
- CA5: o rodapé avisa quais despesas ainda não têm valor em meses do ano e, por isso, não entram no total.

### US4 — Despesas com histórico (P1)
- CA1: lista agrupada por tipo, com ícone, vencimento e valor, ou "Valor varia" quando não há valor padrão. As encerradas ficam no fim, recolhidas.
- CA2: escolher uma despesa mostra média, maior valor, vencimento, pago no ano, gráfico dos meses e, se for escola ou financiamento, o andamento.
- CA3: em telas largas, o detalhe abre ao lado da lista; no celular, ocupa a tela e tem "Voltar à lista".
- CA4: Editar, Encerrar e Excluir seguem as regras da spec 001.

### US5 — Cadastro mais fácil (P1)
- CA1: "Nova despesa" está no alto de todas as telas, menos em Ajustes.
- CA2: o primeiro passo é escolher o tipo em botões com ícone; os campos seguintes mudam conforme o tipo.
- CA3: no financiamento, o app mostra na hora o mês da última parcela.
- CA4: o erro aparece junto do campo, e o que foi digitado não se perde.
- CA5: no celular, o formulário ocupa a tela toda e o botão Salvar fica sempre visível, mesmo com o teclado aberto.

### US6 — Bom em qualquer tela (P1)
- CA1: menu embaixo no celular, estreito com ícone e nome no tablet e em notebooks, e completo a partir de 1400 px.
- CA2: de 340 px a 1920 px, nenhuma tela rola para o lado, exceto a tabela do Ano dentro do próprio quadro.
- CA3: no celular, tudo que se toca tem pelo menos 44 px de altura.
- CA4: o aviso com "Desfazer" não cobre a última linha da lista nem o menu.

### US7 — Acabamento e acessibilidade (P1)
- CA1: textos com contraste mínimo de 4,5:1 nos dois temas.
- CA2: tudo funciona pelo teclado, com foco visível; gráficos têm descrição em texto.
- CA3: ao carregar, a tela mostra o formato do conteúdo em cinza, sem saltos.
- CA4: telas vazias, com erro ou sem internet dizem o que houve e o que fazer.
- CA5: animações curtas, desligadas para quem pede menos movimento no aparelho.
- CA6: Entrar, redefinir senha e Ajustes seguem o mesmo visual.

## 5. Decisões propostas
- D1 O **Início** passa a ser a tela de abertura, no lugar do Mês (muda a US3 da spec 001). São 5 itens no menu: Início, Mês, Ano, Despesas e Ajustes.
- D2 **Nada muda no banco.** Todos os números novos são calculados com os dados que já existem.
- D3 Nenhum gráfico de pizza nem biblioteca de gráficos: barras simples, leves e fáceis de comparar.
- D4 No andamento do financiamento, as parcelas anteriores à primeira controlada contam como pagas: quem começa na 15 de 48 começa com 14 pagas.
- D5 A frase de comparação considera só o mês anterior; médias e metas ficam para outra spec.

## 6. Fora do escopo
Orçamento ou metas por tipo, salário e saldo, notificações de vencimento, compras dentro da fatura, importação de dados e qualquer mudança nas regras de pagamento da spec 001. Cada item pode virar uma spec própria.

## 7. Perguntas abertas
- Nenhuma. As decisões da seção 5 valem com a aprovação da spec; basta apontar o que mudar.
