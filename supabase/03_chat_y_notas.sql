-- Hermes: chat, notas en vivo y reuniones.
-- El chat y las notas no van en items: tienen mucha más historia y se piden de a poco.

-- Las reuniones sí son una fila más de items
alter table public.items drop constraint items_kind_check;
alter table public.items add constraint items_kind_check check (kind in ('people', 'projects', 'tasks', 'log', 'events'));

/* ---- Chat ----
   room: 'all' es todo el equipo, 'p:<proyecto>' el de un proyecto y 'd:<cuenta>:<cuenta>' una charla entre dos.
   Las charlas van por cuenta y no por persona: si alguien deja el equipo y otro ocupa su nombre, no ve lo que se escribió antes */
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  team uuid not null references public.teams on delete cascade,
  room text not null check (room ~ '^(all|p:[^:]{1,40}|d:[0-9a-f-]{36}:[0-9a-f-]{36})$'),
  uid uuid references auth.users on delete set null,
  who text not null default '',
  body text not null check (char_length(body) between 1 and 4000),
  x jsonb not null default '{}' check (jsonb_typeof(x) = 'object' and octet_length(x::text) < 4000),   -- respuesta, votación
  marks jsonb not null default '{}',                                                                   -- reacciones y votos: {"👍": ["persona"]}
  pin boolean not null default false,
  edited boolean not null default false,
  at timestamptz not null default now()
);
create index messages_room on public.messages (team, room, at desc);
create index messages_uid on public.messages (uid, at desc);
create table public.reads (
  team uuid not null references public.teams on delete cascade,
  room text not null,
  uid uuid not null references auth.users on delete cascade,
  at timestamptz not null default now(),
  primary key (team, room, uid)
);
create index reads_uid on public.reads (uid);

create function private.in_room(t uuid, r text) returns boolean language sql stable security definer set search_path = '' as
$$ select private.me_in(t) is not null and (r not like 'd:%' or (select auth.uid())::text in (split_part(r, ':', 2), split_part(r, ':', 3))) $$;
revoke all on function private.in_room(uuid, text) from public, anon;
grant execute on function private.in_room(uuid, text) to authenticated;

alter table public.messages enable row level security;
alter table public.reads enable row level security;
revoke all on public.messages, public.reads from anon, authenticated;
grant select, delete, insert (id, team, room, body, x), update (body) on public.messages to authenticated;
grant select on public.reads to authenticated;
create policy "leer el chat" on public.messages for select to authenticated using (private.in_room(team, room));
create policy "escribir" on public.messages for insert to authenticated with check (private.in_room(team, room) and private.open(team));
create policy "corregir lo propio" on public.messages for update to authenticated using (uid = (select auth.uid()) and private.in_room(team, room) and private.open(team)) with check (uid = (select auth.uid()));
create policy "borrar lo propio" on public.messages for delete to authenticated using (uid = (select auth.uid()) and private.in_room(team, room) and private.open(team));
create policy "ver hasta dónde leyó cada uno" on public.reads for select to authenticated using (private.in_room(team, room));

-- El servidor firma y pone la hora. Nadie escribe en nombre de otro ni a alguien de afuera
create function private.stamp_msg() returns trigger language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); a text; b text;
begin
  if tg_op = 'UPDATE' then new.edited := old.edited or new.body is distinct from old.body; return new; end if;
  if new.room like 'd:%' then
    a := split_part(new.room, ':', 2); b := split_part(new.room, ':', 3);
    if a collate "C" >= b collate "C" or (select count(*) from public.members where team = new.team and user_id::text in (a, b)) <> 2 then raise exception 'bad_room' using errcode = '22023'; end if;
  end if;
  if (select count(*) from public.messages where uid = u and at > now() - interval '10 seconds') >= 20 then raise exception 'too_many' using errcode = '22023'; end if;
  new.uid := u; new.who := coalesce(private.me_in(new.team), ''); new.at := clock_timestamp(); new.marks := '{}'; new.pin := false; new.edited := false;
  return new;
end $$;
create trigger stamp_msg before insert or update on public.messages for each row execute function private.stamp_msg();

-- Los avisos: los del equipo van a su canal, y los de una charla entre dos, al canal de cada uno
create function private.tell_room() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end; p jsonb;
begin
  if pg_trigger_depth() > 1 then return null; end if;   -- se está borrando el equipo entero
  if tg_op = 'DELETE' then r := r - 'body' - 'x' - 'marks'; end if;
  p := jsonb_build_object('table', tg_table_name, 'operation', tg_op, 'record', r);
  if r->>'room' like 'd:%' then
    perform realtime.send(p, 'CHAT', 'user:' || split_part(r->>'room', ':', 2), true); perform realtime.send(p, 'CHAT', 'user:' || split_part(r->>'room', ':', 3), true);
  else perform realtime.send(p, 'CHAT', 'team:' || (r->>'team'), true); end if;
  return null;
end $$;
create trigger tell_room after insert or update or delete on public.messages for each row execute function private.tell_room();
create trigger tell_room after insert or update on public.reads for each row execute function private.tell_room();
revoke all on function private.stamp_msg(), private.tell_room() from public, anon, authenticated;

-- Reaccionar o votar: prende y apaga la marca propia. En una votación (claves 0 a 9) se elige una sola
create function public.chat_mark(m uuid, k text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.messages; me text; had boolean; j jsonb;
begin
  select * into r from public.messages where id = m for update;
  if not found or not private.in_room(r.team, r.room) or not private.open(r.team) then raise exception 'no_access' using errcode = '42501'; end if;
  if char_length(k) not between 1 and 8 then raise exception 'bad_key' using errcode = '22023'; end if;
  me := private.me_in(r.team); had := coalesce(r.marks->k, '[]') ? me; j := r.marks;
  if r.x ? 'poll' and k ~ '^[0-9]$' then select coalesce(jsonb_object_agg(e.key, case when e.key ~ '^[0-9]$' then e.value - me else e.value end), '{}') into j from jsonb_each(r.marks) e;
  else j := jsonb_set(j, array[k], coalesce(j->k, '[]') - me); end if;
  if not had then j := jsonb_set(j, array[k], coalesce(j->k, '[]') || to_jsonb(me)); end if;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}') into j from jsonb_each(j) e where e.value <> '[]';
  if (select count(*) from jsonb_object_keys(j)) > 24 then raise exception 'too_many' using errcode = '22023'; end if;
  update public.messages set marks = j where id = m;
end $$;
create function public.chat_pin(m uuid, si boolean) returns void language plpgsql security definer set search_path = '' as $$
declare r public.messages;
begin
  select * into r from public.messages where id = m;
  if not found or not private.in_room(r.team, r.room) or not private.open(r.team) then raise exception 'no_access' using errcode = '42501'; end if;
  update public.messages set pin = si where id = m and pin <> si;
end $$;
create function public.chat_read(t uuid, r text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.in_room(t, r) or r !~ '^(all|p:[^:]{1,40}|d:[0-9a-f-]{36}:[0-9a-f-]{36})$' then raise exception 'no_access' using errcode = '42501'; end if;
  insert into public.reads (team, room, uid, at) values (t, r, (select auth.uid()), clock_timestamp()) on conflict (team, room, uid) do update set at = excluded.at;
end $$;
-- Todo lo que hace falta para dibujar la lista de charlas: lo último, lo que falta leer y hasta dónde leyó cada uno
create function public.chat_state(t uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select m.user_id u, m.person p, m.joined_at j, '@' || lower(coalesce((select i.d->>'name' from public.items i where i.team = t and i.kind = 'people' and i.id = m.person), chr(1))) n from public.members m where m.team = t and m.user_id = (select auth.uid())),
  salas as (
    select 'all' r from yo union all select 'p:' || i.id from public.items i, yo where i.team = t and i.kind = 'projects'
    union all select 'd:' || least(m.user_id::text collate "C", yo.u::text collate "C") || ':' || greatest(m.user_id::text collate "C", yo.u::text collate "C") from public.members m, yo where m.team = t and m.user_id <> yo.u)
  select jsonb_build_object(
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('room', s.r, 'last', l.o, 'n', f.n, 'me', f.me)) from salas s cross join yo
      cross join lateral (select to_jsonb(q) o from (select m.id, m.who, m.uid, left(m.body, 160) body, m.at from public.messages m where m.team = t and m.room = s.r order by m.at desc limit 1) q) l
      cross join lateral (select count(*) n, count(*) filter (where position(yo.n in lower(z.body)) > 0 or z.body ~* '@(todos|everyone)\y') me from (
        select m.body from public.messages m where m.team = t and m.room = s.r and m.uid is distinct from yo.u and m.at > coalesce((select x.at from public.reads x where x.team = t and x.room = s.r and x.uid = yo.u), yo.j) order by m.at desc limit 100) z) f), '[]'),
    'reads', coalesce((select jsonb_agg(jsonb_build_object('room', x.room, 'uid', x.uid, 'at', x.at)) from public.reads x where x.team = t and private.in_room(t, x.room)), '[]'))
  from yo
$$;

/* ---- Notas en vivo ----
   ops es el texto en el formato de Quill (Delta). Cada guardado dice sobre qué versión se escribió: si otra persona guardó antes,
   no se pisa nada, se devuelve lo que hay y la app acomoda los cambios propios arriba (app/notes.js) */
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  team uuid not null references public.teams on delete cascade,
  p text check (char_length(p) <= 40),
  title text not null default '' check (char_length(title) <= 200),
  ops jsonb not null default '[]' check (jsonb_typeof(ops) = 'array' and octet_length(ops::text) < 400000),
  txt text not null default '' check (char_length(txt) <= 20000),
  pre text generated always as (left(txt, 200)) stored,
  rev integer not null default 0,
  toks text[] not null default '{}',   -- los últimos guardados, para no repetir uno si se cortó la conexión justo después
  who text not null default '',
  pin boolean not null default false,
  gone timestamptz,                    -- en la papelera. Se borra del todo a los 30 días
  c timestamptz not null default now(),
  at timestamptz not null default now()
);
create index notes_team on public.notes (team, at desc);
create table public.note_past (
  note uuid not null references public.notes on delete cascade,
  rev integer not null,
  ops jsonb not null,
  who text not null,
  at timestamptz not null,
  primary key (note, rev)
);
alter table public.notes enable row level security;
alter table public.note_past enable row level security;
revoke all on public.notes, public.note_past from anon, authenticated;
grant select, insert (id, team, p, title, ops, txt), update (p, title, pin, gone) on public.notes to authenticated;
grant select on public.note_past to authenticated;
create policy "leer las notas" on public.notes for select to authenticated using (private.me_in(team) is not null);
create policy "crear una nota" on public.notes for insert to authenticated with check (private.me_in(team) is not null and private.open(team));
create policy "cambiar sus datos" on public.notes for update to authenticated using (private.me_in(team) is not null and private.open(team)) with check (private.me_in(team) is not null and private.open(team));
create policy "ver versiones anteriores" on public.note_past for select to authenticated using (exists (select 1 from public.notes n where n.id = note));

create function private.stamp_note() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    delete from public.notes where team = new.team and gone < now() - interval '30 days';
    if (select count(*) from public.notes where team = new.team) >= 2000 then raise exception 'too_many' using errcode = '22023'; end if;
    new.rev := 0; new.toks := '{}'; new.pin := false; new.gone := null; new.c := clock_timestamp(); new.at := new.c; new.who := coalesce(private.me_in(new.team), '');
  else
    if new.title is distinct from old.title then new.at := clock_timestamp(); new.who := coalesce(private.me_in(new.team), old.who); end if;
    if new.gone is not null and old.gone is null then new.gone := clock_timestamp(); end if;
  end if;
  return new;
end $$;
create trigger stamp_note before insert or update on public.notes for each row execute function private.stamp_note();
create function private.tell_note() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 or (tg_op = 'UPDATE' and new.rev <> old.rev) then return null; end if;   -- el texto lo avisa note_save
  perform realtime.send(jsonb_build_object('table', 'notes', 'operation', tg_op, 'record', to_jsonb(coalesce(new, old)) - 'ops' - 'txt' - 'toks'), 'NOTE', 'team:' || coalesce(new.team, old.team)::text, true);
  return null;
end $$;
create trigger tell_note after insert or update or delete on public.notes for each row execute function private.tell_note();
revoke all on function private.stamp_note(), private.tell_note() from public, anon, authenticated;

-- Guardar el texto. change es lo que cambió, para que a los demás les llegue letra por letra
create function public.note_save(n uuid, base integer, doc jsonb, plain text, change jsonb, tok text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.notes; me text;
begin
  select * into r from public.notes where id = n for update;
  me := private.me_in(r.team);
  if me is null or r.gone is not null or not private.open(r.team) then raise exception 'no_access' using errcode = '42501'; end if;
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
revoke all on function public.chat_mark(uuid, text), public.chat_pin(uuid, boolean), public.chat_read(uuid, text), public.chat_state(uuid), public.note_save(uuid, integer, jsonb, text, jsonb, text) from public, anon;
grant execute on function public.chat_mark(uuid, text), public.chat_pin(uuid, boolean), public.chat_read(uuid, text), public.chat_state(uuid), public.note_save(uuid, integer, jsonb, text, jsonb, text) to authenticated;

/* ---- Canales en vivo ----
   team:<equipo> lo escribe solo el servidor · user:<cuenta> es el de cada uno, para las charlas entre dos
   live:<equipo> es para lo que no se guarda: quién está escribiendo y dónde tiene el cursor */
create or replace function private.in_topic() returns boolean language sql stable security definer set search_path = '' as
$$ select (select realtime.topic()) = 'user:' || (select auth.uid())::text or exists (select 1 from public.members where user_id = (select auth.uid()) and (select realtime.topic()) in ('team:' || team::text, 'live:' || team::text)) $$;
create policy "mostrar que escribo" on realtime.messages for insert to authenticated with check (extension = 'broadcast' and (select realtime.topic()) like 'live:%' and (select private.in_topic()));
