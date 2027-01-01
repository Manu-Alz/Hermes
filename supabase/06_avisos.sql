-- Hermes: avisos en el celular y la computadora aunque la app esté cerrada.
-- La base decide a quién le toca y lo deja en private.outbox; la función "avisos" lo manda. Si algo falla acá, el mensaje o la tarea se guardan igual.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table private.push (
  uno boolean primary key default true check (uno),
  publica text, privada text,   -- las crea la función la primera vez. Con esto Apple, Google y Mozilla saben que el aviso es de Hermes
  llave text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')   -- para que la limpieza diaria pueda llamar a la función "archivos"
);
insert into private.push default values;
-- Un renglón por teléfono o computadora con los avisos prendidos
create table private.devices (
  endpoint text primary key check (char_length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'),
  uid uuid not null references auth.users on delete cascade,
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 16 and 40),
  lang text not null default 'es' check (lang in ('es', 'en')),
  tz text not null default 'UTC',
  at timestamptz not null default now()
);
create index devices_uid on private.devices (uid);
create table private.outbox (
  id bigint generated always as identity primary key,
  uid uuid not null references auth.users on delete cascade,
  team uuid not null references public.teams on delete cascade,
  k text not null, tag text not null, x jsonb not null,
  at timestamptz not null default clock_timestamp(),
  unique (uid, tag)
);
create index outbox_team on private.outbox (team);
-- Las reuniones que ya sonaron
create table private.rung (uid uuid not null references auth.users on delete cascade, tag text not null, at timestamptz not null default now(), primary key (uid, tag));
alter table private.push enable row level security;
alter table private.devices enable row level security;
alter table private.outbox enable row level security;
alter table private.rung enable row level security;
revoke all on private.push, private.devices, private.outbox, private.rung from public, anon, authenticated;

/* ---- Prender y apagar en este dispositivo ---- */
create function public.push_key() returns text language sql stable security definer set search_path = '' as $$ select publica from private.push where (select auth.uid()) is not null $$;
create function public.push_on(e text, p text, a text, l text, z text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); tz0 text := case when exists (select 1 from pg_catalog.pg_timezone_names where name = z) then z else 'UTC' end;
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  insert into private.devices (endpoint, uid, p256dh, auth, lang, tz) values (e, u, p, a, case when l = 'en' then 'en' else 'es' end, tz0)
    on conflict (endpoint) do update set uid = excluded.uid, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, tz = excluded.tz, at = now();
  delete from private.devices where uid = u and endpoint not in (select d.endpoint from private.devices d where d.uid = u order by d.at desc limit 10);
end $$;
create function public.push_off(e text) returns void language sql security definer set search_path = '' as $$ delete from private.devices where endpoint = e and uid = (select auth.uid()) $$;

/* ---- A quién le toca ---- */
create function private.ring(u uuid, t uuid, kind text, tag0 text, data jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into private.outbox (uid, team, k, tag, x) select u, t, kind, tag0, data where exists (select 1 from private.devices where uid = u) on conflict do nothing;
  return found;
end $$;
create function private.nudge() returns void language plpgsql security definer set search_path = '' as $$
begin perform net.http_post(url := 'https://zghanhhazufuiteduavw.supabase.co/functions/v1/avisos', body := '{}'::jsonb, timeout_milliseconds := 20000); end $$;
create function private.name_in(t uuid, p text) returns text language sql stable security definer set search_path = '' as
$$ select d->>'name' from public.items where team = t and kind = 'people' and id = p $$;

-- Chat: lo de a dos y las menciones, igual que dentro de la app
create function private.ring_msg() returns trigger language plpgsql security definer set search_path = '' as $$
declare m record; any1 boolean := false; d jsonb;
begin
  d := jsonb_build_object('w', private.name_in(new.team, new.who), 'b', left(new.body, 400), 'room', new.room, 'f', jsonb_array_length(case when jsonb_typeof(new.x->'files') = 'array' then new.x->'files' else '[]' end),
    'p', (select i.d->>'name' from public.items i where i.team = new.team and i.kind = 'projects' and new.room = 'p:' || i.id));
  for m in select b.user_id, private.name_in(new.team, b.person) n from public.members b where b.team = new.team and b.role <> 'guest' and b.user_id is distinct from new.uid loop
    if new.room like 'd:%' then continue when m.user_id::text not in (split_part(new.room, ':', 2), split_part(new.room, ':', 3));
    else continue when not (new.body ~* '@(todos|everyone)\y' or position('@' || lower(coalesce(m.n, chr(1))) in lower(new.body)) > 0); end if;
    any1 := private.ring(m.user_id, new.team, case when new.room like 'd:%' then 'dm' else 'at' end, 'm:' || new.id, d) or any1;
  end loop;
  if any1 then perform private.nudge(); end if; return null;
exception when others then raise warning 'ring_msg: %', sqlerrm; return null;
end $$;
create trigger ring_msg after insert on public.messages for each row execute function private.ring_msg();

-- Movimientos: lo que otra persona hizo con una tarea mía, un comentario que me nombra o una reunión que me suma (como forMe, en app/today.js)
create function private.ring_log() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; any1 boolean := false;
begin
  if current_setting('hermes.seed', true) = '1' then return null; end if;
  for r in select f.team, f.id, f.d, m.user_id from fresh f join public.members m on m.team = f.team and m.person <> f.d->>'who'
      left join public.items t on t.team = f.team and t.kind = 'tasks' and t.id = f.d->>'id2' left join public.items e on e.team = f.team and e.kind = 'events' and e.id = f.d->>'id2'
    where f.kind = 'log' and case f.d->>'k' when 'com' then t.d->>'who' = m.person or position('@' || lower(coalesce(private.name_in(f.team, m.person), chr(1))) in lower(f.d->>'b')) > 0
      when 'meet' then e.d->'who' ? m.person else f.d->>'k' in ('st', 'date', 'who', 'add') and t.d->>'who' = m.person end loop
    any1 := private.ring(r.user_id, r.team, r.d->>'k', 'g:' || r.id, jsonb_build_object('w', private.name_in(r.team, r.d->>'who'), 't', r.d->>'t', 'i', r.d->>'id2', 'b', left(r.d->>'b', 400), 'a', r.d->'a')) or any1;
  end loop;
  if any1 then perform private.nudge(); end if; return null;
exception when others then raise warning 'ring_log: %', sqlerrm; return null;
end $$;
create trigger ring_log after insert on public.items referencing new table as fresh for each statement execute function private.ring_log();

-- Reuniones: diez minutos antes, en la hora de cada teléfono. Las que se repiten caen a la misma hora local, como en app/meet.js
create function private.ring_meets() returns void language plpgsql security definer set search_path = '' as $$
declare r record; any1 boolean := exists (select 1 from private.outbox where at < now() - interval '20 seconds');   -- lo que quedó sin mandar se vuelve a intentar
begin
  for r in
    with z as (select distinct d.uid, d.tz, m.team, m.person from private.devices d join public.members m on m.user_id = d.uid),
    o as (select z.uid, z.tz, e.team, e.id, e.d, to_timestamp((e.d->>'at')::double precision / 1000) at time zone z.tz l0, now() at time zone z.tz l1, case e.d->>'rep' when 'w' then 7 when '2w' then 14 else 0 end step
      from z join public.items e on e.team = z.team and e.kind = 'events' and e.d->'who' ? z.person and not coalesce(e.d->'no', '[]') ? z.person and jsonb_typeof(e.d->'at') = 'number'),
    n as (select o.*, l0 + make_interval(days => case when step = 0 then 0 else greatest(0, ceil(extract(epoch from l1 - l0) / 86400 / step))::integer * step end) l2 from o)
    select distinct on (uid, team, id) uid, team, id, d, l2 at time zone tz s from n
      where l2 at time zone tz > now() and l2 at time zone tz <= now() + interval '10 minutes' and not coalesce(d->'skip', '[]') @> to_jsonb(l2::date - date '1970-01-01')
  loop
    insert into private.rung (uid, tag) values (r.uid, 'e:' || r.id || ':' || extract(epoch from r.s)::bigint) on conflict do nothing; continue when not found;
    any1 := private.ring(r.uid, r.team, 'soon', 'e:' || r.id || ':' || extract(epoch from r.s)::bigint, jsonb_build_object('t', r.d->>'title', 'i', r.id, 's', floor(extract(epoch from r.s) * 1000))) or any1;
  end loop;
  if any1 then perform private.nudge(); end if;
end $$;

/* ---- Limpieza diaria: papelera, notas borradas hace más de 30 días, archivos sueltos y registros viejos ---- */
create function private.sweep() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.trash where at < now() - interval '30 days'; delete from public.notes where gone < now() - interval '30 days';
  delete from private.rung where at < now() - interval '2 days'; delete from private.outbox where at < now() - interval '1 day'; delete from cron.job_run_details where end_time < now() - interval '2 days';
  perform net.http_post(url := 'https://zghanhhazufuiteduavw.supabase.co/functions/v1/archivos', body := jsonb_build_object('llave', (select llave from private.push)), timeout_milliseconds := 30000);
end $$;
select cron.schedule('hermes-reuniones', '* * * * *', 'select private.ring_meets()');
select cron.schedule('hermes-limpieza', '20 7 * * *', 'select private.sweep()');

/* ---- De acá para abajo, solo para las funciones del servidor ---- */
create function public.push_keys(p text, q text) returns text language plpgsql security definer set search_path = '' as $$
begin update private.push set publica = p, privada = q where publica is null; return (select publica from private.push); end $$;
-- Lo que hay para mandar, ya repartido por dispositivo. Un mensaje que se leyó mientras tanto no se avisa
create function public.push_take() returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  with g as (delete from private.outbox where id in (select id from private.outbox where at < now() - interval '3 seconds' order by id limit 500 for update skip locked) returning *),
  v as (select g.* from g where g.at > now() - interval '30 minutes' and not (g.k in ('dm', 'at') and exists (select 1 from public.reads s where s.team = g.team and s.room = g.x->>'room' and s.uid = g.uid and s.at >= g.at)))
  select jsonb_agg(jsonb_build_object('e', d.endpoint, 'p', d.p256dh, 'a', d.auth, 'l', d.lang, 'z', d.tz, 'n', q.n)) into r
    from (select v.uid, jsonb_agg(jsonb_build_object('k', v.k, 'tag', v.tag, 'team', v.team, 'x', v.x, 'tn', case when (select count(*) from public.members m where m.user_id = v.uid) > 1 then (select t.name from public.teams t where t.id = v.team) end) order by v.id) n from v group by v.uid) q
    join private.devices d on d.uid = q.uid;
  return jsonb_build_object('pub', (select publica from private.push), 'priv', (select privada from private.push), 'to', coalesce(r, '[]'));
end $$;
create function public.push_gone(l text[]) returns void language sql security definer set search_path = '' as $$ delete from private.devices where endpoint = any (l) $$;
create function public.llave_ok(k text) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from private.push where llave = k) $$;

revoke all on function private.ring(uuid, uuid, text, text, jsonb), private.nudge(), private.name_in(uuid, text), private.ring_msg(), private.ring_log(), private.ring_meets(), private.sweep() from public, anon, authenticated;
revoke all on function public.push_key(), public.push_on(text, text, text, text, text), public.push_off(text), public.push_keys(text, text), public.push_take(), public.push_gone(text[]), public.llave_ok(text) from public, anon, authenticated;
grant execute on function public.push_key(), public.push_on(text, text, text, text, text), public.push_off(text) to authenticated;
grant execute on function public.push_keys(text, text), public.push_take(), public.push_gone(text[]), public.llave_ok(text) to service_role;
