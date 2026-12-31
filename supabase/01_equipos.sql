-- Hermes: equipos, integrantes y datos compartidos.
-- Cada proyecto, tarea, persona o movimiento es una fila de items; así dos personas pueden cambiar cosas distintas a la vez.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  invite text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
create table public.members (
  team uuid not null references public.teams on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  person text not null check (char_length(person) between 1 and 40),
  owner boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (team, user_id), unique (team, person)
);
create index members_user on public.members (user_id);
create table public.items (
  team uuid not null references public.teams on delete cascade,
  kind text not null check (kind in ('people', 'projects', 'tasks', 'log')),
  id text not null check (char_length(id) between 1 and 40),
  d jsonb not null check (jsonb_typeof(d) = 'object' and octet_length(d::text) < 32000),
  at timestamptz not null default now(),
  primary key (team, kind, id)
);
create index items_log on public.items (team, at desc) where kind = 'log';

-- ¿Quién soy en este equipo? Nulo si no soy parte
create function private.me_in(t uuid) returns text language sql stable security definer set search_path = '' as
$$ select person from public.members where team = t and user_id = (select auth.uid()) $$;
create function private.owns(t uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where team = t and user_id = (select auth.uid()) and owner) $$;
create function private.has_account(t uuid, p text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where team = t and person = p) $$;
create function private.in_topic() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and 'team:' || team::text = (select realtime.topic())) $$;
revoke all on all functions in schema private from public, anon;
grant execute on function private.me_in(uuid), private.owns(uuid), private.has_account(uuid, text), private.in_topic() to authenticated;

alter table public.teams enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;
revoke all on public.teams, public.members, public.items from anon, authenticated;
grant select, delete on public.teams to authenticated;
grant update (name) on public.teams to authenticated;
grant select, delete on public.members to authenticated;
grant select, insert, delete on public.items to authenticated;
grant update (team, kind, id, d) on public.items to authenticated;

create policy "ver mi equipo" on public.teams for select to authenticated using (private.me_in(id) is not null);
create policy "renombrar" on public.teams for update to authenticated using (private.owns(id)) with check (private.owns(id));
create policy "borrar el equipo" on public.teams for delete to authenticated using (private.owns(id));
create policy "ver integrantes" on public.members for select to authenticated using (private.me_in(team) is not null);
create policy "salir, o sacar a alguien" on public.members for delete to authenticated using (not owner and (user_id = (select auth.uid()) or private.owns(team)));
create policy "ver" on public.items for select to authenticated using (private.me_in(team) is not null);
create policy "agregar" on public.items for insert to authenticated with check (private.me_in(team) is not null);
create policy "cambiar" on public.items for update to authenticated using (kind <> 'log' and private.me_in(team) is not null) with check (kind <> 'log' and private.me_in(team) is not null);
create policy "borrar" on public.items for delete to authenticated using (private.me_in(team) is not null and case kind when 'log' then d->>'who' = private.me_in(team) when 'people' then not private.has_account(team, id) else true end);

-- El servidor pone la hora y firma cada movimiento: nadie puede escribir en nombre de otro
create function private.stamp() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.at := clock_timestamp();
  if current_setting('hermes.seed', true) = '1' then return new; end if;
  if tg_op = 'UPDATE' and (new.team, new.kind, new.id) is distinct from (old.team, old.kind, old.id) then raise exception 'fixed_key' using errcode = '22023'; end if;
  if new.kind = 'log' then new.d := new.d || jsonb_build_object('who', private.me_in(new.team), 'at', floor(extract(epoch from new.at) * 1000));
  elsif tg_op = 'INSERT' and (select count(*) from public.items i where i.team = new.team and i.kind = new.kind) >= 5000 and not exists (select 1 from public.items i where i.team = new.team and i.kind = new.kind and i.id = new.id) then raise exception 'too_many' using errcode = '22023'; end if;
  return new;
end $$;
create trigger stamp before insert or update on public.items for each row execute function private.stamp();

-- Cada cambio se avisa al canal privado del equipo
create function private.tell() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('hermes.seed', true) = '1' or (tg_table_name = 'items' and pg_trigger_depth() > 1) then return null; end if;
  perform realtime.broadcast_changes('team:' || coalesce(new.team, old.team)::text, tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end $$;
create trigger tell after insert or update or delete on public.items for each row execute function private.tell();
create trigger tell after insert or delete on public.members for each row execute function private.tell();

-- Si alguien sale del equipo, el enlace que conocía deja de servir
create function private.rotate() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.teams set invite = replace(gen_random_uuid()::text, '-', '') where id = old.team; return null; end $$;
create trigger rotate after delete on public.members for each row execute function private.rotate();
revoke all on function private.stamp(), private.tell(), private.rotate() from public, anon, authenticated;

-- Crear un equipo, con lo que ya estaba cargado en el navegador
create function public.create_team(team_name text, person_id text, person_name text, seed jsonb default '[]') returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid; u uuid := (select auth.uid());
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  if (select count(*) from public.members where user_id = u) >= 20 or jsonb_typeof(seed) <> 'array' or jsonb_array_length(seed) > 6000 then raise exception 'too_many' using errcode = '22023'; end if;
  insert into public.teams (name) values (left(btrim(team_name), 80)) returning id into t;
  perform set_config('hermes.seed', '1', true);
  insert into public.items (team, kind, id, d) select t, x->>'kind', x->>'id', x->'d' from jsonb_array_elements(seed) x on conflict do nothing;
  insert into public.items (team, kind, id, d) values (t, 'people', person_id, jsonb_build_object('id', person_id, 'name', left(btrim(person_name), 60))) on conflict (team, kind, id) do update set d = excluded.d;
  insert into public.members (team, user_id, person, owner) values (t, u, person_id, true);
  perform set_config('hermes.seed', '', true);
  return t;
end $$;

-- Qué muestra un enlace de invitación: el nombre del equipo y las personas que todavía no tienen cuenta
create function public.invite_info(token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('team', t.id, 'name', t.name, 'mine', private.me_in(t.id) is not null, 'people',
    coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.d->>'name') order by i.d->>'name') from public.items i where i.team = t.id and i.kind = 'people' and not private.has_account(t.id, i.id)), '[]'))
  from public.teams t where t.invite = token and (select auth.uid()) is not null
$$;
create function public.join_team(token text, person_id text, person_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid; u uuid := (select auth.uid());
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  select id into t from public.teams where invite = token for update;
  if t is null then raise exception 'bad_invite' using errcode = '22023'; end if;
  if exists (select 1 from public.members where team = t and user_id = u) then return t; end if;
  if (select count(*) from public.members where team = t) >= 200 or (select count(*) from public.members where user_id = u) >= 20 then raise exception 'too_many' using errcode = '22023'; end if;
  if private.has_account(t, person_id) then raise exception 'taken' using errcode = '22023'; end if;
  insert into public.members (team, user_id, person) values (t, u, person_id);
  insert into public.items (team, kind, id, d) values (t, 'people', person_id, jsonb_build_object('id', person_id, 'name', left(btrim(person_name), 60))) on conflict (team, kind, id) do nothing;
  return t;
end $$;
create function public.new_invite(t uuid) returns text language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if not private.owns(t) then raise exception 'not_owner' using errcode = '42501'; end if;
  update public.teams set invite = replace(gen_random_uuid()::text, '-', '') where id = t returning invite into k; return k;
end $$;
revoke all on function public.create_team(text, text, text, jsonb), public.invite_info(text), public.join_team(text, text, text), public.new_invite(uuid) from public, anon;
grant execute on function public.create_team(text, text, text, jsonb), public.invite_info(text), public.join_team(text, text, text), public.new_invite(uuid) to authenticated;

-- Canal en vivo: solo integrantes. Los cambios los manda el servidor; cada uno solo puede avisar que está
create policy "escuchar a mi equipo" on realtime.messages for select to authenticated using (extension in ('broadcast', 'presence') and (select private.in_topic()));
create policy "avisar que estoy" on realtime.messages for insert to authenticated with check (extension = 'presence' and (select private.in_topic()));
