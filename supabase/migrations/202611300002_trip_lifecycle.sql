-- Reference geography is public metadata, independent of school memberships.
create table public.cities (
  code text primary key,
  name text not null,
  state_name text not null
);
insert into public.cities (code, name, state_name) values
  ('HT', 'Hathras', 'Uttar Pradesh'), ('MT', 'Mathura', 'Uttar Pradesh'),
  ('AG', 'Agra', 'Uttar Pradesh'), ('AL', 'Aligarh', 'Uttar Pradesh');
alter table public.cities enable row level security;
revoke all on public.cities from anon, authenticated;
grant select on public.cities to authenticated;
create policy city_reference on public.cities for select to authenticated using (true);
alter table public.schools add column city_code text references public.cities(code);

-- Add lifecycle and stop history without rewriting existing trip rows.
alter table public.trips
  add column outcome text check (outcome in ('completed', 'cancelled')),
  add column paused_at timestamptz,
  add column pause_seconds double precision not null default 0;

alter table public.trip_events
  add column stop_sequence integer,
  add column reason text;

create or replace function public.record_trip_event(target_trip uuid, request_id uuid, action text, payload jsonb default '{}')
returns void language plpgsql security definer set search_path = ''
as $$
declare trip public.trips%rowtype;
declare next_stop integer;
declare last_stop boolean;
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
  if trip.paused_at is not null and action not in ('resume', 'end', 'pause') then
    raise exception 'Trip paused';
  end if;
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
    when 'hold' then
      update public.trips set paused_at = accepted_at, sharing = false, sharing_since = null where id = target_trip;
      delete from public.trip_positions where trip_id = target_trip;
    when 'resume' then
      if trip.paused_at is null then raise exception 'Trip is not paused'; end if;
      update public.trips set paused_at = null,
        pause_seconds = pause_seconds + extract(epoch from (accepted_at - trip.paused_at)),
        manual_arrival = manual_arrival + (accepted_at - trip.paused_at)
        where id = target_trip;
    when 'end' then
      update public.trips set sharing = false, sharing_since = null, ended_at = accepted_at, paused_at = null, outcome = 'cancelled' where id = target_trip;
      delete from public.trip_positions where trip_id = target_trip;
    when 'reach', 'skip' then
      select min(sequence) into next_stop from public.stops where school_id = trip.school_id and route_id = trip.route_id
        and sequence > coalesce(trip.reached_sequence, 0);
      if next_stop is null or (payload->>'sequence')::integer is distinct from next_stop then
        raise exception 'Expected the next stop';
      end if;
      if action = 'skip' and coalesce(trim(payload->>'reason'), '') = '' then
        raise exception 'Skip reason required';
      end if;
      select not exists (select 1 from public.stops where school_id = trip.school_id and route_id = trip.route_id
        and sequence > next_stop) into last_stop;
      update public.trips set reached_sequence = next_stop, reached_at = accepted_at, manual_arrival = null,
        manual_at = null, manual_author = null, delay_reason = null, pause_seconds = 0,
        ended_at = case when last_stop then accepted_at end,
        outcome = case when last_stop then 'completed' end,
        sharing = sharing and not last_stop,
        sharing_since = case when not last_stop then sharing_since end
        where id = target_trip;
      if last_stop then delete from public.trip_positions where trip_id = target_trip; end if;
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
  insert into public.trip_events (trip_id, event_id, kind, recorded_at, stop_sequence, reason)
    values (target_trip, request_id, action, accepted_at, next_stop,
      case when action in ('skip', 'manual') then nullif(left(trim(payload->>'reason'), 100), '') end);
end
$$;
