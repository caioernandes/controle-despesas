# Spec 003 — Contas e perfil

**Status:** Rascunho, aguardando aprovação do dono
**Pedido do dono (24/12/2026):** cada pessoa edita o próprio perfil; telas de autocadastro, de esqueci a senha e de alterar senha.

## 1. Situação hoje
| Item | Hoje |
|---|---|
| Nome no app | só muda por comando no banco |
| Criar conta | só pelo painel do Supabase, e depois é preciso ligar a conta à casa por comando |
| Esqueci a senha | a tela existe, mas o e-mail só chega para o dono, e em inglês |
| Alterar senha | existe em Ajustes, sem pedir a senha atual |

## 2. Histórias e critérios de aceite
### US1 — Meu perfil (P1)
- CA1: Ajustes tem **Meu perfil**, com o nome (1 a 40 letras) e o e-mail da conta. O e-mail é só para consulta.
- CA2: o nome novo aparece em todo o app, inclusive em quem pagou e quem recebeu.
- CA3: cada pessoa edita só o próprio nome. O banco recusa mudar o de outra pessoa ou trocar de casa.

### US2 — Convite (P1)
- CA1: em Ajustes, **Convidar pessoa** cria um link, com **Copiar link**. O app não envia nada sozinho.
- CA2: o convite serve para uma pessoa só e vale 7 dias. Criar outro ou cancelar invalida o anterior.
- CA3: o banco guarda só um resumo do código (hash), nunca o código.

### US3 — Criar conta (P1)
- CA1: a tela **Criar conta** pede nome, e-mail, senha (10 caracteres ou mais) e a senha repetida. Quem abre pelo link já chega com o convite preenchido; sem o link, dá para digitar o código.
- CA2: **sem convite válido, nenhuma conta é criada**, nem chamando o Supabase por fora do site.
- CA3: ao criar a conta, a pessoa entra direto na casa, já vendo os mesmos dados.
- CA4: convite vencido, usado ou errado, e e-mail já cadastrado, têm mensagem clara do que fazer.

### US4 — Esqueci a senha (P1)
- CA1: a tela pede o e-mail e envia um link para criar a nova senha, que é digitada duas vezes.
- CA2: a resposta é a mesma para e-mail com ou sem conta.
- CA3: link vencido ou já usado explica o que houve e oferece pedir outro.
- CA4: o e-mail chega para as duas pessoas, em português. Depende da seção 4.

### US5 — Alterar senha (P1)
- CA1: Ajustes pede a senha atual, a nova e a repetição.
- CA2: ao trocar, os outros aparelhos saem da conta.

### US6 — Acabamento (P1)
- CA1: as telas seguem o visual da spec 002, passam no teste de largura e contraste e funcionam com gerenciador de senhas. Há um botão para mostrar a senha digitada.

## 3. Decisões propostas
| # | Decisão | Por quê |
|---|---|---|
| D1 | Autocadastro **só com convite** | O endereço do site é público. Com cadastro livre, qualquer pessoa da internet criaria contas no banco |
| D2 | Não pedir confirmação de e-mail na criação da conta | O convite já prova quem é. A confirmação travaria o cadastro enquanto o envio de e-mails não estiver configurado |
| D3 | Trocar o e-mail da conta fica fora | Não foi pedido e depende de confirmação por e-mail |

## 4. O que depende do dono
O Supabase só envia e-mails para quem é da equipe do projeto, no máximo 2 por hora, e no plano gratuito não deixa traduzir o texto ([envio](https://supabase.com/docs/guides/auth/auth-smtp), [modelos](https://supabase.com/docs/guides/auth/auth-email-templates)). Para a US4 valer para as duas pessoas, é preciso ligar uma conta de envio.

**Proposta:** usar o Gmail do dono, com uma *senha de app* do Google, sem custo. O dono digita essa senha no painel do Supabase; ela não passa pelo código, pelo Git nem pela conversa. Sem isso, o resto funciona, e "Esqueci a senha" continua só para o dono.

## 5. Fora do escopo
Entrar com Google, segundo fator, foto de perfil, remover pessoa da casa e excluir a própria conta.
