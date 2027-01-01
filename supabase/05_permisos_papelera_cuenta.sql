-- Hermes: quién puede qué, papelera y borrar la cuenta.

/* ---- Roles ----
   admin: todo, también la gente y borrar proyectos · member: trabaja en todo · guest: mira y no cambia nada, ni ve el chat.
   owner es quien creó el equipo (o a quien se lo pasaron): uno solo, siempre admin, y el único que puede borrarlo o pagar */
alter table public.members add column role text not null default 'member' check (role in ('admin', 'member', 'guest'));
update public.members set role = 'admin' where owner;
alter table public.members add constraint owner_is_admin check (not owner or role = 'admin');
-- El enlace para entrar solo a mirar. Es otro, así nadie pasa por integrante ni un momento
alter table public.teams add column look text not null unique default replace(gen_random_uuid()::text, '-', '');

create function private.can(t uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where team = t and user_id = (select auth.uid()) and role <> 'guest') $$;
create function private.runs(t uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where team = t and user_id = (select auth.uid()) and role = 'admin') $$;
revoke all on function private.can(uuid), private.runs(uuid) from public, anon;
grant execute on function private.can(uuid), private.runs(uuid) to authenticated;

-- Quien solo mira no ve la fila del equipo, porque ahí están los enlaces: le contesta my_teams, sin ellos
alter policy "ver mi equipo" on public.teams using (private.can(id));
alter policy "renombrar" on public.teams using (private.runs(id)) with check (private.runs(id));
alter policy "salir, o sacar a alguien" on public.members using (not owner and (user_id = (select auth.uid()) or private.runs(team)));
alter policy "agregar" on public.items with check ((private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team));
alter policy "cambiar" on public.items using (kind <> 'log' and (private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team))
  with check (kind <> 'log' and (private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team));
-- Un proyecto lo borra quien lo creó o alguien que administra
alter policy "borrar" on public.items using (private.can(team) and private.open(team) and case kind when 'log' then d->>'who' = private.me_in(team)
  when 'people' then private.runs(team) and not private.has_account(team, id) when 'projects' then private.runs(team) or d->>'by' = private.me_in(team) else true end);
alter policy "crear una nota" on public.notes with check (private.can(team) and private.open(team));
alter policy "cambiar sus datos" on public.notes using (private.can(team) and private.open(team)) with check (private.can(team) and private.open(team));

create function public.my_teams() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'invite', case when m.role <> 'guest' then t.invite end, 'look', case when m.role <> 'guest' then t.look end,
    'members', (select jsonb_agg(jsonb_build_object('user_id', x.user_id, 'person', x.person, 'owner', x.owner, 'role', x.role) order by x.joined_at) from public.members x where x.team = t.id)) order by t.created_at), '[]')
  from public.members m join public.teams t on t.id = m.team where m.user_id = (select auth.uid())
$$;
create function public.set_role(t uuid, u uuid, r text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.runs(t) then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.members set role = r where team = t and user_id = u and not owner;
  if not found then raise exception 'is_owner' using errcode = '22023'; end if;
end $$;
-- Pasarle el equipo a otra persona. Con una suscripción que se renueva no se puede: la tarjeta es de quien lo tiene ahora
create function public.give_team(t uuid, u uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.teams where id = t for update;
  if not private.owns(t) then raise exception 'not_owner' using errcode = '42501'; end if;
  if exists (select 1 from private.subs where team = t and private.alive(status) and not cancel) then raise exception 'cancel_first' using errcode = '22023'; end if;
  if u = (select auth.uid()) or not exists (select 1 from public.members where team = t and user_id = u) then raise exception 'no_member' using errcode = '22023'; end if;
  update public.members set owner = false where team = t and owner;
  update public.members set owner = true, role = 'admin' where team = t and user_id = u;
end $$;
create trigger tell_role after update on public.members for each row execute function private.tell();

-- Los enlaces: cualquiera de los dos sirve para entrar, cada uno con su permiso. Cuando alguien sale cambian los dos
create or replace function private.rotate() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.teams set invite = replace(gen_random_uuid()::text, '-', ''), look = replace(gen_random_uuid()::text, '-', '') where id = old.team; return null; end $$;
create or replace function public.new_invite(t uuid) returns text language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if not private.runs(t) then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.teams set invite = replace(gen_random_uuid()::text, '-', ''), look = replace(gen_random_uuid()::text, '-', '') where id = t returning invite into k; return k;
end $$;
create or replace function public.invite_info(token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('team', t.id, 'name', t.name, 'look', t.look = token, 'mine', private.me_in(t.id) is not null, 'people',
    coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.d->>'name') order by i.d->>'name') from public.items i where i.team = t.id and i.kind = 'people' and not private.has_account(t.id, i.id)), '[]'))
  from public.teams t where (t.invite = token or t.look = token) and (select auth.uid()) is not null
$$;
create or replace function public.join_team(token text, person_id text, person_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid; u uuid := (select auth.uid()); n integer; g boolean;
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  select id, look = token into t, g from public.teams where invite = token or look = token for update;
  if t is null then raise exception 'bad_invite' using errcode = '22023'; end if;
  if exists (select 1 from public.members where team = t and user_id = u) then return t; end if;
  if not private.open(t) then raise exception 'plan_closed' using errcode = '22023'; end if;
  select count(*) into n from public.members where team = t;
  if private.room(t) = 1 and n >= 1 then raise exception 'plan_solo' using errcode = '22023'; end if;
  if n >= 200 or (select count(*) from public.members where user_id = u) >= 20 then raise exception 'too_many' using errcode = '22023'; end if;
  if private.has_account(t, person_id) then raise exception 'taken' using errcode = '22023'; end if;
  insert into public.members (team, user_id, person, role) values (t, u, person_id, case when g then 'guest' else 'member' end);
  insert into public.items (team, kind, id, d) values (t, 'people', person_id, jsonb_build_object('id', person_id, 'name', left(btrim(person_name), 60))) on conflict (team, kind, id) do nothing;
  return t;
end $$;
create or replace function public.create_team(team_name text, person_id text, person_name text, seed jsonb default '[]') returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid; u uuid := (select auth.uid());
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  if (select count(*) from public.members where user_id = u) >= 20 or jsonb_typeof(seed) <> 'array' or jsonb_array_length(seed) > 6000 then raise exception 'too_many' using errcode = '22023'; end if;
  insert into public.teams (name) values (left(btrim(team_name), 80)) returning id into t;
  perform set_config('hermes.seed', '1', true);
  insert into public.items (team, kind, id, d) select t, x->>'kind', x->>'id', x->'d' from jsonb_array_elements(seed) x on conflict do nothing;
  insert into public.items (team, kind, id, d) values (t, 'people', person_id, jsonb_build_object('id', person_id, 'name', left(btrim(person_name), 60))) on conflict (team, kind, id) do update set d = excluded.d;
  insert into public.members (team, user_id, person, owner, role) values (t, u, person_id, true, 'admin');
  perform set_config('hermes.seed', '', true);
  return t;
end $$;

-- Cuando se borra un equipo entero no se avisa cada tarea, mensaje y nota: alcanza con el aviso de que la persona ya no está en el equipo.
-- Se reconoce porque el equipo ya no está en teams (pg_trigger_depth no sirve: lo que borra una clave foránea llega con profundidad 1)
create function private.dying(t uuid) returns boolean language sql stable security definer set search_path = '' as $$ select not exists (select 1 from public.teams where id = t) $$;
revoke all on function private.dying(uuid) from public, anon, authenticated;
create or replace function private.tell() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('hermes.seed', true) = '1' or (tg_table_name = 'items' and tg_op = 'DELETE' and private.dying(old.team)) then return null; end if;
  perform realtime.broadcast_changes('team:' || coalesce(new.team, old.team)::text, tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end $$;
create or replace function private.tell_note() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'DELETE' and private.dying(old.team)) or (tg_op = 'UPDATE' and new.rev <> old.rev) then return null; end if;   -- el texto lo avisa note_save
  perform realtime.send(jsonb_build_object('table', 'notes', 'operation', tg_op, 'record', to_jsonb(coalesce(new, old)) - 'ops' - 'txt' - 'toks'), 'NOTE', 'team:' || coalesce(new.team, old.team)::text, true);
  return null;
end $$;

/* ---- El chat y quien solo mira ----
   No lo lee ni por la base ni en vivo. Cuando hay alguien así en el equipo, los mensajes salen por chat:<equipo>, donde esa persona no entra.
   Si no hay nadie, siguen por team:<equipo>, como siempre */
create or replace function private.in_room(t uuid, r text) returns boolean language sql stable security definer set search_path = '' as
$$ select private.can(t) and (r not like 'd:%' or (select auth.uid())::text in (split_part(r, ':', 2), split_part(r, ':', 3))) $$;
create or replace function private.in_topic() returns boolean language sql stable security definer set search_path = '' as
$$ select (select realtime.topic()) = 'user:' || (select auth.uid())::text or exists (select 1 from public.members where user_id = (select auth.uid())
  and ((select realtime.topic()) in ('team:' || team::text, 'live:' || team::text) or role <> 'guest' and (select realtime.topic()) = 'chat:' || team::text)) $$;
create function private.may_cast() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = (select auth.uid()) and role <> 'guest' and 'live:' || team::text = (select realtime.topic())) $$;
revoke all on function private.may_cast() from public, anon;
grant execute on function private.may_cast() to authenticated;
alter policy "mostrar que escribo" on realtime.messages with check (extension = 'broadcast' and (select private.may_cast()));

create or replace function private.stamp_msg() returns trigger language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); a text; b text;
begin
  if tg_op = 'UPDATE' then new.edited := old.edited or new.body is distinct from old.body; return new; end if;
  if new.room like 'd:%' then
    a := split_part(new.room, ':', 2); b := split_part(new.room, ':', 3);
    if a collate "C" >= b collate "C" or (select count(*) from public.members where team = new.team and role <> 'guest' and user_id::text in (a, b)) <> 2 then raise exception 'bad_room' using errcode = '22023'; end if;
  end if;
  if (select count(*) from public.messages where uid = u and at > now() - interval '10 seconds') >= 20 then raise exception 'too_many' using errcode = '22023'; end if;
  new.uid := u; new.who := coalesce(private.me_in(new.team), ''); new.at := clock_timestamp(); new.marks := '{}'; new.pin := false; new.edited := false;
  return new;
end $$;
create or replace function private.tell_room() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end; p jsonb;
begin
  if tg_op = 'DELETE' and private.dying(old.team) then return null; end if;
  if tg_op = 'DELETE' then r := r - 'body' - 'x' - 'marks'; end if;
  p := jsonb_build_object('table', tg_table_name, 'operation', tg_op, 'record', r);
  if r->>'room' like 'd:%' then
    perform realtime.send(p, 'CHAT', 'user:' || split_part(r->>'room', ':', 2), true); perform realtime.send(p, 'CHAT', 'user:' || split_part(r->>'room', ':', 3), true);
  else perform realtime.send(p, 'CHAT', case when exists (select 1 from public.members where team = (r->>'team')::uuid and role = 'guest') then 'chat:' else 'team:' end || (r->>'team'), true); end if;
  return null;
end $$;
create or replace function public.chat_state(t uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select m.user_id u, m.person p, m.joined_at j, '@' || lower(coalesce((select i.d->>'name' from public.items i where i.team = t and i.kind = 'people' and i.id = m.person), chr(1))) n from public.members m where m.team = t and m.user_id = (select auth.uid()) and m.role <> 'guest'),
  salas as (
    select 'all' r from yo union all select 'p:' || i.id from public.items i, yo where i.team = t and i.kind = 'projects'
    union all select 'd:' || least(m.user_id::text collate "C", yo.u::text collate "C") || ':' || greatest(m.user_id::text collate "C", yo.u::text collate "C") from public.members m, yo where m.team = t and m.user_id <> yo.u and m.role <> 'guest')
  select jsonb_build_object(
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('room', s.r, 'last', l.o, 'n', f.n, 'me', f.me)) from salas s cross join yo
      cross join lateral (select to_jsonb(q) o from (select m.id, m.who, m.uid, left(m.body, 160) body, case when m.x ? 'files' then jsonb_build_object('files', m.x->'files') else '{}' end x, m.at from public.messages m where m.team = t and m.room = s.r order by m.at desc limit 1) q) l
      cross join lateral (select count(*) n, count(*) filter (where position(yo.n in lower(z.body)) > 0 or z.body ~* '@(todos|everyone)\y') me from (
        select m.body from public.messages m where m.team = t and m.room = s.r and m.uid is distinct from yo.u and m.at > coalesce((select x.at from public.reads x where x.team = t and x.room = s.r and x.uid = yo.u), yo.j) order by m.at desc limit 100) z) f), '[]'),
    'reads', coalesce((select jsonb_agg(jsonb_build_object('room', x.room, 'uid', x.uid, 'at', x.at)) from public.reads x where x.team = t and private.in_room(t, x.room)), '[]'))
  from yo
$$;
create or replace function public.note_save(n uuid, base integer, doc jsonb, plain text, change jsonb, tok text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.notes; me text;
begin
  select * into r from public.notes where id = n for update;
  me := private.me_in(r.team);
  if me is null or not private.can(r.team) or r.gone is not null or not private.open(r.team) then raise exception 'no_access' using errcode = '42501'; end if;
  if r.rev <> base then return jsonb_build_object('late', true, 'rev', r.rev, 'ops', r.ops, 'done', tok = any (r.toks)); end if;
  -- Una versión anterior cada diez minutos de trabajo, hasta cuarenta
  if r.pre <> '' and not exists (select 1 from public.note_past x where x.note = n and x.at > r.at - interval '10 minutes') then
    insert into public.note_past (note, rev, ops, who, at) values (n, r.rev, r.ops, r.who, r.at) on conflict do nothing;
    delete from public.note_past x where x.note = n and x.rev not in (select y.rev from public.note_past y where y.note = n order by y.rev desc limit 40);
  end if;
  update public.notes set ops = doc, txt = left(plain, 20000), rev = r.rev + 1, who = me, at = clock_timestamp(), toks = (array_prepend(left(tok, 40), r.toks))[1:20] where id = n;
  perform realtime.send(jsonb_build_object('table', 'notes', 'operation', 'OPS', 'record', jsonb_build_object('id', n, 'team', r.team, 'who', me, 'pre', left(plain, 200)), 'rev', r.rev + 1, 'tok', tok,
    'change', case when octet_length(change::text) < 100000 then change end), 'NOTE', 'team:' || r.team::text, true);
  return jsonb_build_object('rev', r.rev + 1);
end $$;

/* ---- Papelera ----
   Lo que se borra de items pasa solo acá y queda 30 días. Recuperar es volver a agregarlo desde la app: al entrar de nuevo, sale de la papelera.
   Las notas ya tenían la suya (notes.gone); la app muestra las dos juntas */
create table public.trash (
  team uuid not null references public.teams on delete cascade,
  kind text not null,
  id text not null,
  d jsonb not null,
  who text not null default '',
  at timestamptz not null default now(),
  primary key (team, kind, id)
);
create index trash_team on public.trash (team, at desc);
alter table public.trash enable row level security;
revoke all on public.trash from anon, authenticated;
grant select on public.trash to authenticated;
create policy "ver lo borrado" on public.trash for select to authenticated using (at > now() - interval '30 days' and private.can(team));

create function private.to_trash() returns trigger language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  -- Si lo que se está borrando es el equipo entero, no hay nada que guardar: ya no está en teams
  insert into public.trash (team, kind, id, d, who, at) select g.team, g.kind, g.id, g.d, coalesce(private.me_in(g.team), ''), clock_timestamp() from gone g where g.kind in ('projects', 'tasks', 'events') and exists (select 1 from public.teams e where e.id = g.team)
    on conflict (team, kind, id) do update set d = excluded.d, who = excluded.who, at = excluded.at;
  for t in select distinct g.team from gone g where g.kind in ('projects', 'tasks', 'events') loop
    delete from public.trash x using (select y.kind, y.id from public.trash y where y.team = t order by y.at desc offset 5000) z where x.team = t and x.kind = z.kind and x.id = z.id;
  end loop;
  return null;
end $$;
create trigger to_trash after delete on public.items referencing old table as gone for each statement execute function private.to_trash();
create function private.un_trash() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.trash x using fresh f where x.team = f.team and x.kind = f.kind and x.id = f.id; return null;
end $$;
create trigger un_trash after insert on public.items referencing new table as fresh for each statement execute function private.un_trash();
create function public.empty_trash(t uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.runs(t) then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from public.trash where team = t; delete from public.notes where team = t and gone is not null;
end $$;

-- El servidor anota quién creó cada proyecto. Uno recuperado sigue siendo de quien lo creó
create or replace function private.stamp() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  new.at := clock_timestamp();
  if current_setting('hermes.seed', true) = '1' then return new; end if;
  if tg_op = 'UPDATE' and (new.team, new.kind, new.id) is distinct from (old.team, old.kind, old.id) then raise exception 'fixed_key' using errcode = '22023'; end if;
  if new.kind = 'log' then new.d := new.d || jsonb_build_object('who', private.me_in(new.team), 'at', floor(extract(epoch from new.at) * 1000));
  elsif tg_op = 'INSERT' and (select count(*) from public.items i where i.team = new.team and i.kind = new.kind) >= 5000 and not exists (select 1 from public.items i where i.team = new.team and i.kind = new.kind and i.id = new.id) then raise exception 'too_many' using errcode = '22023'; end if;
  if new.kind = 'projects' then
    if tg_op = 'UPDATE' then o := old.d; else select x.d into o from public.trash x where x.team = new.team and x.kind = 'projects' and x.id = new.id; o := coalesce(o, jsonb_build_object('by', private.me_in(new.team))); end if;
    new.d := (new.d - 'by') || case when o->>'by' is null then '{}' else jsonb_build_object('by', o->'by') end;
  end if;
  return new;
end $$;
revoke all on function private.to_trash(), private.un_trash() from public, anon, authenticated;

/* ---- Borrar la cuenta ---- */
-- Los equipos que son de esta cuenta: los que tienen más gente hay que pasarlos o borrarlos antes; los otros se borran con ella
create function public.my_own() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'n', (select count(*) from public.members x where x.team = t.id),
    'pays', exists (select 1 from private.subs s where s.team = t.id and private.alive(s.status) and not s.cancel)) order by t.created_at), '[]')
  from public.members m join public.teams t on t.id = m.team where m.user_id = (select auth.uid()) and m.owner
$$;
-- Pide haber puesto la contraseña recién: una sesión que quedó abierta no alcanza
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); j jsonb := (select auth.jwt()); own uuid[];
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  if not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(j->'amr') = 'array' then j->'amr' else '[]' end) a where a->>'method' = 'password' and to_timestamp((a->>'timestamp')::bigint) > now() - interval '10 minutes') then raise exception 'ask_again' using errcode = '22023'; end if;
  select array_agg(team) into own from public.members where user_id = u and owner;
  perform 1 from public.teams where id = any (own) for update;   -- nadie puede sumarse mientras tanto
  if exists (select 1 from public.members where team = any (own) and user_id <> u) then raise exception 'has_teams' using errcode = '22023'; end if;
  delete from public.teams where id = any (own);
  delete from public.messages where room like 'd:%' and u::text in (split_part(room, ':', 2), split_part(room, ':', 3));
  delete from auth.users where id = u;
end $$;
revoke all on function public.my_teams(), public.set_role(uuid, uuid, text), public.give_team(uuid, uuid), public.empty_trash(uuid), public.my_own(), public.delete_account() from public, anon;
grant execute on function public.my_teams(), public.set_role(uuid, uuid, text), public.give_team(uuid, uuid), public.empty_trash(uuid), public.my_own(), public.delete_account() to authenticated;
