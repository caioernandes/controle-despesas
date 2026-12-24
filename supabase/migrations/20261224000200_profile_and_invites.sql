-- Spec 003 / T02: cada pessoa edita o próprio nome e ninguém cria conta sem convite.
create policy home_members_own_name on public.home_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (name) on public.home_members to authenticated;

-- Um convite por casa: criar outro substitui o anterior. Só o resumo (hash) do código é guardado.
create table public.invites (
  home_id uuid primary key default private.home_id() references public.homes (id) on delete cascade,
  code_hash bytea not null unique,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index invites_created_by_idx on public.invites (created_by);
alter table public.invites enable row level security;
create policy invites_select on public.invites for select to authenticated
  using (home_id = (select private.home_id()));
create policy invites_insert on public.invites for insert to authenticated
  with check (home_id = (select private.home_id()));
create policy invites_delete on public.invites for delete to authenticated
  using (home_id = (select private.home_id()));
revoke all on public.invites from anon, authenticated;
-- Validade e autoria são sempre do banco, e o resumo do código não pode ser lido.
grant select (home_id, created_by, created_at, expires_at), insert (code_hash), delete on public.invites to authenticated;

-- Aceita o código com espaços, traços ou letras minúsculas.
create function public.invite_hash(p_code text) returns bytea
language sql immutable set search_path = '' as $$
  select sha256(convert_to(regexp_replace(upper(coalesce(p_code, '')), '[^0-9A-F]', '', 'g'), 'UTF8'));
$$;

-- Devolve o código uma única vez: 48 bits aleatórios, no formato XXXX-XXXX-XXXX.
create function public.create_invite() returns text
language plpgsql security invoker set search_path = '' as $$
declare
  v_code text := upper(left(replace(gen_random_uuid()::text, '-', ''), 12));
begin
  if (select private.home_id()) is null then
    raise exception 'Esta conta ainda não está ligada a uma casa.' using errcode = '42501';
  end if;
  delete from public.invites where home_id = (select private.home_id());
  insert into public.invites (code_hash) values (public.invite_hash(v_code));
  return concat_ws('-', substr(v_code, 1, 4), substr(v_code, 5, 4), substr(v_code, 9, 4));
end;
$$;

-- Chamada pelo Supabase Auth antes de criar qualquer conta (gancho Before User Created).
create function private.require_invite(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_data jsonb := event -> 'user' -> 'user_metadata';
begin
  if not exists (
    select 1 from public.invites
    where code_hash = public.invite_hash(v_data ->> 'invite_code') and expires_at > now()
  ) then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403,
      'message', 'Este convite não vale mais: ele venceu, já foi usado ou o código está errado. Peça outro a quem convidou você.'));
  end if;
  if length(btrim(coalesce(v_data ->> 'name', ''))) not between 1 and 40 then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'Informe o seu nome, com até 40 letras.'));
  end if;
  return '{}'::jsonb;
end;
$$;

-- Gasta o convite e liga a conta à casa na mesma transação que cria a conta.
-- Se duas pessoas usarem o mesmo convite juntas, a segunda não encontra mais nada e a conta dela é desfeita.
create function private.join_home() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_home uuid;
begin
  delete from public.invites
  where code_hash = public.invite_hash(new.raw_user_meta_data ->> 'invite_code') and expires_at > now()
  returning home_id into v_home;
  if v_home is null then
    raise exception 'Este convite não vale mais.' using errcode = '42501';
  end if;
  insert into public.home_members (user_id, home_id, name)
  values (new.id, v_home, btrim(new.raw_user_meta_data ->> 'name'));
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'invite_code' where id = new.id;
  return null;
end;
$$;
create trigger join_home_after_signup after insert on auth.users
  for each row when (new.raw_user_meta_data ? 'invite_code') execute function private.join_home();

revoke all on function public.invite_hash(text), public.create_invite() from public, anon, authenticated;
revoke all on function private.require_invite(jsonb), private.join_home() from public, anon, authenticated;
grant execute on function public.invite_hash(text), public.create_invite() to authenticated;
grant usage on schema private to supabase_auth_admin;
grant execute on function private.require_invite(jsonb) to supabase_auth_admin;
