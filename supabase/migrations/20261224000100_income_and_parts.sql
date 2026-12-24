-- Spec 002 / T07: de quem é, parte do salário, quem registrou, versão e rendas.
alter table public.expenses
  add column owner_id uuid,
  add column pay_part text check (pay_part in ('first', 'second', 'next')),
  add constraint expenses_owner_fkey foreign key (owner_id, home_id)
    references public.home_members (user_id, home_id) on delete set null (owner_id);
create index expenses_owner_idx on public.expenses (owner_id, home_id);

alter table public.entries
  add column pay_part text check (pay_part in ('first', 'second', 'next')),
  add column settled_by uuid references auth.users (id) on delete set null,
  add column settled_at timestamptz,
  add column version int not null default 1;

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null default private.home_id() references public.homes (id),
  name text not null check (length(btrim(name)) between 1 and 80),
  owner_id uuid,
  -- Nulo = último dia útil do mês.
  pay_day smallint check (pay_day between 1 and 31),
  default_amount_cents bigint check (default_amount_cents between 0 and 999999999),
  first_month date not null check (extract(day from first_month) = 1),
  last_month date check (extract(day from last_month) = 1),
  created_at timestamptz not null default now(),
  unique (id, home_id),
  check (last_month is null or last_month >= first_month),
  foreign key (owner_id, home_id) references public.home_members (user_id, home_id) on delete set null (owner_id)
);
create index incomes_home_idx on public.incomes (home_id);
create index incomes_owner_idx on public.incomes (owner_id, home_id);

create table public.income_entries (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null default private.home_id(),
  income_id uuid not null,
  month date not null check (extract(day from month) = 1),
  -- Dia cadastrado quando o mês foi aberto: define a parte do mês e não muda no que já foi recebido.
  pay_day smallint check (pay_day between 1 and 31),
  expected_on date not null,
  amount_cents bigint check (amount_cents between 0 and 999999999),
  amount_edited boolean not null default false,
  received_on date,
  note text check (length(note) <= 500),
  settled_by uuid references auth.users (id) on delete set null,
  settled_at timestamptz,
  version int not null default 1,
  created_at timestamptz not null default now(),
  unique (income_id, month),
  foreign key (income_id, home_id) references public.incomes (id, home_id) on delete cascade,
  check (received_on is null or (amount_cents is not null and amount_cents > 0))
);
create index income_entries_home_month_idx on public.income_entries (home_id, month);
create index income_entries_settled_by_idx on public.income_entries (settled_by);
create index entries_settled_by_idx on public.entries (settled_by);

alter table public.incomes enable row level security;
alter table public.income_entries enable row level security;
create policy incomes_home on public.incomes for all to authenticated
  using (home_id = (select private.home_id())) with check (home_id = (select private.home_id()));
create policy income_entries_select on public.income_entries for select to authenticated
  using (home_id = (select private.home_id()));
create policy income_entries_insert on public.income_entries for insert to authenticated
  with check (home_id = (select private.home_id()));
create policy income_entries_update on public.income_entries for update to authenticated
  using (home_id = (select private.home_id())) with check (home_id = (select private.home_id()));
create policy income_entries_delete on public.income_entries for delete to authenticated
  using (home_id = (select private.home_id()) and received_on is null);

-- O app só grava as colunas dele: casa, versão e quem registrou são sempre do banco.
revoke all on public.expenses, public.entries, public.incomes, public.income_entries from anon, authenticated;
grant select, delete on public.expenses, public.entries, public.incomes, public.income_entries to authenticated;
grant
  insert (name, kind, beneficiary, due_day, default_amount_cents, first_month, last_month, installments_total, first_installment, owner_id, pay_part),
  update (name, kind, beneficiary, due_day, default_amount_cents, first_month, last_month, installments_total, first_installment, owner_id, pay_part)
  on public.expenses to authenticated;
grant
  insert (expense_id, month, due_date, amount_cents),
  update (due_date, amount_cents, amount_edited, paid_cents, paid_on, note, pay_part)
  on public.entries to authenticated;
grant
  insert (name, owner_id, pay_day, default_amount_cents, first_month, last_month),
  update (name, owner_id, pay_day, default_amount_cents, first_month, last_month)
  on public.incomes to authenticated;
grant
  insert (income_id, month, pay_day, expected_on, amount_cents),
  update (pay_day, expected_on, amount_cents, amount_edited, received_on, note)
  on public.income_entries to authenticated;

-- Quem registrou, quando, e a versão que impede uma pessoa de apagar o que a outra acabou de fazer.
create function public.stamp_entry() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.version := old.version + 1;
  if new.paid_cents <> old.paid_cents or new.paid_on is distinct from old.paid_on then
    new.settled_by := case when new.paid_cents > 0 then auth.uid() end;
    new.settled_at := case when new.paid_cents > 0 then now() end;
  end if;
  return new;
end;
$$;
create trigger entries_stamp before update on public.entries
  for each row execute function public.stamp_entry();

create function public.stamp_income_entry() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.version := old.version + 1;
  if new.received_on is distinct from old.received_on then
    new.settled_by := case when new.received_on is not null then auth.uid() end;
    new.settled_at := case when new.received_on is not null then now() end;
  end if;
  return new;
end;
$$;
create trigger income_entries_stamp before update on public.income_entries
  for each row execute function public.stamp_income_entry();

-- Dia em que a renda cai (nulo = último dia útil): sábado e domingo voltam para a sexta-feira.
create function public.pay_date_in(p_month date, p_pay_day int) returns date
language sql immutable set search_path = '' as $$
  select d - case extract(isodow from d)::int when 6 then 1 when 7 then 2 else 0 end
  from (select public.due_date_in(p_month, coalesce(p_pay_day, 31)) as d) as due;
$$;

-- Cria as despesas e as rendas que faltam no intervalo. Repetir não duplica nem altera as existentes.
create or replace function public.open_months(p_from date, p_to date) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_from is null or p_to is null
    or extract(day from p_from) <> 1 or extract(day from p_to) <> 1
    or p_to < p_from or p_to > p_from + interval '23 months' then
    raise exception 'Intervalo de meses inválido.' using errcode = '22023';
  end if;
  insert into public.entries (expense_id, month, due_date, amount_cents)
  select e.id, m.month::date, public.due_date_in(m.month::date, e.due_day), e.default_amount_cents
  from public.expenses e
  cross join lateral generate_series(p_from::timestamp, p_to::timestamp, interval '1 month') as m(month)
  where e.home_id = (select private.home_id())
    and m.month >= e.first_month
    and (e.last_month is null or m.month <= e.last_month)
  on conflict (expense_id, month) do nothing;
  insert into public.income_entries (income_id, month, pay_day, expected_on, amount_cents)
  select i.id, m.month::date, i.pay_day, public.pay_date_in(m.month::date, i.pay_day), i.default_amount_cents
  from public.incomes i
  cross join lateral generate_series(p_from::timestamp, p_to::timestamp, interval '1 month') as m(month)
  where i.home_id = (select private.home_id())
    and m.month >= i.first_month
    and (i.last_month is null or m.month <= i.last_month)
  on conflict (income_id, month) do nothing;
end;
$$;

create or replace function public.change_default_amount(p_expense uuid, p_amount_cents bigint, p_from_month date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v public.expenses;
begin
  if p_from_month is null or extract(day from p_from_month) <> 1 then
    raise exception 'Mês inválido.' using errcode = '22023';
  end if;
  select * into v from public.expenses where id = p_expense for update;
  if not found then
    raise exception 'Despesa não encontrada.' using errcode = 'P0002';
  end if;
  if p_from_month > v.first_month + interval '600 months' then
    raise exception 'Mês inválido.' using errcode = '22023';
  end if;
  -- Os meses anteriores ainda não abertos nascem com o valor antigo.
  insert into public.entries (expense_id, month, due_date, amount_cents)
  select v.id, m.month::date, public.due_date_in(m.month::date, v.due_day), v.default_amount_cents
  from generate_series(v.first_month::timestamp, p_from_month - interval '1 month', interval '1 month') as m(month)
  where v.last_month is null or m.month <= v.last_month
  on conflict (expense_id, month) do nothing;

  update public.expenses set default_amount_cents = p_amount_cents where id = v.id;
  update public.entries set amount_cents = p_amount_cents
  where expense_id = v.id and month >= p_from_month and paid_cents = 0 and not amount_edited;
end;
$$;

-- Mesmas regras para a renda: não toca em meses recebidos nem ajustados à mão.
create function public.change_default_income(p_income uuid, p_amount_cents bigint, p_from_month date) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v public.incomes;
begin
  if p_from_month is null or extract(day from p_from_month) <> 1 then
    raise exception 'Mês inválido.' using errcode = '22023';
  end if;
  select * into v from public.incomes where id = p_income for update;
  if not found then
    raise exception 'Renda não encontrada.' using errcode = 'P0002';
  end if;
  if p_from_month > v.first_month + interval '600 months' then
    raise exception 'Mês inválido.' using errcode = '22023';
  end if;
  insert into public.income_entries (income_id, month, pay_day, expected_on, amount_cents)
  select v.id, m.month::date, v.pay_day, public.pay_date_in(m.month::date, v.pay_day), v.default_amount_cents
  from generate_series(v.first_month::timestamp, p_from_month - interval '1 month', interval '1 month') as m(month)
  where v.last_month is null or m.month <= v.last_month
  on conflict (income_id, month) do nothing;

  update public.incomes set default_amount_cents = p_amount_cents where id = v.id;
  update public.income_entries set amount_cents = p_amount_cents
  where income_id = v.id and month >= p_from_month and received_on is null and not amount_edited;
end;
$$;

create function public.sync_entries_after_income_update() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (
    select 1 from public.income_entries
    where income_id = new.id and received_on is not null
      and (month < new.first_month or month > coalesce(new.last_month, 'infinity'::date))
  ) then
    raise exception 'Há recebimentos fora do novo período desta renda.' using errcode = '23514';
  end if;
  delete from public.income_entries
  where income_id = new.id
    and (month < new.first_month or month > coalesce(new.last_month, 'infinity'::date));
  if new.pay_day is distinct from old.pay_day then
    update public.income_entries set pay_day = new.pay_day, expected_on = public.pay_date_in(month, new.pay_day)
    where income_id = new.id and received_on is null;
  end if;
  return null;
end;
$$;
create trigger incomes_sync_entries
  after update of first_month, last_month, pay_day on public.incomes
  for each row execute function public.sync_entries_after_income_update();

create function public.guard_income_delete() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if exists (select 1 from public.income_entries where income_id = old.id and received_on is not null) then
    raise exception 'Esta renda já foi recebida. Encerre em vez de excluir.' using errcode = '23503';
  end if;
  return old;
end;
$$;
create trigger incomes_guard_delete before delete on public.incomes
  for each row when (pg_trigger_depth() = 0) execute function public.guard_income_delete();

revoke all on function
  public.stamp_entry(),
  public.stamp_income_entry(),
  public.pay_date_in(date, int),
  public.change_default_income(uuid, bigint, date),
  public.sync_entries_after_income_update(),
  public.guard_income_delete()
from public, anon, authenticated;
grant execute on function
  public.pay_date_in(date, int),
  public.change_default_income(uuid, bigint, date)
to authenticated;
