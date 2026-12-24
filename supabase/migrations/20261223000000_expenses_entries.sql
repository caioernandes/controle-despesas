-- Spec 001 / T08: despesas e lançamentos.
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  kind text not null check (kind in ('card', 'household', 'school', 'loan', 'tax', 'other')),
  beneficiary text check (length(beneficiary) <= 80),
  due_day smallint not null check (due_day between 1 and 31),
  default_amount_cents bigint check (default_amount_cents between 0 and 999999999),
  first_month date not null check (extract(day from first_month) = 1),
  last_month date check (extract(day from last_month) = 1),
  installments_total int check (installments_total between 1 and 600),
  first_installment int check (first_installment >= 1),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (last_month is null or last_month >= first_month),
  check ((kind = 'loan') = (installments_total is not null)),
  check ((kind = 'loan') = (first_installment is not null)),
  check (first_installment is null or first_installment <= installments_total),
  -- Pode ser encerrado antes, mas nunca passa da última parcela.
  check (
    kind <> 'loan'
    or (last_month is not null
      and last_month <= first_month + make_interval(months => installments_total - first_installment))
  )
);
create index expenses_user_idx on public.expenses (user_id);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  expense_id uuid not null,
  month date not null check (extract(day from month) = 1),
  due_date date not null,
  amount_cents bigint check (amount_cents between 0 and 999999999),
  amount_edited boolean not null default false,
  paid_cents bigint not null default 0 check (paid_cents between 0 and 999999999),
  paid_on date,
  note text check (length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (expense_id, month),
  foreign key (expense_id, user_id) references public.expenses (id, user_id) on delete cascade,
  check (date_trunc('month', due_date::timestamp) = month::timestamp),
  check (paid_cents = 0 or amount_cents is not null),
  check ((paid_cents > 0) = (paid_on is not null))
);
create index entries_user_month_idx on public.entries (user_id, month);

alter table public.expenses enable row level security;
alter table public.entries enable row level security;

create policy expenses_owner on public.expenses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy entries_select on public.entries for select to authenticated
  using (user_id = (select auth.uid()));
create policy entries_insert on public.entries for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy entries_update on public.entries for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Lançamento com pagamento não pode ser apagado.
create policy entries_delete on public.entries for delete to authenticated
  using (user_id = (select auth.uid()) and paid_cents = 0);

revoke all on public.expenses, public.entries from anon, authenticated;
grant select, insert, update, delete on public.expenses, public.entries to authenticated;
