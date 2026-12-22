-- Time spent in Meditate (version 32). The phone keeps the working copy; this is the master copy.
create table public.sits (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  at timestamptz not null,
  minutes integer not null check (minutes between 1 and 100000),
  sits integer not null default 1 check (sits between 1 and 100000),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);
comment on table public.sits is 'Time spent in Meditate, one row per sit. A row with sits > 1 carries over the total a phone had counted before version 32.';
create index sits_user_server_updated on public.sits (user_id, server_updated_at);
alter table public.sits enable row level security;
create policy "sits: read own" on public.sits for select to authenticated using ((select auth.uid()) = user_id);
create policy "sits: add own" on public.sits for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "sits: edit own" on public.sits for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "sits: remove own" on public.sits for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.sits from anon;
grant select, insert, update, delete on public.sits to authenticated;
create trigger sits_touch before insert or update on public.sits for each row execute function public.touch_server_updated_at();
