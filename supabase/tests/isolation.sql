-- Spec 001 / T10. Tudo acontece em uma transação desfeita no final: nada fica no banco.
-- Rodar: npx supabase db query --remote=<ref> --file supabase/tests/isolation.sql
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');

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

-- Usuário B não enxerga nem altera nada de A
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
declare v_count int;
begin
  assert (select count(*) from public.expenses) = 0, 'B nao le despesas de A';
  assert (select count(*) from public.entries) = 0, 'B nao le lancamentos de A';
  update public.entries set note = 'x'; get diagnostics v_count = row_count;
  assert v_count = 0, 'B nao altera A';
  delete from public.expenses; get diagnostics v_count = row_count;
  assert v_count = 0, 'B nao exclui A';
  assert public.test_fails($q$insert into public.expenses (user_id, name, kind, due_day, first_month)
    values ('00000000-0000-4000-8000-00000000000a', 'X', 'other', 1, '2027-01-01')$q$), 'B nao grava em nome de A';
end $$;

-- Sem login
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  assert public.test_fails('select * from public.expenses'), 'anon nao le despesas';
  assert public.test_fails('select * from public.entries'), 'anon nao le lancamentos';
  assert public.test_fails($q$insert into public.expenses (name, kind, due_day, first_month) values ('X', 'other', 1, '2027-01-01')$q$), 'anon nao grava';
  assert public.test_fails($q$select public.open_months('2027-01-01', '2027-01-01')$q$), 'anon nao chama funcoes';
end $$;

reset role;
-- Apagar a conta leva tudo junto, mesmo com pagamentos.
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
do $$ begin
  assert (select count(*) from public.expenses) = 0, 'conta apagada leva as despesas';
end $$;
rollback;
select 'isolamento ok' as resultado,
  (select count(*) from auth.users where email like '%@example.test') as usuarios_de_teste_restantes;
