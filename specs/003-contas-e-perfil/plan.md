# Plano 003 — Contas e perfil

## Banco (uma migração)
- `home_members`: permissão de alterar só a coluna `name`, só na própria linha.
- `invites`: casa, hash do código, quem criou, validade e uso. Sem acesso direto pelo app.
- Funções `create_invite()` (devolve o código uma única vez), `cancel_invite()` e `invite_status()`, só para quem está em uma casa.
- Cadastro recusado sem convite pelo gancho **Before User Created** do Supabase Auth, disponível no plano gratuito ([documentação](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook)).
- Gatilho em `auth.users`: consome o convite e liga a conta à casa na mesma transação. Se duas pessoas usarem o mesmo convite ao mesmo tempo, só uma entra. O código é apagado dos dados da conta; uma cópia do código já gasto, sem utilidade, fica no registro interno do Supabase Auth.

## Configuração do Supabase
- **Ordem obrigatória:** migração, gancho ligado, teste de recusa e só então `enable_signup: true`. O cadastro nunca fica aberto sem o gancho.
- `enable_confirmations: false` (D2) e senha mínima de 10 caracteres também no servidor.
- Só as chaves acima são enviadas; antes, a diferença é conferida.

## App
- `src/features/auth/`: Entrar, Criar conta, Esqueci a senha e Nova senha em arquivos separados.
- O código do convite vai depois do `#` do link, parte que não é enviada ao servidor do site, e sai do endereço ao abrir.
- Alterar senha usa a conferência da senha atual feita pelo Supabase.
- Constituição, princípio 8: "cadastro público fechado" passa a ser "cadastro só com convite".

## Verificação
- Teste de acesso no banco: sem convite, vencido, usado, de outra casa, nome de outra pessoa.
- Ensaio desfeito no banco real antes de aplicar.
- Testes de uso das telas com o Supabase simulado, e teste de largura e contraste.
- Depois de publicar: tentativa real de cadastro sem convite, que precisa ser recusada.
- Volta atrás: `enable_signup: false` fecha o cadastro na hora, sem afetar quem já tem conta.
