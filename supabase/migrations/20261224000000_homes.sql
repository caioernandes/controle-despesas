-- Spec 002 / T06: os dados passam a ser de uma casa, e não mais de uma única conta.
-- A função que descobre a casa fica fora do esquema exposto pela API.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.homes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
-- Cada conta fica em uma só casa. Só leitura pelo app: ninguém entra na casa pela tela nem por chamada direta.
create table public.home_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  home_id uuid not null references public.homes (id),
  name text not null check (length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (user_id, home_id)
);
create index home_members_home_idx on public.home_members (home_id);

create function private.home_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select home_id from public.home_members where user_id = (select auth.uid());
$$;
revoke all on function private.home_id() from public, anon;
grant execute on function private.home_id() to authenticated;

alter table public.homes enable row level security;
alter table public.home_members enable row level security;
create policy homes_member on public.homes for select to authenticated
  using (id = (select private.home_id()));
create policy home_members_member on public.home_members for select to authenticated
  using (home_id = (select private.home_id()));
revoke all on public.homes, public.home_members from anon, authenticated;
grant select on public.homes, public.home_members to authenticated;

-- A conta que já existe vira a primeira pessoa da casa. O nome é ajustado depois, fora do Git.
do $$
declare v_home uuid;
begin
  if (select count(*) from auth.users) > 1 then
    raise exception 'Há mais de uma conta. Defina quem é da casa antes de migrar.';
  end if;
  if exists (select 1 from auth.users) then
    insert into public.homes default values returning id into v_home;
    insert into public.home_members (user_id, home_id, name) select id, v_home, 'Pessoa 1' from auth.users;
  end if;
end $$;

alter table public.expenses add column home_id uuid references public.homes (id);
alter table public.entries add column home_id uuid;
update public.expenses e set home_id = m.home_id from public.home_members m where m.user_id = e.user_id;
update public.entries e set home_id = m.home_id from public.home_members m where m.user_id = e.user_id;

drop policy expenses_owner on public.expenses;
drop policy entries_select on public.entries;
drop policy entries_insert on public.entries;
drop policy entries_update on public.entries;
drop policy entries_delete on public.entries;
-- Leva junto a chave estrangeira e os índices antigos. Apagar uma conta deixa de apagar os dados da casa.
alter table public.entries drop column user_id cascade;
alter table public.expenses drop column user_id cascade;

alter table public.expenses
  alter column home_id set not null,
  alter column home_id set default private.home_id(),
  add constraint expenses_id_home_key unique (id, home_id);
alter table public.entries
  alter column home_id set not null,
  alter column home_id set default private.home_id(),
  add constraint entries_expense_home_fkey foreign key (expense_id, home_id)
    references public.expenses (id, home_id) on delete cascade;
create index expenses_home_idx on public.expenses (home_id);
create index entries_home_month_idx on public.entries (home_id, month);

create policy expenses_home on public.expenses for all to authenticated
  using (home_id = (select private.home_id())) with check (home_id = (select private.home_id()));
create policy entries_select on public.entries for select to authenticated
  using (home_id = (select private.home_id()));
create policy entries_insert on public.entries for insert to authenticated
  with check (home_id = (select private.home_id()));
create policy entries_update on public.entries for update to authenticated
  using (home_id = (select private.home_id())) with check (home_id = (select private.home_id()));
-- Lançamento com pagamento não pode ser apagado.
create policy entries_delete on public.entries for delete to authenticated
  using (home_id = (select private.home_id()) and paid_cents = 0);
