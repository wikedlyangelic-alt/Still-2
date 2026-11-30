-- Still Plus waitlist: people who tapped "Join the waitlist" on the Still Plus sheet (Still 2 only).
-- One row per person. They can add themselves, see their own row and take themselves off; nobody else's.
create table if not exists public.plus_waitlist (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.plus_waitlist enable row level security;

create policy "plus_waitlist: read own" on public.plus_waitlist
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "plus_waitlist: add self" on public.plus_waitlist
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "plus_waitlist: remove self" on public.plus_waitlist
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.plus_waitlist from anon;
grant select, insert, delete on public.plus_waitlist to authenticated;
