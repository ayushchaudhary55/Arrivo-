create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null
);
create table public.memberships (
  user_id uuid references auth.users on delete cascade,
  school_id uuid references public.schools on delete cascade,
  role text not null check (role in ('parent', 'driver', 'admin')),
  primary key (school_id, user_id)
);
create table public.routes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools,
  name text not null,
  unique (school_id, id)
);
create table public.buses (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools,
  route_id uuid not null,
  label text not null,
  foreign key (school_id, route_id) references public.routes(school_id, id),
  unique (school_id, id, route_id)
);
create table public.stops (
  school_id uuid not null,
  route_id uuid not null,
  sequence integer not null check (sequence > 0),
  label text not null,
  planned_minutes integer not null check (planned_minutes between 1 and 180),
  primary key (school_id, route_id, sequence),
  foreign key (school_id, route_id) references public.routes(school_id, id)
);
create table public.guardian_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  guardian_id uuid not null,
  student_alias text not null,
  bus_id uuid not null,
  route_id uuid not null,
  stop_sequence integer not null,
  foreign key (school_id, guardian_id) references public.memberships(school_id, user_id) on delete cascade,
  foreign key (school_id, bus_id, route_id) references public.buses(school_id, id, route_id),
  foreign key (school_id, route_id, stop_sequence) references public.stops(school_id, route_id, sequence)
);
create table public.driver_assignments (
  school_id uuid not null,
  driver_id uuid not null,
  bus_id uuid not null,
  route_id uuid not null,
  primary key (school_id, driver_id, bus_id),
  foreign key (school_id, driver_id) references public.memberships(school_id, user_id) on delete cascade,
  foreign key (school_id, bus_id, route_id) references public.buses(school_id, id, route_id)
);
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  bus_id uuid not null,
  route_id uuid not null,
  driver_id uuid not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  reached_sequence integer,
  reached_at timestamptz,
  sharing boolean not null default false,
  sharing_since timestamptz,
  manual_arrival timestamptz,
  manual_at timestamptz,
  manual_author uuid,
  delay_reason text,
  foreign key (school_id, bus_id, route_id) references public.buses(school_id, id, route_id),
  foreign key (school_id, route_id, reached_sequence) references public.stops(school_id, route_id, sequence)
);
create unique index one_active_bus_trip on public.trips (bus_id) where ended_at is null;
create table public.trip_positions (
  trip_id uuid primary key references public.trips on delete cascade,
  observed_at timestamptz not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180)
);
create table public.trip_events (
  trip_id uuid references public.trips on delete cascade,
  event_id uuid,
  kind text not null,
  recorded_at timestamptz not null default now(),
  primary key (trip_id, event_id)
);

create schema if not exists arrivo_private;
revoke all on schema arrivo_private from public;
grant usage on schema arrivo_private to authenticated;

create function arrivo_private.has_role(school uuid, expected text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.memberships
    where user_id = auth.uid() and school_id = school and role = expected)
$$;
create function arrivo_private.can_read_bus(school uuid, bus uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select arrivo_private.has_role(school, 'admin')
    or (arrivo_private.has_role(school, 'parent') and exists (
      select 1 from public.guardian_assignments a
      where a.school_id = school and a.bus_id = bus and a.guardian_id = auth.uid()))
    or (arrivo_private.has_role(school, 'driver') and exists (
      select 1 from public.driver_assignments a
      where a.school_id = school and a.bus_id = bus and a.driver_id = auth.uid()))
$$;
create function arrivo_private.can_read_route(school uuid, route uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select arrivo_private.has_role(school, 'admin') or exists (
    select 1 from public.buses b where b.school_id = school and b.route_id = route
    and arrivo_private.can_read_bus(school, b.id))
$$;
revoke execute on all functions in schema arrivo_private from public;
grant execute on all functions in schema arrivo_private to authenticated;

alter table public.schools enable row level security;
alter table public.memberships enable row level security;
alter table public.routes enable row level security;
alter table public.buses enable row level security;
alter table public.stops enable row level security;
alter table public.guardian_assignments enable row level security;
alter table public.driver_assignments enable row level security;
alter table public.trips enable row level security;
alter table public.trip_positions enable row level security;
alter table public.trip_events enable row level security;

create policy school_member on public.schools for select to authenticated
  using (exists (select 1 from public.memberships m where m.school_id = schools.id and m.user_id = auth.uid()));
create policy own_membership on public.memberships for select to authenticated
  using (user_id = auth.uid() or arrivo_private.has_role(school_id, 'admin'));
create policy route_read on public.routes for select to authenticated using (arrivo_private.can_read_route(school_id, id));
create policy bus_read on public.buses for select to authenticated using (arrivo_private.can_read_bus(school_id, id));
create policy stop_read on public.stops for select to authenticated using (arrivo_private.can_read_route(school_id, route_id));
create policy guardian_read on public.guardian_assignments for select to authenticated
  using ((guardian_id = auth.uid() and arrivo_private.has_role(school_id, 'parent')) or arrivo_private.has_role(school_id, 'admin'));
create policy driver_read on public.driver_assignments for select to authenticated
  using ((driver_id = auth.uid() and arrivo_private.has_role(school_id, 'driver')) or arrivo_private.has_role(school_id, 'admin'));
create policy trip_read on public.trips for select to authenticated using (arrivo_private.can_read_bus(school_id, bus_id));
create policy position_read on public.trip_positions for select to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.ended_at is null and t.sharing));
create policy event_read on public.trip_events for select to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id));

revoke all on public.schools, public.memberships, public.routes, public.buses, public.stops,
  public.guardian_assignments, public.driver_assignments, public.trips, public.trip_positions, public.trip_events from anon, authenticated;
grant select on public.schools, public.memberships, public.routes, public.buses, public.stops,
  public.guardian_assignments, public.driver_assignments, public.trips, public.trip_positions, public.trip_events to authenticated;
grant insert, update, delete on public.routes, public.buses, public.stops, public.guardian_assignments, public.driver_assignments to authenticated;

do $$
declare item text;
begin
  foreach item in array array['routes','buses','stops','guardian_assignments','driver_assignments'] loop
    execute format('create policy admin_write on public.%I for all to authenticated
      using (arrivo_private.has_role(school_id, ''admin'')) with check (arrivo_private.has_role(school_id, ''admin''))', item);
  end loop;
end
$$;

create function public.start_trip(target_school uuid, target_bus uuid, request_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare assigned_route uuid;
begin
  if not arrivo_private.has_role(target_school, 'driver') then
    raise exception 'Driver role required' using errcode = '42501';
  end if;
  select route_id into assigned_route from public.driver_assignments
    where school_id = target_school and bus_id = target_bus and driver_id = auth.uid();
  if not found then
    raise exception 'Driver assignment required' using errcode = '42501';
  end if;
  insert into public.trips (id, school_id, bus_id, route_id, driver_id)
    values (request_id, target_school, target_bus, assigned_route, auth.uid())
    on conflict (id) do nothing;
  if not exists (select 1 from public.trips
    where id = request_id and school_id = target_school and bus_id = target_bus and driver_id = auth.uid()) then
    raise exception 'Request ID unavailable' using errcode = '42501';
  end if;
  return request_id;
end
$$;

create function public.record_trip_event(target_trip uuid, request_id uuid, action text, payload jsonb default '{}')
returns void language plpgsql security definer set search_path = ''
as $$
declare trip public.trips%rowtype;
declare next_stop integer;
declare eta_minutes integer;
declare observed timestamptz;
declare accepted_at timestamptz;
begin
  select * into trip from public.trips where id = target_trip for update;
  if not found or trip.driver_id is distinct from auth.uid()
    or not arrivo_private.has_role(trip.school_id, 'driver') or not exists (
      select 1 from public.driver_assignments a where a.school_id = trip.school_id
        and a.bus_id = trip.bus_id and a.driver_id = auth.uid()
    ) then
    raise exception 'Assigned trip required' using errcode = '42501';
  end if;
  if exists (select 1 from public.trip_events where trip_id = target_trip and event_id = request_id) then return; end if;
  if trip.ended_at is not null then raise exception 'Trip ended'; end if;
  accepted_at := clock_timestamp();
  if action = 'position' then
    observed := (payload->>'observed_at')::timestamptz;
    if not trip.sharing or observed is null or observed < trip.sharing_since
      or observed > accepted_at + interval '10 seconds' or observed < accepted_at - interval '90 seconds' then
      raise exception 'Position outside active consent or freshness window';
    end if;
    insert into public.trip_positions as p (trip_id, observed_at, latitude, longitude)
      values (target_trip, observed, (payload->>'latitude')::double precision, (payload->>'longitude')::double precision)
      on conflict (trip_id) do update set observed_at = excluded.observed_at,
        latitude = excluded.latitude, longitude = excluded.longitude where p.observed_at < excluded.observed_at;
    return;
  end if;
  case action
    when 'consent' then
      if not trip.sharing then
        update public.trips set sharing = true, sharing_since = accepted_at where id = target_trip;
      end if;
    when 'pause' then
      update public.trips set sharing = false, sharing_since = null where id = target_trip;
      delete from public.trip_positions where trip_id = target_trip;
    when 'end' then
      update public.trips set sharing = false, sharing_since = null, ended_at = accepted_at where id = target_trip;
      delete from public.trip_positions where trip_id = target_trip;
    when 'reach' then
      select min(sequence) into next_stop from public.stops where school_id = trip.school_id and route_id = trip.route_id
        and sequence > coalesce(trip.reached_sequence, 0);
      if next_stop is null or (payload->>'sequence')::integer is distinct from next_stop then
        raise exception 'Expected the next stop';
      end if;
      update public.trips set reached_sequence = next_stop, reached_at = accepted_at, manual_arrival = null,
        manual_at = null, manual_author = null, delay_reason = null where id = target_trip;
    when 'manual' then
      if not exists (select 1 from public.stops where school_id = trip.school_id and route_id = trip.route_id
        and sequence > coalesce(trip.reached_sequence, 0)) then raise exception 'No upcoming stop'; end if;
      eta_minutes := (payload->>'minutes')::integer;
      if eta_minutes is null or eta_minutes not between 0 and 180 then raise exception 'Invalid ETA'; end if;
      update public.trips set manual_arrival = accepted_at + make_interval(mins => eta_minutes),
        manual_at = accepted_at, manual_author = auth.uid(), delay_reason = nullif(left(trim(payload->>'reason'), 100), '')
        where id = target_trip;
    else raise exception 'Unknown action';
  end case;
  insert into public.trip_events (trip_id, event_id, kind, recorded_at)
    values (target_trip, request_id, action, accepted_at);
end
$$;

revoke execute on function public.start_trip(uuid,uuid,uuid), public.record_trip_event(uuid,uuid,text,jsonb) from public, anon;
grant execute on function public.start_trip(uuid,uuid,uuid), public.record_trip_event(uuid,uuid,text,jsonb) to authenticated;
-- Read positions through RLS-protected REST. Realtime DELETE messages cannot apply row policies.
alter publication supabase_realtime add table public.trips, public.trip_events;
