-- Hermes: columnas propias en el tablero, varias personas por tarea y aviso de errores.

/* ---- Columnas del tablero (cols) ----
   Una fila por columna: {id, name, k, o}. Sin filas, el tablero tiene las cinco de siempre. Solo las cambia quien administra */
alter table public.items drop constraint items_kind_check;
alter table public.items add constraint items_kind_check check (kind in ('people', 'projects', 'tasks', 'log', 'events', 'tpl', 'time', 'cols'));
alter policy "agregar" on public.items with check ((private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team) and (kind <> 'time' or d->>'who' = private.me_in(team) or private.runs(team)) and (kind <> 'cols' or private.runs(team)));
alter policy "cambiar" on public.items using (kind <> 'log' and (private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team) and (kind <> 'time' or d->>'who' = private.me_in(team) or private.runs(team)) and (kind <> 'cols' or private.runs(team)))
  with check (kind <> 'log' and (private.can(team) or kind = 'people' and id = private.me_in(team)) and private.open(team) and (kind <> 'time' or d->>'who' = private.me_in(team) or private.runs(team)) and (kind <> 'cols' or private.runs(team)));
alter policy "borrar" on public.items using (private.can(team) and private.open(team) and case kind when 'log' then d->>'who' = private.me_in(team) when 'time' then d->>'who' = private.me_in(team) or private.runs(team)
  when 'people' then private.runs(team) and not private.has_account(team, id) when 'projects' then private.runs(team) or d->>'by' = private.me_in(team) when 'cols' then private.runs(team) else true end);

create or replace function private.stamp() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  new.at := clock_timestamp();
  if current_setting('hermes.seed', true) = '1' then return new; end if;
  if tg_op = 'UPDATE' and (new.team, new.kind, new.id) is distinct from (old.team, old.kind, old.id) then raise exception 'fixed_key' using errcode = '22023'; end if;
  if new.kind = 'log' then new.d := new.d || jsonb_build_object('who', private.me_in(new.team), 'at', floor(extract(epoch from new.at) * 1000));
  elsif tg_op = 'INSERT' and (select count(*) from public.items i where i.team = new.team and i.kind = new.kind) >= (case new.kind when 'time' then 20000 when 'tpl' then 60 when 'cols' then 40 else 5000 end)
    and not exists (select 1 from public.items i where i.team = new.team and i.kind = new.kind and i.id = new.id) then raise exception 'too_many' using errcode = '22023'; end if;
  if new.kind = 'projects' then
    if tg_op = 'UPDATE' then o := old.d; else select x.d into o from public.trash x where x.team = new.team and x.kind = 'projects' and x.id = new.id; o := coalesce(o, jsonb_build_object('by', private.me_in(new.team))); end if;
    new.d := (new.d - 'by') || case when o->>'by' is null then '{}' else jsonb_build_object('by', o->'by') end;
  end if;
  return new;
end $$;

/* ---- Varias personas por tarea ----
   La primera sigue en d.who y el resto va en d.also, así que lo de antes no cambia */
create function private.does(d jsonb, p text) returns boolean language sql immutable set search_path = '' as $$ select coalesce(d->>'who' = p or jsonb_typeof(d->'also') = 'array' and d->'also' ? p, false) $$;
create function private.names_in(t uuid, d jsonb) returns text language sql stable security definer set search_path = '' as $$
  select string_agg(private.name_in(t, x.p), ', ' order by x.n) from (select d->>'who' p, 0::bigint n union all select y.p, y.n from jsonb_array_elements_text(case when jsonb_typeof(d->'also') = 'array' then d->'also' else '[]' end) with ordinality y(p, n)) x where x.p is not null
$$;
-- Igual que antes, pero avisa a todas las personas de la tarea. Cuando se suma a alguien, el movimiento trae en "a" a quiénes, y se les avisa solo a ellos
create or replace function private.ring_log() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; any1 boolean := false;
begin
  if current_setting('hermes.seed', true) = '1' then return null; end if;
  for r in select f.team, f.id, f.d, m.user_id from fresh f join public.members m on m.team = f.team and m.person <> f.d->>'who'
      left join public.items t on t.team = f.team and t.kind = 'tasks' and t.id = f.d->>'id2' left join public.items e on e.team = f.team and e.kind = 'events' and e.id = f.d->>'id2'
    where f.kind = 'log' and case f.d->>'k' when 'com' then private.does(t.d, m.person) or position('@' || lower(coalesce(private.name_in(f.team, m.person), chr(1))) in lower(f.d->>'b')) > 0
      when 'meet' then e.d->'who' ? m.person when 'who' then case when coalesce(f.d->>'a', '') <> '' then m.person = any (string_to_array(f.d->>'a', ',')) else private.does(t.d, m.person) end
      else f.d->>'k' in ('st', 'date', 'add') and private.does(t.d, m.person) end loop
    any1 := private.ring(r.user_id, r.team, r.d->>'k', 'g:' || r.id, jsonb_build_object('w', private.name_in(r.team, r.d->>'who'), 't', r.d->>'t', 'i', r.d->>'id2', 'b', left(r.d->>'b', 400), 'a', r.d->'a')) or any1;
  end loop;
  if any1 then perform private.nudge(); end if; return null;
exception when others then raise warning 'ring_log: %', sqlerrm; return null;
end $$;
create or replace function private.ring_due(ahora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare r record; any1 boolean := false; tag0 text;
begin
  for r in
    with z as (select distinct on (d.uid) d.uid, ahora at time zone d.tz l from private.devices d order by d.uid, d.at desc),
    w as (select z.uid, z.l::date - date '1970-01-01' hoy from z left join private.due_at a on a.uid = z.uid where extract(hour from z.l) = coalesce(a.hour, 9) and extract(minute from z.l) < 15),
    q as (select w.uid, w.hoy, m.team, i.id, i.d->>'title' t, x.e from w join public.members m on m.user_id = w.uid join public.items i on i.team = m.team and i.kind = 'tasks' and private.does(i.d, m.person) and i.d->>'st' not in ('done', 'idea')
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
create or replace function public.share_view(key text, quiet boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s private.shares;
begin
  if key is null or key !~ '^[0-9a-f]{32}$' then return null; end if;
  select * into s from private.shares x where x.k = key; if not found then return null; end if;
  if not quiet and (s.seen is null or s.seen < now() - interval '5 minutes') then update private.shares x set seen = now() where x.k = key; end if;
  return (select jsonb_build_object('name', p.d->>'name', 'due', p.d->'due', 'team', (select e.name from public.teams e where e.id = s.team), 'dates', s.dates,
    'at', (select max(i.at) from public.items i where i.team = s.team and (i.kind = 'tasks' and i.d->>'p' = s.project or i.kind = 'projects' and i.id = s.project)),
    'tasks', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('t', i.d->>'title', 'st', i.d->>'st', 's', case when s.dates then i.d->'s' end, 'e', case when s.dates then i.d->'e' end, 'd', case when s.dates then i.d->'d' end, 'w', case when s.who then private.names_in(s.team, i.d) end)))
      from public.items i where i.team = s.team and i.kind = 'tasks' and i.d->>'p' = s.project and i.d->>'st' <> 'idea'), '[]')) from public.items p where p.team = s.team and p.kind = 'projects' and p.id = s.project);
end $$;
create or replace function public.feed_read(key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare f private.feeds; p text;
begin
  select * into f from private.feeds x where x.k = key; if not found then return null; end if;
  select m.person into p from public.members m where m.team = f.team and m.user_id = f.uid; if p is null then return null; end if;
  return jsonb_build_object('name', (select e.name from public.teams e where e.id = f.team), 'lang', f.lang,
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('i', i.id, 't', i.d->>'title', 'e', i.d->'e', 'p', j.d->>'name', 'w', private.names_in(f.team, i.d)) order by i.id) from public.items i join public.items j on j.team = i.team and j.kind = 'projects' and j.id = i.d->>'p' and coalesce(j.d->>'arc', '') <> 'true'
      where i.team = f.team and i.kind = 'tasks' and (f.whole or private.does(i.d, p)) and jsonb_typeof(i.d->'e') = 'number' and i.d->>'st' not in ('done', 'idea')), '[]'),
    'due', coalesce((select jsonb_agg(jsonb_build_object('i', j.id, 't', j.d->>'name', 'e', j.d->'due') order by j.id) from public.items j where j.team = f.team and j.kind = 'projects' and jsonb_typeof(j.d->'due') = 'number' and coalesce(j.d->>'arc', '') <> 'true'), '[]'),
    'meets', coalesce((select jsonb_agg(jsonb_build_object('i', q.id, 't', q.d->>'title', 's', floor(extract(epoch from q.l at time zone f.tz) * 1000), 'n', q.d->'len', 'u', q.d->>'url', 'w', (select string_agg(private.name_in(f.team, y), ', ') from jsonb_array_elements_text(q.d->'who') y)) order by q.l, q.id) from (
      select e.id, e.d, l0 + make_interval(days => k * greatest(step, 1)) l from (select e.id, e.d, to_timestamp((e.d->>'at')::double precision / 1000) at time zone f.tz l0, case e.d->>'rep' when 'w' then 7 when '2w' then 14 else 0 end step
        from public.items e where e.team = f.team and e.kind = 'events' and jsonb_typeof(e.d->'at') = 'number' and jsonb_typeof(e.d->'who') = 'array' and (f.whole or e.d->'who' ? p and not coalesce(e.d->'no', '[]') ? p)) e
      cross join lateral generate_series(case when step = 0 then 0 else greatest(0, ceil(extract(epoch from now() - interval '30 days' - l0 at time zone f.tz) / 86400 / step))::integer end, case when step = 0 then 0 else floor(extract(epoch from now() + interval '180 days' - l0 at time zone f.tz) / 86400 / step)::integer end) k) q
      where q.l > (now() - interval '30 days') at time zone f.tz and not coalesce(q.d->'skip', '[]') @> to_jsonb(q.l::date - date '1970-01-01')), '[]'));
end $$;

/* ---- Aviso de errores ----
   Lo que se rompió mientras alguien usaba Hermes (shared/faults.js). No se guarda quién era ni lo que había escrito. Los iguales se suman en una sola fila.
   Lo ven, y reciben un aviso, solo las cuentas anotadas en private.staff. Para anotar una, en el editor SQL de Supabase:
     insert into private.staff select id from auth.users where email = '<el mail de la cuenta>'; */
create table private.staff (uid uuid primary key references auth.users on delete cascade);
create table private.errors (
  id text primary key, m text not null, at text not null default '', page text not null default '', nav text not null default '', lang text not null default '', w integer, v text not null default '',
  n integer not null default 1, first timestamptz not null default now(), last timestamptz not null default now(), ok boolean not null default false
);
create index errors_last on private.errors (last);
alter table private.staff enable row level security;
alter table private.errors enable row level security;
revoke all on private.staff, private.errors from public, anon, authenticated;
-- Lo puede llamar cualquiera, también sin cuenta: por eso todo va recortado, con tope de filas y de cantidad por minuto
create function public.fault(x jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare m0 text := left(btrim(x->>'m'), 300); at0 text := left(coalesce(x->>'at', ''), 300); k text; nuevo boolean := false; r record; any1 boolean := false;
begin
  if coalesce(m0, '') = '' or pg_column_size(x) > 4000 or (select count(*) from private.errors e where e.last > now() - interval '1 minute') >= 30 then return; end if;
  k := md5(m0 || '|' || at0);
  insert into private.errors as e (id, m, at, page, nav, lang, w, v) select k, m0, at0, left(coalesce(x->>'page', ''), 60), left(coalesce(x->>'nav', ''), 40), left(coalesce(x->>'lang', ''), 5), case when jsonb_typeof(x->'w') = 'number' then least(greatest((x->>'w')::numeric, 0), 99999)::integer end, left(coalesce(x->>'v', ''), 20)
    where (select count(*) from private.errors) < 500 or exists (select 1 from private.errors z where z.id = k)
    on conflict (id) do update set n = least(e.n + 1, 1000000), last = now(), page = excluded.page, nav = excluded.nav, lang = excluded.lang, w = excluded.w, v = excluded.v,
      ok = e.ok and excluded.v <= e.v   -- uno ya revisado vuelve a la lista solo si pasa en una versión más nueva
    returning e.n = 1 into nuevo;
  -- El aviso es para lo nuevo, y como mucho uno por hora
  if nuevo then
    for r in select s.uid, (select b.team from public.members b where b.user_id = s.uid order by b.owner desc limit 1) team from private.staff s loop
      continue when r.team is null; insert into private.rung (uid, tag) values (r.uid, 'x:' || to_char(now(), 'YYYYMMDDHH24')) on conflict do nothing; continue when not found;
      any1 := private.ring(r.uid, r.team, 'err', 'x:' || to_char(now(), 'YYYYMMDDHH24'), jsonb_build_object('t', m0, 'p', left(coalesce(x->>'page', ''), 60))) or any1;
    end loop;
    if any1 then perform private.nudge(); end if;
  end if;
end $$;
-- La lista. A quien no está en private.staff le contesta null. Con {"ok": id} marca uno como revisado
create function public.faults(o jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.staff where uid = (select auth.uid())) then return null; end if;
  if o ? 'ok' then update private.errors set ok = true where id = o->>'ok'; end if;
  return coalesce((select jsonb_agg(to_jsonb(e) order by e.ok, e.last desc) from (select * from private.errors order by ok, last desc limit 100) e), '[]');
end $$;
-- Se borran solos a los 90 días de no volver a pasar
create or replace function private.sweep() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.trash where at < now() - interval '30 days'; delete from public.notes where gone < now() - interval '30 days'; delete from private.errors where last < now() - interval '90 days';
  delete from private.rung where at < now() - interval '2 days'; delete from private.outbox where at < now() - interval '1 day'; delete from cron.job_run_details where end_time < now() - interval '2 days';
  perform net.http_post(url := 'https://zghanhhazufuiteduavw.supabase.co/functions/v1/archivos', body := jsonb_build_object('llave', (select llave from private.push)), timeout_milliseconds := 30000);
end $$;

revoke all on function private.does(jsonb, text), private.names_in(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.fault(jsonb), public.faults(jsonb) from public, anon, authenticated;
grant execute on function public.fault(jsonb) to anon, authenticated;
grant execute on function public.faults(jsonb) to authenticated;
