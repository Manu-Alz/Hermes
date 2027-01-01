-- Hermes: avisos de lo que vence, archivos en las tareas, enlace para clientes, calendario que se actualiza solo, plantillas propias y horas.

/* ---- Dos tipos nuevos de fila: plantillas (tpl) y tiempo anotado (time) ----
   Las horas no las ve quien entró solo a mirar. Cada persona anota las suyas; quien administra puede corregir las de cualquiera */
alter table public.items drop constraint items_kind_check;
alter table public.items add constraint items_kind_check check (kind in ('people', 'projects', 'tasks', 'log', 'events', 'tpl', 'time'));
alter policy "ver" on public.items using (private.me_in(team) is not null and (kind <> 'time' or private.can(team)));
alter policy "agregar" on public.items with check ((private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team) and (kind <> 'time' or d->>'who' = private.me_in(team) or private.runs(team)));
alter policy "cambiar" on public.items using (kind <> 'log' and (private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team) and (kind <> 'time' or d->>'who' = private.me_in(team) or private.runs(team)))
  with check (kind <> 'log' and (private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team) and (kind <> 'time' or d->>'who' = private.me_in(team) or private.runs(team)));
alter policy "borrar" on public.items using (private.can(team) and private.open(team) and case kind when 'log' then d->>'who' = private.me_in(team) when 'time' then d->>'who' = private.me_in(team) or private.runs(team)
  when 'people' then private.runs(team) and not private.has_account(team, id) when 'projects' then private.runs(team) or d->>'by' = private.me_in(team) else true end);

create or replace function private.stamp() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  new.at := clock_timestamp();
  if current_setting('hermes.seed', true) = '1' then return new; end if;
  if tg_op = 'UPDATE' and (new.team, new.kind, new.id) is distinct from (old.team, old.kind, old.id) then raise exception 'fixed_key' using errcode = '22023'; end if;
  if new.kind = 'log' then new.d := new.d || jsonb_build_object('who', private.me_in(new.team), 'at', floor(extract(epoch from new.at) * 1000));
  elsif tg_op = 'INSERT' and (select count(*) from public.items i where i.team = new.team and i.kind = new.kind) >= (case new.kind when 'time' then 20000 when 'tpl' then 60 else 5000 end)
    and not exists (select 1 from public.items i where i.team = new.team and i.kind = new.kind and i.id = new.id) then raise exception 'too_many' using errcode = '22023'; end if;
  if new.kind = 'projects' then
    if tg_op = 'UPDATE' then o := old.d; else select x.d into o from public.trash x where x.team = new.team and x.kind = 'projects' and x.id = new.id; o := coalesce(o, jsonb_build_object('by', private.me_in(new.team))); end if;
    new.d := (new.d - 'by') || case when o->>'by' is null then '{}' else jsonb_build_object('by', o->'by') end;
  end if;
  return new;
end $$;
-- En vivo pasa lo mismo que con el chat: si en el equipo hay alguien que solo mira, las horas salen por el canal donde no entra
create or replace function private.tell() returns trigger language plpgsql security definer set search_path = '' as $$
declare t uuid := coalesce(new.team, old.team); p text := 'team:';
begin
  if current_setting('hermes.seed', true) = '1' or (tg_table_name = 'items' and tg_op = 'DELETE' and private.dying(old.team)) then return null; end if;
  if tg_table_name = 'items' then if coalesce(new.kind, old.kind) = 'time' and exists (select 1 from public.members m where m.team = t and m.role = 'guest') then p := 'chat:'; end if; end if;
  perform realtime.broadcast_changes(p || t::text, tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end $$;

/* ---- Lo que vence ----
   Un aviso por día y por equipo, a la hora que elige cada persona (las 9 si no eligió; -1 es nunca), en la hora de su teléfono */
create table private.due_at (uid uuid primary key references auth.users on delete cascade, hour smallint not null check (hour between -1 and 23));
alter table private.due_at enable row level security;
revoke all on private.due_at from public, anon, authenticated;
create function public.due_hour(h integer default null) returns integer language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  if h is not null then insert into private.due_at (uid, hour) values (u, h) on conflict (uid) do update set hour = excluded.hour; end if;
  return coalesce((select hour from private.due_at where uid = u), 9);
end $$;
-- Avisa si algo vence hoy o venció ayer. Lo que viene atrasado de antes solo se cuenta: no se insiste todos los días con lo mismo
create function private.ring_due(ahora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare r record; any1 boolean := false; tag0 text;
begin
  for r in
    with z as (select distinct on (d.uid) d.uid, ahora at time zone d.tz l from private.devices d order by d.uid, d.at desc),
    w as (select z.uid, z.l::date - date '1970-01-01' hoy from z left join private.due_at a on a.uid = z.uid where extract(hour from z.l) = coalesce(a.hour, 9) and extract(minute from z.l) < 15),
    q as (select w.uid, w.hoy, m.team, i.id, i.d->>'title' t, x.e from w join public.members m on m.user_id = w.uid join public.items i on i.team = m.team and i.kind = 'tasks' and i.d->>'who' = m.person and i.d->>'st' not in ('done', 'idea')
      join public.items p on p.team = m.team and p.kind = 'projects' and p.id = i.d->>'p' and coalesce(p.d->>'arc', '') <> 'true'
      cross join lateral (select case when jsonb_typeof(i.d->'e') = 'number' then (i.d->>'e')::numeric end e) x where x.e <= w.hoy and private.open(m.team))
    select uid, team, hoy, count(*) filter (where e = hoy) n, count(*) filter (where e = hoy - 1) y, count(*) filter (where e < hoy - 1) o,
      jsonb_path_query_array(jsonb_agg(jsonb_build_object('i', id, 't', left(t, 120)) order by e desc, t), '$[0 to 2]') l from q group by uid, team, hoy having bool_or(e >= hoy - 1)
  loop
    tag0 := 'v:' || r.team || ':' || r.hoy; insert into private.rung (uid, tag) values (r.uid, tag0) on conflict do nothing; continue when not found;
    any1 := private.ring(r.uid, r.team, 'due', tag0, jsonb_build_object('n', r.n, 'y', r.y, 'o', r.o, 'l', r.l)) or any1;
  end loop;
  if any1 then perform private.nudge(); end if;
end $$;
select cron.schedule('hermes-vencimientos', '*/5 * * * *', 'select private.ring_due()');

/* ---- Archivos en las tareas ----
   Van al mismo lugar que los del chat, en <equipo>/t/<archivo>. La tarea guarda los datos en d.files. Los ve todo el equipo, también quien solo mira, porque ve las tareas */
create or replace function private.in_file(n text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if n is null or n !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(all|t|p:[A-Za-z0-9_-]{1,40}|d:[0-9a-f-]{36}:[0-9a-f-]{36})/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(\.t)?$' then return false; end if;
  if split_part(n, '/', 2) = 't' then return private.me_in(split_part(n, '/', 1)::uuid) is not null; end if;
  return private.in_room(split_part(n, '/', 1)::uuid, split_part(n, '/', 2));
end $$;
create or replace function private.can_put(n text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare t uuid; m jsonb := private.space();
begin
  if not private.in_file(n) then return false; end if; t := split_part(n, '/', 1)::uuid;
  return private.can(t) and private.open(t)
    and (select coalesce(sum((o.metadata->>'size')::bigint), 0) < (m->>'team')::bigint and count(*) < (m->>'count')::int from storage.objects o where o.bucket_id = 'chat' and o.name like t::text || '/%')
    and (select coalesce(sum((o.metadata->>'size')::bigint), 0) < (m->>'all')::bigint from storage.objects o where o.bucket_id = 'chat');
end $$;
create or replace function private.can_drop(n text) returns boolean language plpgsql stable security definer set search_path = '' as
$$ begin return private.in_file(n) and private.can(split_part(n, '/', 1)::uuid) and private.open(split_part(n, '/', 1)::uuid); end $$;
-- De una tarea sobra lo que ya no figura en ninguna, ni siquiera en la papelera. Un día de margen para poder deshacer
create or replace function public.loose_files() returns setof text language sql stable security definer set search_path = '' as $$
  with u as (select i.team::text || '/' || coalesce(f->>'id', '') k from public.items i cross join lateral jsonb_array_elements(case when jsonb_typeof(i.d->'files') = 'array' then i.d->'files' else '[]' end) f where i.kind = 'tasks' and i.d ? 'files'
    union select x.team::text || '/' || coalesce(f->>'id', '') from public.trash x cross join lateral jsonb_array_elements(case when jsonb_typeof(x.d->'files') = 'array' then x.d->'files' else '[]' end) f where x.kind = 'tasks' and x.d ? 'files')
  select o.name from storage.objects o where o.bucket_id = 'chat' and (not exists (select 1 from public.teams t where t.id::text = split_part(o.name, '/', 1))
    or o.created_at < now() - interval '1 day' and case when split_part(o.name, '/', 2) = 't' then split_part(o.name, '/', 1) || '/' || left(split_part(o.name, '/', 3), 36) not in (select u.k from u)
      else not exists (select 1 from public.messages m where m.team::text = split_part(o.name, '/', 1) and m.room = split_part(o.name, '/', 2) and m.x->'files' @> jsonb_build_array(jsonb_build_object('id', left(split_part(o.name, '/', 3), 36)))) end) limit 500
$$;

/* ---- Enlace para clientes ----
   Uno por proyecto. Quien lo tiene ve el avance sin cuenta: nombre, entrega y tareas. Nunca notas, comentarios, archivos, horas, etiquetas ni ideas.
   Las fechas de cada tarea y quién la hace se muestran solo si el equipo lo elige */
create table private.shares (
  team uuid not null references public.teams on delete cascade,
  project text not null,
  k text not null unique default replace(gen_random_uuid()::text, '-', ''),
  who boolean not null default false,
  dates boolean not null default true,
  seen timestamptz,
  at timestamptz not null default now(),
  primary key (team, project)
);
alter table private.shares enable row level security;
revoke all on private.shares from public, anon, authenticated;
-- Sin "o" contesta cómo está; con {"on": true} lo prende o cambia qué muestra; con {"on": false} lo apaga, y ese enlace no vuelve a servir
create function public.share(t uuid, p text, o jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not private.can(t) then raise exception 'no_access' using errcode = '42501'; end if;
  if (o->>'on')::boolean then
    if not private.open(t) or not exists (select 1 from public.items i where i.team = t and i.kind = 'projects' and i.id = p) then raise exception 'no_project' using errcode = '22023'; end if;
    insert into private.shares as s (team, project, who, dates) values (t, p, coalesce((o->>'who')::boolean, false), coalesce((o->>'dates')::boolean, true)) on conflict (team, project) do update set who = excluded.who, dates = excluded.dates;
  elsif o is not null then delete from private.shares s where s.team = t and s.project = p; end if;
  return (select jsonb_build_object('k', s.k, 'who', s.who, 'dates', s.dates, 'seen', s.seen) from private.shares s where s.team = t and s.project = p);
end $$;
-- Lo que ve el cliente. "quiet" es para cuando se actualiza sola o la mira el propio equipo: no cuenta como visita
create function public.share_view(key text, quiet boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s private.shares;
begin
  if key is null or key !~ '^[0-9a-f]{32}$' then return null; end if;
  select * into s from private.shares x where x.k = key; if not found then return null; end if;
  if not quiet and (s.seen is null or s.seen < now() - interval '5 minutes') then update private.shares x set seen = now() where x.k = key; end if;
  return (select jsonb_build_object('name', p.d->>'name', 'due', p.d->'due', 'team', (select e.name from public.teams e where e.id = s.team), 'dates', s.dates,
    'at', (select max(i.at) from public.items i where i.team = s.team and (i.kind = 'tasks' and i.d->>'p' = s.project or i.kind = 'projects' and i.id = s.project)),
    'tasks', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('t', i.d->>'title', 'st', i.d->>'st', 's', case when s.dates then i.d->'s' end, 'e', case when s.dates then i.d->'e' end, 'd', case when s.dates then i.d->'d' end, 'w', case when s.who then private.name_in(s.team, i.d->>'who') end)))
      from public.items i where i.team = s.team and i.kind = 'tasks' and i.d->>'p' = s.project and i.d->>'st' <> 'idea'), '[]')) from public.items p where p.team = s.team and p.kind = 'projects' and p.id = s.project);
end $$;

/* ---- Calendario que se actualiza solo ----
   Una dirección secreta por persona y equipo. Google, Apple y Outlook la leen cada tanto; la contesta la función "calendario". Si la persona sale del equipo, deja de andar */
create table private.feeds (
  uid uuid not null references auth.users on delete cascade,
  team uuid not null references public.teams on delete cascade,
  k text not null unique default replace(gen_random_uuid()::text, '-', ''),
  whole boolean not null default false,   -- falso: solo lo mío · verdadero: lo de todo el equipo
  lang text not null default 'es' check (lang in ('es', 'en')),
  tz text not null default 'UTC',
  primary key (uid, team)
);
create index feeds_team on private.feeds (team);
alter table private.feeds enable row level security;
revoke all on private.feeds from public, anon, authenticated;
create function public.feed(t uuid, o jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); z text := o->>'tz';
begin
  if private.me_in(t) is null then raise exception 'no_access' using errcode = '42501'; end if;
  if (o->>'on')::boolean then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = z) then z := 'UTC'; end if;
    insert into private.feeds as f (uid, team, whole, lang, tz) values (u, t, coalesce((o->>'whole')::boolean, false), case when o->>'lang' = 'en' then 'en' else 'es' end, z) on conflict (uid, team) do update set whole = excluded.whole, lang = excluded.lang, tz = excluded.tz;
  elsif o is not null then delete from private.feeds f where f.uid = u and f.team = t; end if;
  return (select jsonb_build_object('k', f.k, 'whole', f.whole) from private.feeds f where f.uid = u and f.team = t);
end $$;
-- Las reuniones que se repiten salen ya desplegadas: desde hace un mes hasta dentro de seis, siempre a la misma hora local
create function public.feed_read(key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare f private.feeds; p text;
begin
  select * into f from private.feeds x where x.k = key; if not found then return null; end if;
  select m.person into p from public.members m where m.team = f.team and m.user_id = f.uid; if p is null then return null; end if;
  return jsonb_build_object('name', (select e.name from public.teams e where e.id = f.team), 'lang', f.lang,
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('i', i.id, 't', i.d->>'title', 'e', i.d->'e', 'p', j.d->>'name', 'w', private.name_in(f.team, i.d->>'who')) order by i.id) from public.items i join public.items j on j.team = i.team and j.kind = 'projects' and j.id = i.d->>'p' and coalesce(j.d->>'arc', '') <> 'true'
      where i.team = f.team and i.kind = 'tasks' and (f.whole or i.d->>'who' = p) and jsonb_typeof(i.d->'e') = 'number' and i.d->>'st' not in ('done', 'idea')), '[]'),
    'due', coalesce((select jsonb_agg(jsonb_build_object('i', j.id, 't', j.d->>'name', 'e', j.d->'due') order by j.id) from public.items j where j.team = f.team and j.kind = 'projects' and jsonb_typeof(j.d->'due') = 'number' and coalesce(j.d->>'arc', '') <> 'true'), '[]'),
    'meets', coalesce((select jsonb_agg(jsonb_build_object('i', q.id, 't', q.d->>'title', 's', floor(extract(epoch from q.l at time zone f.tz) * 1000), 'n', q.d->'len', 'u', q.d->>'url', 'w', (select string_agg(private.name_in(f.team, y), ', ') from jsonb_array_elements_text(q.d->'who') y)) order by q.l, q.id) from (
      select e.id, e.d, l0 + make_interval(days => k * greatest(step, 1)) l from (select e.id, e.d, to_timestamp((e.d->>'at')::double precision / 1000) at time zone f.tz l0, case e.d->>'rep' when 'w' then 7 when '2w' then 14 else 0 end step
        from public.items e where e.team = f.team and e.kind = 'events' and jsonb_typeof(e.d->'at') = 'number' and jsonb_typeof(e.d->'who') = 'array' and (f.whole or e.d->'who' ? p and not coalesce(e.d->'no', '[]') ? p)) e
      cross join lateral generate_series(case when step = 0 then 0 else greatest(0, ceil(extract(epoch from now() - interval '30 days' - l0 at time zone f.tz) / 86400 / step))::integer end, case when step = 0 then 0 else floor(extract(epoch from now() + interval '180 days' - l0 at time zone f.tz) / 86400 / step)::integer end) k) q
      where q.l > (now() - interval '30 days') at time zone f.tz and not coalesce(q.d->'skip', '[]') @> to_jsonb(q.l::date - date '1970-01-01')), '[]'));
end $$;
create or replace function private.rotate() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.teams set invite = replace(gen_random_uuid()::text, '-', ''), look = replace(gen_random_uuid()::text, '-', '') where id = old.team;
  delete from private.feeds where uid = old.user_id and team = old.team; return null;
end $$;

/* ---- Borrar la cuenta, también si se entra con Google ----
   Pide haber entrado recién: con la contraseña o con Google */
create or replace function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); j jsonb := (select auth.jwt()); own uuid[];
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  if not exists (select 1 from jsonb_array_elements(case when jsonb_typeof(j->'amr') = 'array' then j->'amr' else '[]' end) a where a->>'method' in ('password', 'oauth') and to_timestamp((a->>'timestamp')::bigint) > now() - interval '10 minutes') then raise exception 'ask_again' using errcode = '22023'; end if;
  select array_agg(team) into own from public.members where user_id = u and owner;
  perform 1 from public.teams where id = any (own) for update;   -- nadie puede sumarse mientras tanto
  if exists (select 1 from public.members where team = any (own) and user_id <> u) then raise exception 'has_teams' using errcode = '22023'; end if;
  delete from public.teams where id = any (own);
  delete from public.messages where room like 'd:%' and u::text in (split_part(room, ':', 2), split_part(room, ':', 3));
  delete from auth.users where id = u;
end $$;

revoke all on function private.ring_due(timestamptz) from public, anon, authenticated;
revoke all on function public.due_hour(integer), public.share(uuid, text, jsonb), public.share_view(text, boolean), public.feed(uuid, jsonb), public.feed_read(text) from public, anon, authenticated;
grant execute on function public.due_hour(integer), public.share(uuid, text, jsonb), public.feed(uuid, jsonb) to authenticated;
grant execute on function public.share_view(text, boolean) to anon, authenticated;
grant execute on function public.feed_read(text) to service_role;
