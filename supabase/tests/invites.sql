-- Spec 003 / T02. Tudo acontece em uma transação desfeita no final: nada fica no banco.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'd@example.test');
insert into public.homes (id) values ('00000000-0000-4000-9000-000000000001'), ('00000000-0000-4000-9000-000000000002');
insert into public.home_members (user_id, home_id, name) values
  ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-9000-000000000001', 'A'),
  ('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-9000-000000000002', 'B');
create function public.test_fails(p_sql text) returns boolean language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return true;
end $$;
create function public.test_hook(p_data jsonb) returns text language sql as $$
  select private.require_invite(jsonb_build_object('user', jsonb_build_object('user_metadata', p_data))) -> 'error' ->> 'message';
$$;
grant execute on function public.test_fails(text) to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
declare v_count int; v_first text; v_code text;
begin
  -- Perfil
  update public.home_members set name = 'Novo nome'; get diagnostics v_count = row_count;
  assert v_count = 1, 'A muda so o proprio nome';
  assert public.test_fails('update public.home_members set name = '''''), 'nome vazio';
  assert public.test_fails(format('update public.home_members set name = %L', repeat('x', 41))), 'nome longo';
  assert public.test_fails($q$update public.home_members set home_id = '00000000-0000-4000-9000-000000000002'$q$), 'ninguem troca de casa';
  assert public.test_fails($q$update public.home_members set user_id = '00000000-0000-4000-8000-00000000000d'$q$), 'ninguem troca de conta';

  -- Convite
  v_first := public.create_invite();
  v_code := public.create_invite();
  assert v_code ~ '^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$' and v_code <> v_first, 'formato do codigo';
  assert (select count(*) from public.invites) = 1, 'um convite por casa';
  assert (select expires_at between now() + interval '6 days' and now() + interval '8 days' from public.invites), 'vale 7 dias';
  assert public.test_fails('select code_hash from public.invites'), 'resumo nao pode ser lido';
  assert public.test_fails('update public.invites set expires_at = now() + interval ''1 year'''), 'validade nao vem do app';
  assert public.test_fails($q$insert into public.invites (code_hash, home_id) values ('\x00', '00000000-0000-4000-9000-000000000002')$q$), 'sem convite para outra casa';
  assert public.test_fails($q$select private.require_invite('{}')$q$), 'o app nao chama o gancho';
  perform set_config('teste.primeiro', v_first, true), set_config('teste.codigo', v_code, true);
end $$;

-- B, de outra casa, e D, sem casa
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
declare v_count int;
begin
  assert (select count(*) from public.invites) = 0, 'B nao ve o convite de A';
  delete from public.invites; get diagnostics v_count = row_count;
  assert v_count = 0, 'B nao cancela o convite de A';
  update public.home_members set name = 'x' where user_id = '00000000-0000-4000-8000-00000000000a'; get diagnostics v_count = row_count;
  assert v_count = 0, 'B nao muda o nome de A';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
do $$ begin assert public.test_fails('select public.create_invite()'), 'sem casa nao convida'; end $$;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  assert public.test_fails('select public.create_invite()'), 'anon nao convida';
  assert public.test_fails('select home_id from public.invites'), 'anon nao le convites';
  assert public.test_fails('update public.home_members set name = ''x'''), 'anon nao muda nome';
end $$;
reset role;

-- Cadastro
do $$
declare
  v_code text := current_setting('teste.codigo');
  v_new constant uuid := '00000000-0000-4000-8000-00000000000e';
  v_insert constant text := 'insert into auth.users (id, email, raw_user_meta_data) values (%L, %L, %L)';
begin
  assert public.test_hook('{"name":"E"}') is not null, 'sem codigo';
  assert public.test_hook('{"name":"E","invite_code":""}') is not null, 'codigo vazio';
  assert public.test_hook(null) is not null, 'sem dados';
  assert private.require_invite('{}') ? 'error', 'evento vazio';
  assert public.test_hook(jsonb_build_object('name', 'E', 'invite_code', current_setting('teste.primeiro'))) is not null, 'convite substituido';
  assert public.test_hook(jsonb_build_object('name', ' ', 'invite_code', v_code)) like 'Informe%', 'sem nome';
  assert public.test_hook(jsonb_build_object('name', 'E', 'invite_code', v_code)) is null, 'convite valido';
  assert public.test_hook(jsonb_build_object('name', 'E', 'invite_code', lower(replace(v_code, '-', ' ')))) is null, 'codigo digitado de outro jeito';

  update public.invites set expires_at = now() - interval '1 second';
  assert public.test_hook(jsonb_build_object('name', 'E', 'invite_code', v_code)) is not null, 'convite vencido';
  assert public.test_fails(format(v_insert, v_new, 'e@example.test', jsonb_build_object('name', 'E', 'invite_code', v_code))), 'vencido tambem para no gatilho';
  update public.invites set expires_at = now() + interval '1 day';

  execute format(v_insert, v_new, 'e@example.test', jsonb_build_object('name', ' E ', 'invite_code', v_code));
  assert (select home_id = '00000000-0000-4000-9000-000000000001' and name = 'E' from public.home_members where user_id = v_new), 'entra na casa certa';
  assert (select not raw_user_meta_data ? 'invite_code' from auth.users where id = v_new), 'codigo nao fica na conta';
  assert public.test_hook(jsonb_build_object('name', 'F', 'invite_code', v_code)) is not null, 'convite usado';
  assert public.test_fails(format(v_insert, '00000000-0000-4000-8000-00000000000f', 'f@example.test', jsonb_build_object('name', 'F', 'invite_code', v_code))), 'usado tambem para no gatilho';
  assert not exists (select 1 from auth.users where email = 'f@example.test'), 'a segunda conta nao nasce';
end $$;
rollback;
select 'convites ok' as resultado,
  (select count(*) from auth.users where email like '%@example.test') as usuarios_de_teste_restantes;
