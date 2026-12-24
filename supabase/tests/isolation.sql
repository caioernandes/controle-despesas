-- Spec 001 / T10 e spec 002 / T08. Tudo acontece em uma transação desfeita no final: nada fica no banco.
-- Rodar: npx supabase db query --remote=<ref> --file supabase/tests/isolation.sql
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'c@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'd@example.test');
-- A e C são da mesma casa; B é de outra; D tem conta, mas não é de casa nenhuma.
insert into public.homes (id) values ('00000000-0000-4000-9000-000000000001'), ('00000000-0000-4000-9000-000000000002');
insert into public.home_members (user_id, home_id, name) values
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-9000-000000000001', 'A'),
  ('00000000-0000-4000-8000-00000000000c', '00000000-0000-4000-9000-000000000001', 'C'),
  ('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-9000-000000000002', 'B');

create function public.test_fails(p_sql text) returns boolean language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return true;
end $$;
grant execute on function public.test_fails(text) to authenticated, anon;

-- Usuário A
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
declare v_bill uuid; v_loan uuid; v_card uuid;
begin
  insert into public.expenses (name, kind, due_day, default_amount_cents, first_month)
    values ('Internet', 'household', 31, 10000, '2027-01-01') returning id into v_bill;
  insert into public.expenses (name, kind, due_day, first_month)
    values ('Cartao', 'card', 20, '2027-01-01') returning id into v_card;
  insert into public.expenses (name, kind, due_day, default_amount_cents, first_month, last_month, installments_total, first_installment)
    values ('Carro', 'loan', 10, 50000, '2027-01-01', '2027-03-01', 48, 46) returning id into v_loan;

  perform public.open_months('2027-01-01', '2027-12-01');
  perform public.open_months('2027-01-01', '2027-12-01');
  assert (select count(*) from public.entries where expense_id = v_bill) = 12, 'internet deve ter 12 meses, sem duplicar';
  assert (select count(*) from public.entries where expense_id = v_loan) = 3, 'financiamento acaba na ultima parcela';
  assert (select amount_cents from public.entries where expense_id = v_card and month = '2027-01-01') is null, 'cartao nasce sem valor';
  assert (select due_date from public.entries where expense_id = v_bill and month = '2027-02-01') = '2027-02-28', 'dia 31 em fevereiro';

  update public.entries set paid_cents = 10000, paid_on = '2027-04-10' where expense_id = v_bill and month = '2027-04-01';
  update public.entries set amount_cents = 7777, amount_edited = true where expense_id = v_bill and month = '2027-05-01';
  perform public.change_default_amount(v_bill, 12000, '2027-03-01');
  assert (select array_agg(amount_cents order by month) from public.entries where expense_id = v_bill and month <= '2027-06-01')
    = array[10000, 10000, 12000, 10000, 7777, 12000]::bigint[], 'novo valor respeita passado, pago e ajustado';

  assert public.test_fails(format('delete from public.expenses where id = %L', v_bill)), 'nao exclui despesa com pagamento';
  assert public.test_fails(format('update public.expenses set last_month = %L where id = %L', '2027-03-01', v_bill)), 'nao encerra antes de um pagamento';
  update public.expenses set last_month = '2027-04-01', due_day = 15 where id = v_bill;
  assert (select count(*) from public.entries where expense_id = v_bill) = 4, 'encerrar tira os meses seguintes';
  assert (select due_date from public.entries where expense_id = v_bill and month = '2027-03-01') = '2027-03-15', 'vencimento muda no nao pago';
  assert (select due_date from public.entries where expense_id = v_bill and month = '2027-04-01') = '2027-04-30', 'vencimento do pago fica';
  delete from public.expenses where id = v_card;
  assert not exists (select 1 from public.entries where expense_id = v_card), 'exclui despesa sem pagamento';

  delete from public.entries where expense_id = v_bill and month = '2027-04-01';
  assert exists (select 1 from public.entries where expense_id = v_bill and month = '2027-04-01'), 'lancamento pago nao se apaga';
  assert public.test_fails(format('update public.entries set paid_cents = 5 where expense_id = %L and month = %L', v_bill, '2027-01-01')), 'pagamento exige data';
  assert public.test_fails($q$select public.open_months('2027-01-01', '2037-01-01')$q$), 'intervalo limitado';
end $$;

-- Renda, parte do salário e quem registrou (A)
do $$
declare v_pay uuid; v_extra uuid; v_id uuid; v_count int; v_version int;
begin
  assert public.pay_date_in('2027-03-01', 20) = '2027-03-19', 'sabado volta para sexta';
  assert public.pay_date_in('2027-06-01', 20) = '2027-06-18', 'domingo volta para sexta';
  assert public.pay_date_in('2027-02-01', null) = '2027-02-26', 'ultimo dia util';

  insert into public.incomes (name, pay_day, default_amount_cents, first_month, owner_id)
    values ('Salario', null, 100000, '2026-12-01', '00000000-0000-4000-8000-00000000000a') returning id into v_pay;
  insert into public.incomes (name, pay_day, first_month, last_month)
    values ('Extra', 20, '2027-02-01', '2027-02-01') returning id into v_extra;
  perform public.open_months('2026-12-01', '2027-06-01');
  perform public.open_months('2026-12-01', '2027-06-01');
  assert (select count(*) from public.income_entries where income_id = v_pay) = 7, 'renda abre sem duplicar';
  assert (select count(*) from public.income_entries where income_id = v_extra and amount_cents is null) = 1, 'renda unica nasce sem valor';
  assert public.test_fails(format('update public.income_entries set received_on = %L where income_id = %L', '2027-02-19', v_extra)), 'recebido exige valor';

  update public.income_entries set received_on = '2026-12-31' where income_id = v_pay and month = '2026-12-01';
  assert (select settled_by = auth.uid() and version = 2 from public.income_entries where income_id = v_pay and month = '2026-12-01'), 'guarda quem recebeu';
  update public.income_entries set amount_cents = 5, amount_edited = true where income_id = v_pay and month = '2027-02-01';
  perform public.change_default_income(v_pay, 120000, '2026-12-01');
  assert (select array_agg(amount_cents order by month) from public.income_entries where income_id = v_pay and month <= '2027-02-01')
    = array[100000, 120000, 5]::bigint[], 'aumento respeita recebido e ajustado';
  update public.incomes set pay_day = 5 where id = v_pay;
  assert (select expected_on = '2026-12-31' and pay_day is null from public.income_entries where income_id = v_pay and month = '2026-12-01'), 'recebido nao muda de data nem de parte';
  assert (select expected_on = '2027-01-05' and pay_day = 5 from public.income_entries where income_id = v_pay and month = '2027-01-01'), 'nova data no que falta';
  assert public.test_fails(format('delete from public.incomes where id = %L', v_pay)), 'nao exclui renda recebida';
  assert public.test_fails(format('update public.incomes set first_month = %L where id = %L', '2027-01-01', v_pay)), 'nao tira mes recebido';
  delete from public.incomes where id = v_extra;
  assert not exists (select 1 from public.income_entries where income_id = v_extra), 'exclui renda nunca recebida';

  -- Só o banco escreve versão, casa e quem registrou.
  assert public.test_fails('update public.entries set version = 1'), 'versao nao vem do app';
  assert public.test_fails('update public.entries set settled_by = null'), 'quem pagou nao vem do app';
  assert public.test_fails('update public.income_entries set settled_by = null'), 'quem recebeu nao vem do app';
  assert public.test_fails($q$update public.expenses set home_id = '00000000-0000-4000-9000-000000000002'$q$), 'casa nao vem do app';
  assert public.test_fails($q$update public.home_members set home_id = '00000000-0000-4000-9000-000000000002'$q$), 'ninguem troca de casa';
  assert public.test_fails($q$insert into public.home_members (user_id, home_id, name)
    values ('00000000-0000-4000-8000-00000000000d', '00000000-0000-4000-9000-000000000001', 'X')$q$), 'ninguem entra em casa pelo app';
  assert public.test_fails('insert into public.homes default values'), 'ninguem cria casa';
  assert public.test_fails($q$insert into public.expenses (name, kind, due_day, first_month, owner_id)
    values ('X', 'other', 1, '2027-01-01', '00000000-0000-4000-8000-00000000000b')$q$), 'dono precisa ser da casa';
  assert public.test_fails($q$update public.expenses set pay_part = 'x'$q$), 'parte invalida';

  -- Gravação com versão antiga não altera nada.
  select id, version into v_id, v_version from public.entries where paid_cents = 0 order by month, id limit 1;
  update public.entries set note = 'primeira' where id = v_id and version = v_version; get diagnostics v_count = row_count;
  assert v_count = 1, 'versao atual grava';
  update public.entries set note = 'atrasada' where id = v_id and version = v_version; get diagnostics v_count = row_count;
  assert v_count = 0, 'versao antiga e recusada';
end $$;

-- C, da mesma casa, vê e altera tudo; o registro fica no nome de C.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$
declare v_id uuid;
begin
  assert (select count(*) from public.expenses) = 2, 'C le as despesas da casa';
  assert (select count(*) from public.incomes) = 1, 'C le a renda da casa';
  assert (select count(*) from public.home_members) = 2, 'C ve so as pessoas da casa';
  select id into v_id from public.entries where paid_cents = 0 and amount_cents > 0 order by month, id limit 1;
  update public.entries set paid_cents = amount_cents, paid_on = '2027-01-10' where id = v_id;
  assert (select settled_by = auth.uid() and settled_at is not null from public.entries where id = v_id), 'pagamento no nome de C';
  update public.entries set paid_cents = 0, paid_on = null where id = v_id;
  assert (select settled_by is null and settled_at is null from public.entries where id = v_id), 'desfazer limpa quem pagou';
  update public.entries set paid_cents = amount_cents, paid_on = '2027-01-10' where id = v_id;
  update public.entries set note = 'ok' where id = v_id;
  assert (select settled_by = auth.uid() from public.entries where id = v_id), 'observacao nao muda quem pagou';
  update public.expenses set owner_id = auth.uid(), pay_part = 'second' where kind = 'loan';
end $$;

-- D, sem casa, não lê nem grava nada.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
do $$
begin
  assert (select count(*) from public.expenses) + (select count(*) from public.entries) + (select count(*) from public.incomes)
    + (select count(*) from public.income_entries) + (select count(*) from public.homes) + (select count(*) from public.home_members) = 0, 'D nao le nada';
  assert public.test_fails($q$insert into public.expenses (name, kind, due_day, first_month) values ('X', 'other', 1, '2027-01-01')$q$), 'D nao grava despesa';
  assert public.test_fails($q$insert into public.incomes (name, first_month) values ('X', '2027-01-01')$q$), 'D nao grava renda';
end $$;

-- Usuário B, de outra casa, não enxerga nem altera nada de A
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
declare v_count int;
begin
  assert (select count(*) from public.expenses) = 0, 'B nao le despesas de A';
  assert (select count(*) from public.entries) = 0, 'B nao le lancamentos de A';
  assert (select count(*) from public.incomes) + (select count(*) from public.income_entries) = 0, 'B nao le rendas de A';
  assert (select count(*) from public.home_members) = 1, 'B so ve a propria casa';
  update public.entries set note = 'x'; get diagnostics v_count = row_count;
  assert v_count = 0, 'B nao altera A';
  update public.incomes set name = 'x'; get diagnostics v_count = row_count;
  assert v_count = 0, 'B nao altera rendas de A';
  delete from public.expenses; get diagnostics v_count = row_count;
  assert v_count = 0, 'B nao exclui A';
  assert public.test_fails($q$insert into public.expenses (home_id, name, kind, due_day, first_month)
    values ('00000000-0000-4000-9000-000000000001', 'X', 'other', 1, '2027-01-01')$q$), 'B nao grava na casa de A';
end $$;

-- Sem login
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  assert public.test_fails('select * from public.expenses'), 'anon nao le despesas';
  assert public.test_fails('select * from public.entries'), 'anon nao le lancamentos';
  assert public.test_fails('select * from public.incomes'), 'anon nao le rendas';
  assert public.test_fails('select * from public.income_entries'), 'anon nao le recebimentos';
  assert public.test_fails('select * from public.home_members'), 'anon nao le pessoas';
  assert public.test_fails('select private.home_id()'), 'anon nao chama a funcao da casa';
  assert public.test_fails($q$insert into public.expenses (name, kind, due_day, first_month) values ('X', 'other', 1, '2027-01-01')$q$), 'anon nao grava';
  assert public.test_fails($q$select public.open_months('2027-01-01', '2027-01-01')$q$), 'anon nao chama funcoes';
end $$;

reset role;
-- Apagar uma conta não apaga os dados da casa: a despesa volta a ser da família.
delete from auth.users where id = '00000000-0000-4000-8000-00000000000c';
do $$
declare v_home constant uuid := '00000000-0000-4000-9000-000000000001';
begin
  assert (select count(*) from public.expenses where home_id = v_home) = 2, 'as despesas da casa ficam';
  assert (select owner_id is null and pay_part = 'second' from public.expenses where home_id = v_home and kind = 'loan'), 'a despesa volta a ser da familia';
  assert (select count(*) from public.entries where home_id = v_home and paid_cents > 0) >= 1, 'os pagamentos ficam';
  assert not exists (select 1 from public.entries where settled_by = '00000000-0000-4000-8000-00000000000c'), 'sem referencia a conta apagada';
end $$;
rollback;
select 'isolamento ok' as resultado,
  (select count(*) from auth.users where email like '%@example.test') as usuarios_de_teste_restantes;
