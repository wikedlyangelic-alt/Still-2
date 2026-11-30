-- Reflections log: one review per night (the day's future-vs-past balance, saved when you close the day),
-- and each reflection keeps a copy of the entry it was about, so the log stands on its own.
create table public.reviews (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  future integer not null default 0 check (future >= 0),
  past integer not null default 0 check (past >= 0),
  counts jsonb not null default '{}'::jsonb,
  at timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  server_updated_at timestamptz not null default now()
);

comment on table public.reviews is 'Still 2 nightly reviews (Reflections). future = gratitude + thinking of others; past = angry + afraid + selfish + resentful, counted for that day when it was closed.';

create index reviews_user_server_idx on public.reviews (user_id, server_updated_at);

create trigger reviews_touch before insert or update on public.reviews
  for each row execute function public.touch_server_updated_at();

alter table public.reviews enable row level security;

create policy "reviews: read own" on public.reviews for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "reviews: add own" on public.reviews for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "reviews: edit own" on public.reviews for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "reviews: remove own" on public.reviews for delete to authenticated
  using ((select auth.uid()) = user_id);

-- reflections had no rows yet when this ran (version 10 was not live), so the new required column needs no default
alter table public.reflections
  add column review_id uuid,
  add column entry_text text not null check (char_length(entry_text) >= 1 and char_length(entry_text) <= 4000);

comment on column public.reflections.entry_text is 'A copy of the entry as it read when you reflected on it, so the Reflections log keeps it even if the entry changes.';
