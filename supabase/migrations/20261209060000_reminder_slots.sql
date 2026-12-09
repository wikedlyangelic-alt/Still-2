-- Version 15 reminders: a morning check-in, an evening check-in and up to three journal reminders,
-- each with its own time and its own switch. Applied 8 December 2026.
--
-- slots is the source of truth. The trigger works out `times` (the switched-on times) and `enabled` (any switched on)
-- from it, so next_at, the minute job and the due index keep working exactly as before.
-- A row with no slots (an older copy of the app) keeps the old behaviour: its times are journal reminders.
alter table public.reminder_settings add column slots jsonb;
comment on column public.reminder_settings.slots is
  'The five reminders, in this order: morning, evening, journal-1, journal-2, journal-3. Each is {"id", "at" (HH:MM, local clock), "on"}. Morning and evening ask a check-in question; journal ones nudge you to write.';
comment on column public.reminder_settings.checkins is
  'Retired in version 15: check-in questions have their own morning and evening reminders now. Kept so older copies of the app can still save.';

create or replace function still_private.prepare_reminder_settings()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_today date;
  v_ids constant text[] := array['morning', 'evening', 'journal-1', 'journal-2', 'journal-3'];
  v_slots jsonb := '[]'::jsonb;
  v_id text;
  v_s jsonb;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.tz) then
    raise exception 'Unknown time zone: %', new.tz;
  end if;

  if new.slots is not null then
    -- Exactly the five reminders, each once, each with a clock time and an on/off.
    if pg_catalog.jsonb_typeof(new.slots) <> 'array' or pg_catalog.jsonb_array_length(new.slots) <> 5 then
      raise exception 'Reminders must be the five slots';
    end if;
    foreach v_id in array v_ids loop
      select s into v_s from pg_catalog.jsonb_array_elements(new.slots) as s where s->>'id' = v_id;
      if v_s is null then raise exception 'Missing reminder: %', v_id; end if;
      if coalesce(pg_catalog.jsonb_typeof(v_s->'on'), '') <> 'boolean' then raise exception 'Reminder % needs on or off', v_id; end if;
      if coalesce(v_s->>'at', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Reminder % needs a time like 07:30', v_id; end if;
      v_slots := v_slots || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('id', v_id, 'at', v_s->>'at', 'on', (v_s->>'on')::boolean));
    end loop;
    new.slots := v_slots;
    new.times := coalesce((
      select array_agg(distinct (s->>'at')::time order by (s->>'at')::time)
      from pg_catalog.jsonb_array_elements(new.slots) as s where (s->>'on')::boolean
    ), '{}');
    new.enabled := cardinality(new.times) > 0;
  else
    new.times := coalesce((select array_agg(x order by x) from (select distinct pg_catalog.to_char(t, 'HH24:MI')::time as x from unnest(new.times) as t where t is not null) s), '{}');
    if cardinality(new.times) > 12 then raise exception 'At most 12 reminder times'; end if;
  end if;

  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    if current_user = 'authenticated' then new.last_sent_at := old.last_sent_at; end if;
  elsif current_user = 'authenticated' then
    new.last_sent_at := null;
  end if;
  new.updated_at := now();
  if new.enabled and cardinality(new.times) > 0 then
    -- The next of these local clock times after now, as a real instant (today or tomorrow in their time zone; handles daylight saving).
    v_today := (now() at time zone new.tz)::date;
    new.next_at := (
      select min(c) from (
        select (((v_today + d) + t) at time zone new.tz) as c
        from unnest(new.times) as t cross join generate_series(0, 1) as d
      ) x where c > now()
    );
  else
    new.next_at := null;
  end if;
  return new;
end $$;
revoke all on function still_private.prepare_reminder_settings() from public, anon, authenticated;

-- Which reminder is due: the switched-on slot whose clock time matches next_at in the person's time zone.
-- Check-ins win a tie with a journal reminder at the same minute. A row with no slots is a journal reminder.
-- A journal reminder stays quiet if the person wrote something in the 20 minutes before it; check-ins always ask.
-- Anything more than 30 minutes late stays quiet.
drop function still_private.claim_due_reminders();
create function still_private.claim_due_reminders()
returns table (user_id uuid, tz text, send boolean, checkins boolean, slot text) language plpgsql security definer set search_path = '' as $$
begin
  return query
  with due as (
    select r.user_id, r.tz, r.next_at, r.checkins, r.slots from public.reminder_settings r
    where r.enabled and r.next_at <= now()
    for update skip locked
  ), moved as (
    update public.reminder_settings r set last_sent_at = now()
    from due where r.user_id = due.user_id
    returning r.user_id
  ), which as (
    select due.*, coalesce((
      select s->>'id' from pg_catalog.jsonb_array_elements(coalesce(due.slots, '[]'::jsonb)) as s
      where (s->>'on')::boolean and (s->>'at')::time = (due.next_at at time zone due.tz)::time
      order by case s->>'id' when 'morning' then 0 when 'evening' then 1 else 2 end
      limit 1
    ), 'journal') as slot
    from due
  )
  select which.user_id, which.tz,
    (which.next_at > now() - interval '30 minutes')
    and (
      which.slot in ('morning', 'evening')
      or (
        not exists (select 1 from public.moments m where m.user_id = which.user_id and m.deleted_at is null and m.at > now() - interval '20 minutes')
        and not exists (select 1 from public.mind_entries e where e.user_id = which.user_id and e.deleted_at is null and e.at > now() - interval '20 minutes')
      )
    ),
    which.checkins,
    which.slot
  from which join moved on moved.user_id = which.user_id;
end $$;
revoke all on function still_private.claim_due_reminders() from public, anon, authenticated;

-- Move everyone's existing times into the journal reminders (first three, earliest first), with both check-ins off
-- until they turn them on. Defaults fill any empty journal slot.
update public.reminder_settings set slots = pg_catalog.jsonb_build_array(
  pg_catalog.jsonb_build_object('id', 'morning', 'at', '07:30', 'on', false),
  pg_catalog.jsonb_build_object('id', 'evening', 'at', '21:00', 'on', false),
  pg_catalog.jsonb_build_object('id', 'journal-1', 'at', coalesce(pg_catalog.to_char(times[1], 'HH24:MI'), '10:00'), 'on', enabled and cardinality(times) >= 1),
  pg_catalog.jsonb_build_object('id', 'journal-2', 'at', coalesce(pg_catalog.to_char(times[2], 'HH24:MI'), '13:00'), 'on', enabled and cardinality(times) >= 2),
  pg_catalog.jsonb_build_object('id', 'journal-3', 'at', coalesce(pg_catalog.to_char(times[3], 'HH24:MI'), '16:00'), 'on', enabled and cardinality(times) >= 3)
) where slots is null;
