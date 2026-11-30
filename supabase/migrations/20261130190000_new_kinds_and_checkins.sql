-- New Master your Mind kinds (dishonest, judging) and check-in questions for reminders. Applied 30 November 2026.
-- 'angry' stays allowed so an old entry still on someone's phone can always sync, but the app no longer offers it.
alter table public.mind_entries drop constraint mind_entries_kind_check;
alter table public.mind_entries add constraint mind_entries_kind_check
  check (kind in ('others', 'resentful', 'selfish', 'afraid', 'dishonest', 'judging', 'angry'));
comment on column public.mind_entries.kind is 'others (thinking of others) is the positive one; resentful, selfish, afraid, dishonest and judging are the hard ones. angry is no longer offered.';

alter table public.reflections drop constraint reflections_entry_kind_check;
alter table public.reflections add constraint reflections_entry_kind_check
  check (entry_kind in ('gratitude', 'others', 'resentful', 'selfish', 'afraid', 'dishonest', 'judging', 'angry'));

-- Check-ins: when on, some reminders ask one of the app's questions ("Did anyone upset you so far today?") instead of a general nudge.
alter table public.reminder_settings add column checkins boolean not null default true;
comment on column public.reminder_settings.checkins is 'When on, reminders sometimes ask a check-in question from one of the Write categories.';

-- The push function needs to know whether to ask a check-in question.
drop function still_private.claim_due_reminders();
create function still_private.claim_due_reminders()
returns table (user_id uuid, tz text, send boolean, checkins boolean) language plpgsql security definer set search_path = '' as $$
begin
  return query
  with due as (
    select r.user_id, r.tz, r.next_at, r.checkins from public.reminder_settings r
    where r.enabled and r.next_at <= now()
    for update skip locked
  ), moved as (
    update public.reminder_settings r set last_sent_at = now()
    from due where r.user_id = due.user_id
    returning r.user_id
  )
  select due.user_id, due.tz,
    (due.next_at > now() - interval '30 minutes')
    and not exists (select 1 from public.moments m where m.user_id = due.user_id and m.deleted_at is null and m.at > now() - interval '20 minutes')
    and not exists (select 1 from public.mind_entries e where e.user_id = due.user_id and e.deleted_at is null and e.at > now() - interval '20 minutes'),
    due.checkins
  from due join moved on moved.user_id = due.user_id;
end $$;
revoke all on function still_private.claim_due_reminders() from public, anon, authenticated;
