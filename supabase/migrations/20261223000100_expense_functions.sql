-- Spec 001 / T09: geração dos meses e regras de alteração. Tudo como invoker, respeitando a RLS.
create function public.due_date_in(p_month date, p_due_day int) returns date
language sql immutable set search_path = '' as $$
  select least(p_month + (p_due_day - 1), (p_month + interval '1 month - 1 day')::date);
$$;

-- Cria os lançamentos que faltam no intervalo. Repetir não duplica nem altera os existentes.
create function public.open_months(p_from date, p_to date) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_from is null or p_to is null
    or extract(day from p_from) <> 1 or extract(day from p_to) <> 1
    or p_to < p_from or p_to > p_from + interval '23 months' then
    raise exception 'Intervalo de meses inválido.' using errcode = '22023';
  end if;
  insert into public.entries (user_id, expense_id, month, due_date, amount_cents)
  select e.user_id, e.id, m.month::date, public.due_date_in(m.month::date, e.due_day), e.default_amount_cents
  from public.expenses e
  cross join lateral generate_series(p_from::timestamp, p_to::timestamp, interval '1 month') as m(month)
  where e.user_id = auth.uid()
    and m.month >= e.first_month
    and (e.last_month is null or m.month <= e.last_month)
  on conflict (expense_id, month) do nothing;
end;
$$;

-- Novo valor padrão a partir de um mês. Não toca em meses com pagamento nem ajustados à mão.
create function public.change_default_amount(p_expense uuid, p_amount_cents bigint, p_from_month date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v public.expenses;
begin
  if p_from_month is null or extract(day from p_from_month) <> 1 then
    raise exception 'Mês inválido.' using errcode = '22023';
  end if;
  select * into v from public.expenses where id = p_expense and user_id = auth.uid() for update;
  if not found then
    raise exception 'Despesa não encontrada.' using errcode = 'P0002';
  end if;
  if p_from_month > v.first_month + interval '600 months' then
    raise exception 'Mês inválido.' using errcode = '22023';
  end if;
  -- Os meses anteriores ainda não abertos nascem com o valor antigo.
  insert into public.entries (user_id, expense_id, month, due_date, amount_cents)
  select v.user_id, v.id, m.month::date, public.due_date_in(m.month::date, v.due_day), v.default_amount_cents
  from generate_series(v.first_month::timestamp, p_from_month - interval '1 month', interval '1 month') as m(month)
  where v.last_month is null or m.month <= v.last_month
  on conflict (expense_id, month) do nothing;

  update public.expenses set default_amount_cents = p_amount_cents where id = v.id;
  update public.entries set amount_cents = p_amount_cents
  where expense_id = v.id and month >= p_from_month and paid_cents = 0 and not amount_edited;
end;
$$;

-- Encerrar ou mudar o período/vencimento ajusta os meses já abertos, sem perder pagamentos.
create function public.sync_entries_after_expense_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (
    select 1 from public.entries
    where expense_id = new.id and paid_cents > 0
      and (month < new.first_month or month > coalesce(new.last_month, 'infinity'::date))
  ) then
    raise exception 'Há pagamentos fora do novo período desta despesa.' using errcode = '23514';
  end if;
  delete from public.entries
  where expense_id = new.id
    and (month < new.first_month or month > coalesce(new.last_month, 'infinity'::date));
  if new.due_day <> old.due_day then
    update public.entries set due_date = public.due_date_in(month, new.due_day)
    where expense_id = new.id and paid_cents < coalesce(amount_cents, 1);
  end if;
  return null;
end;
$$;
create trigger expenses_sync_entries
  after update of first_month, last_month, due_day on public.expenses
  for each row execute function public.sync_entries_after_expense_update();

create function public.guard_expense_delete() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (select 1 from public.entries where expense_id = old.id and paid_cents > 0) then
    raise exception 'Esta despesa tem pagamentos. Encerre em vez de excluir.' using errcode = '23503';
  end if;
  return old;
end;
$$;
-- Só na exclusão direta; apagar a conta do usuário continua possível.
create trigger expenses_guard_delete before delete on public.expenses
  for each row when (pg_trigger_depth() = 0) execute function public.guard_expense_delete();

revoke all on function
  public.due_date_in(date, int),
  public.open_months(date, date),
  public.change_default_amount(uuid, bigint, date),
  public.sync_entries_after_expense_update(),
  public.guard_expense_delete()
from public, anon, authenticated;
grant execute on function
  public.due_date_in(date, int),
  public.open_months(date, date),
  public.change_default_amount(uuid, bigint, date)
to authenticated;
