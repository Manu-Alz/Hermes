-- Hermes: suscripción. Una por equipo: la paga quien lo creó y vale para todos los integrantes.
-- La tarjeta y el cobro están en Polar. Acá queda solo lo necesario para saber si un equipo puede cambiar cosas.
-- Mientras "activa" esté en falso no se le pide plan a nadie y todo funciona como antes.
create table private.cobro (
  uno boolean primary key default true check (uno),
  activa boolean not null default false,
  modo text not null default 'sandbox' check (modo in ('sandbox', 'production')),
  productos jsonb not null default '{}',   -- {"solo": "id", "team": "id"} en Polar
  secreto text,                            -- con esto Polar firma sus avisos
  llave text                               -- permite correr la preparación una vez
);
insert into private.cobro default values;

create table private.subs (
  team uuid primary key references public.teams on delete cascade,
  sub text not null unique,
  payer uuid references auth.users on delete set null,
  plan text not null check (plan in ('solo', 'team')),
  status text not null,
  price integer not null default 0,
  currency text not null default 'usd',
  trial_end timestamptz,
  ends timestamptz,
  cancel boolean not null default false,
  past_due timestamptz,
  modified timestamptz not null
);
create index subs_payer on private.subs (payer);
-- Equipos sin cargo
create table private.gifts (team uuid primary key references public.teams on delete cascade);
insert into private.gifts select id from public.teams;   -- los que ya estaban
alter table private.cobro enable row level security;
alter table private.subs enable row level security;
alter table private.gifts enable row level security;
revoke all on private.cobro, private.subs, private.gifts from public, anon, authenticated;

create function private.alive(s text) returns boolean language sql immutable set search_path = '' as $$ select s in ('trialing', 'active', 'past_due') $$;
-- ¿El equipo puede cambiar cosas? Si falla un cobro hay 14 días para arreglarlo. Ver y bajar los datos se puede siempre
create function private.open(t uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select not (select activa from private.cobro) or exists (select 1 from private.gifts where team = t)
    or exists (select 1 from private.subs where team = t and (status in ('trialing', 'active') or (status = 'past_due' and coalesce(past_due, modified) > now() - interval '14 days')))
$$;
-- ¿Hasta cuántas cuentas entran?
create function private.room(t uuid) returns integer language sql stable security definer set search_path = '' as $$
  select case when (select activa from private.cobro) and not exists (select 1 from private.gifts where team = t) and exists (select 1 from private.subs where team = t and plan = 'solo') then 1 else 200 end
$$;
revoke all on function private.alive(text), private.open(uuid), private.room(uuid) from public, anon, authenticated;
grant execute on function private.open(uuid) to authenticated;

alter policy "agregar" on public.items with check (private.me_in(team) is not null and private.open(team));
alter policy "cambiar" on public.items using (kind <> 'log' and private.me_in(team) is not null and private.open(team)) with check (kind <> 'log' and private.me_in(team) is not null and private.open(team));
alter policy "borrar" on public.items using (private.me_in(team) is not null and private.open(team) and case kind when 'log' then d->>'who' = private.me_in(team) when 'people' then not private.has_account(team, id) else true end);

-- Lo que la app necesita saber del plan
create function public.billing(t uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('on', c.activa, 'gift', g.team is not null, 'open', private.open(t), 'members', (select count(*) from public.members where team = t),
    'used', exists (select 1 from private.subs x where x.team = t or x.payer = (select auth.uid())),
    'plan', s.plan, 'status', s.status, 'price', s.price, 'currency', s.currency, 'trial_end', s.trial_end, 'ends', s.ends, 'cancel', coalesce(s.cancel, false), 'past_due', s.past_due)
  from private.cobro c left join private.subs s on s.team = t left join private.gifts g on g.team = t where private.me_in(t) is not null
$$;
revoke all on function public.billing(uuid) from public, anon;
grant execute on function public.billing(uuid) to authenticated;

-- Sumarse a un equipo: ahora también mira el plan
create or replace function public.join_team(token text, person_id text, person_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare t uuid; u uuid := (select auth.uid()); n integer;
begin
  if u is null then raise exception 'no_session' using errcode = '42501'; end if;
  select id into t from public.teams where invite = token for update;
  if t is null then raise exception 'bad_invite' using errcode = '22023'; end if;
  if exists (select 1 from public.members where team = t and user_id = u) then return t; end if;
  if not private.open(t) then raise exception 'plan_closed' using errcode = '22023'; end if;
  select count(*) into n from public.members where team = t;
  if private.room(t) = 1 and n >= 1 then raise exception 'plan_solo' using errcode = '22023'; end if;
  if n >= 200 or (select count(*) from public.members where user_id = u) >= 20 then raise exception 'too_many' using errcode = '22023'; end if;
  if private.has_account(t, person_id) then raise exception 'taken' using errcode = '22023'; end if;
  insert into public.members (team, user_id, person) values (t, u, person_id);
  insert into public.items (team, kind, id, d) values (t, 'people', person_id, jsonb_build_object('id', person_id, 'name', left(btrim(person_name), 60))) on conflict (team, kind, id) do nothing;
  return t;
end $$;

-- No se puede borrar un equipo que se sigue cobrando: primero se cancela
create function private.keep_paid() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.subs where team = old.id and private.alive(status) and not cancel) then raise exception 'cancel_first' using errcode = '22023'; end if;
  return old;
end $$;
create trigger keep_paid before delete on public.teams for each row execute function private.keep_paid();
-- El cambio de plan le llega en el momento a quien tenga la app abierta. No viaja ningún dato del pago
create function private.tell_plan() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(jsonb_build_object('table', 'subs', 'operation', 'UPDATE', 'record', jsonb_build_object('team', new.team)), 'UPDATE', 'team:' || new.team::text, true);
  return null;
end $$;
create trigger tell_plan after insert or update on private.subs for each row execute function private.tell_plan();
revoke all on function private.keep_paid(), private.tell_plan() from public, anon, authenticated;

-- De acá para abajo, solo para la función del servidor (supabase/functions/plan)
create function public.cobro_ver(t uuid, u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('activa', c.activa, 'modo', c.modo, 'productos', c.productos, 'secreto', c.secreto, 'llave', c.llave,
    'owner', exists (select 1 from public.members where team = t and user_id = u and owner), 'members', (select count(*) from public.members where team = t),
    'gift', exists (select 1 from private.gifts where team = t), 'used', exists (select 1 from private.subs x where x.team = t or x.payer = u),
    'sub', s.sub, 'plan', s.plan, 'status', s.status, 'alive', coalesce(private.alive(s.status), false), 'cancel', coalesce(s.cancel, false))
  from private.cobro c left join private.subs s on s.team = t
$$;
create function public.cobro_preparar(m text, p jsonb, s text) returns void language sql security definer set search_path = '' as $$
  update private.cobro set modo = m, productos = p, secreto = coalesce(s, secreto), llave = null where uno
$$;
-- Guarda cómo está una suscripción. Contesta "gone" si el equipo ya no existe y "double" si ya tenía otra andando
create function public.cobro_guardar(x jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare t uuid := (x->>'team')::uuid; o private.subs;
begin
  perform 1 from public.teams where id = t for update; if not found then return 'gone'; end if;
  select * into o from private.subs where team = t;
  if found and o.sub <> x->>'sub' and private.alive(o.status) then return case when private.alive(x->>'status') then 'double' else 'old' end; end if;
  if found and o.sub = x->>'sub' and o.modified > (x->>'modified')::timestamptz then return 'old'; end if;
  insert into private.subs (team, sub, payer, plan, status, price, currency, trial_end, ends, cancel, past_due, modified)
  values (t, x->>'sub', (select id from auth.users where id = (x->>'payer')::uuid), x->>'plan', x->>'status', (x->>'price')::integer, x->>'currency', (x->>'trial_end')::timestamptz, (x->>'ends')::timestamptz, (x->>'cancel')::boolean, (x->>'past_due')::timestamptz, (x->>'modified')::timestamptz)
  on conflict (team) do update set sub = excluded.sub, payer = excluded.payer, plan = excluded.plan, status = excluded.status, price = excluded.price, currency = excluded.currency, trial_end = excluded.trial_end, ends = excluded.ends, cancel = excluded.cancel, past_due = excluded.past_due, modified = excluded.modified;
  return 'ok';
end $$;
revoke all on function public.cobro_ver(uuid, uuid), public.cobro_preparar(text, jsonb, text), public.cobro_guardar(jsonb) from public, anon, authenticated;
grant execute on function public.cobro_ver(uuid, uuid), public.cobro_preparar(text, jsonb, text), public.cobro_guardar(jsonb) to service_role;
