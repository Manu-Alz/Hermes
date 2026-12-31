-- Hermes: archivos del chat.
-- Van a un lugar privado de Storage, con la dirección <equipo>/<charla>/<archivo>. La vista previa de una foto es el mismo nombre con .t
-- El mensaje guarda los datos en x.files: id, nombre, tipo, peso y medidas. Quien puede leer la charla puede bajar el archivo, y nadie más.
insert into storage.buckets (id, name, public, file_size_limit) values ('chat', 'chat', false, 26214400);   -- 25 MB cada uno

/* Los topes. El plan gratis de Supabase da 1 GB entre todos los equipos: al pasar a uno pago, se suben acá */
create function private.space() returns jsonb language sql immutable set search_path = '' as
$$ select '{"team": 524288000, "all": 943718400, "count": 5000}'::jsonb $$;

create function private.in_file(n text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if n is null or n !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(all|p:[A-Za-z0-9_-]{1,40}|d:[0-9a-f-]{36}:[0-9a-f-]{36})/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(\.t)?$' then return false; end if;
  return private.in_room(split_part(n, '/', 1)::uuid, split_part(n, '/', 2));
end $$;
create function private.can_put(n text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare t uuid; m jsonb := private.space();
begin
  if not private.in_file(n) then return false; end if; t := split_part(n, '/', 1)::uuid;
  return private.open(t)
    and (select coalesce(sum((o.metadata->>'size')::bigint), 0) < (m->>'team')::bigint and count(*) < (m->>'count')::int from storage.objects o where o.bucket_id = 'chat' and o.name like t::text || '/%')
    and (select coalesce(sum((o.metadata->>'size')::bigint), 0) < (m->>'all')::bigint from storage.objects o where o.bucket_id = 'chat');
end $$;
create function private.can_drop(n text) returns boolean language plpgsql stable security definer set search_path = '' as
$$ begin return private.in_file(n) and private.open(split_part(n, '/', 1)::uuid); end $$;
revoke all on function private.space(), private.in_file(text), private.can_put(text), private.can_drop(text) from public, anon;
grant execute on function private.in_file(text), private.can_put(text), private.can_drop(text) to authenticated;

create policy "chat: ver archivos" on storage.objects for select to authenticated using (bucket_id = 'chat' and private.in_file(name));
create policy "chat: subir archivos" on storage.objects for insert to authenticated with check (bucket_id = 'chat' and private.can_put(name));
create policy "chat: borrar los propios" on storage.objects for delete to authenticated using (bucket_id = 'chat' and owner_id = (select auth.uid())::text and private.can_drop(name));

-- Un mensaje puede ser solo archivos, sin texto
alter table public.messages drop constraint messages_body_check, drop constraint messages_x_check;
alter table public.messages add constraint messages_body_check check (char_length(body) <= 4000 and (char_length(body) > 0 or x ? 'files')),
  add constraint messages_x_check check (jsonb_typeof(x) = 'object' and octet_length(x::text) < 12000),
  add constraint messages_files_check check (case when x ? 'files' then case when jsonb_typeof(x->'files') = 'array' then jsonb_array_length(x->'files') between 1 and 10 else false end else true end);
-- Los nombres de los archivos, para poder buscarlos
create function public.file_names(m public.messages) returns text language sql immutable set search_path = '' as
$$ select string_agg(f->>'n', ' ') from jsonb_array_elements(m.x->'files') f $$;
-- Cuánto lugar usa el equipo
create function public.chat_space(t uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('max', (private.space()->>'team')::bigint, 'used', (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o where o.bucket_id = 'chat' and o.name like t::text || '/%')) where private.me_in(t) is not null
$$;
-- Lo que sobra: archivos de equipos borrados, o subidos hace más de un día sin que el mensaje saliera. Los borra la función "archivos"
create function public.loose_files() returns setof text language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o where o.bucket_id = 'chat' and (not exists (select 1 from public.teams t where t.id::text = split_part(o.name, '/', 1))
    or o.created_at < now() - interval '1 day' and not exists (select 1 from public.messages m where m.team::text = split_part(o.name, '/', 1) and m.room = split_part(o.name, '/', 2)
      and m.x->'files' @> jsonb_build_array(jsonb_build_object('id', left(split_part(o.name, '/', 3), 36))))) limit 500
$$;
revoke all on function public.file_names(public.messages), public.chat_space(uuid), public.loose_files() from public, anon, authenticated;
grant execute on function public.file_names(public.messages), public.chat_space(uuid) to authenticated;
grant execute on function public.loose_files() to service_role;

-- La lista de charlas también dice si lo último fue una foto o un archivo
create or replace function public.chat_state(t uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with yo as (select m.user_id u, m.person p, m.joined_at j, '@' || lower(coalesce((select i.d->>'name' from public.items i where i.team = t and i.kind = 'people' and i.id = m.person), chr(1))) n from public.members m where m.team = t and m.user_id = (select auth.uid())),
  salas as (
    select 'all' r from yo union all select 'p:' || i.id from public.items i, yo where i.team = t and i.kind = 'projects'
    union all select 'd:' || least(m.user_id::text collate "C", yo.u::text collate "C") || ':' || greatest(m.user_id::text collate "C", yo.u::text collate "C") from public.members m, yo where m.team = t and m.user_id <> yo.u)
  select jsonb_build_object(
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('room', s.r, 'last', l.o, 'n', f.n, 'me', f.me)) from salas s cross join yo
      cross join lateral (select to_jsonb(q) o from (select m.id, m.who, m.uid, left(m.body, 160) body, case when m.x ? 'files' then jsonb_build_object('files', m.x->'files') else '{}' end x, m.at from public.messages m where m.team = t and m.room = s.r order by m.at desc limit 1) q) l
      cross join lateral (select count(*) n, count(*) filter (where position(yo.n in lower(z.body)) > 0 or z.body ~* '@(todos|everyone)\y') me from (
        select m.body from public.messages m where m.team = t and m.room = s.r and m.uid is distinct from yo.u and m.at > coalesce((select x.at from public.reads x where x.team = t and x.room = s.r and x.uid = yo.u), yo.j) order by m.at desc limit 100) z) f), '[]'),
    'reads', coalesce((select jsonb_agg(jsonb_build_object('room', x.room, 'uid', x.uid, 'at', x.at)) from public.reads x where x.team = t and private.in_room(t, x.room)), '[]'))
  from yo
$$;
