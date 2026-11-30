-- Nightly review: one reflection per entry you chose to sit with, answering one question about it.
-- Same shape as mind_entries: the phone makes the id, keeps the working copy and syncs by server_updated_at.
create table public.reflections (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_id uuid not null,
  entry_kind text not null check (entry_kind in ('gratitude', 'others', 'angry', 'afraid', 'selfish', 'resentful')),
  day date not null,
  question text not null check (char_length(question) >= 1 and char_length(question) <= 300),
  text text not null check (char_length(text) >= 1 and char_length(text) <= 4000),
  at timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

comment on table public.reflections is 'Nightly review answers from Still 2. entry_id points at a row in moments (gratitude) or mind_entries (the other kinds). The phone keeps the working copy; this is the master copy.';

create index reflections_user_server_idx on public.reflections (user_id, server_updated_at);

create trigger reflections_touch before insert or update on public.reflections
  for each row execute function public.touch_server_updated_at();

alter table public.reflections enable row level security;

create policy "reflections: read own" on public.reflections for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "reflections: add own" on public.reflections for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "reflections: edit own" on public.reflections for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "reflections: remove own" on public.reflections for delete to authenticated
  using ((select auth.uid()) = user_id);
