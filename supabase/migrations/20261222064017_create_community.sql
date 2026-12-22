-- The community (version 33): gratitudes people choose to send to everyone, without their name.
-- A post is a copy; the private journal (public.moments) is never opened up. A post keeps its moment's id, so the phone that sent it knows it.
create table public.community_posts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null check (char_length(text) between 2 and 280),
  created_at timestamptz not null default now(),
  hidden boolean not null default false
);
comment on table public.community_posts is 'Gratitudes sent to everyone in Still. Nobody can read who wrote one: user_id and hidden are not granted to anyone.';
create index community_posts_recent on public.community_posts (created_at desc, id);
create index community_posts_user on public.community_posts (user_id, created_at);
alter table public.community_posts enable row level security;
revoke all on public.community_posts from anon, authenticated;
grant select (id, text, created_at) on public.community_posts to authenticated;
grant insert (id, text) on public.community_posts to authenticated;
grant delete on public.community_posts to authenticated;
create policy "community: read the last 30 days" on public.community_posts for select to authenticated using ((not hidden and created_at > now() - interval '30 days') or (select auth.uid()) = user_id);
create policy "community: send your own" on public.community_posts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "community: take down your own" on public.community_posts for delete to authenticated using ((select auth.uid()) = user_id);

create table public.community_reports (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
comment on table public.community_reports is 'One report per person per post. Two reports, or one from a moderator, hide the post.';
create index community_reports_user on public.community_reports (user_id);
alter table public.community_reports enable row level security;
revoke all on public.community_reports from anon, authenticated;
grant insert (post_id) on public.community_reports to authenticated;
create policy "reports: add own" on public.community_reports for insert to authenticated with check ((select auth.uid()) = user_id);

create table still_private.community_moderators (user_id uuid primary key references auth.users (id) on delete cascade);
insert into still_private.community_moderators (user_id) values ('ef3b1167-e0df-42d5-8044-618c1b9ff8b6');

-- What a post may hold, and how many a person can send in a day
create function still_private.check_community_post() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  new.text := btrim(regexp_replace(new.text, '\s+', ' ', 'g'));
  new.created_at := now();
  new.hidden := false;
  if new.text ~* '(https?://|www\.|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\+?\d[\d ().-]{7,}\d)' then
    raise exception 'No links, emails or phone numbers' using errcode = '22023';
  end if;
  if (select count(*) from public.community_posts where user_id = new.user_id and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'That is enough for one day' using errcode = '54000';
  end if;
  return new;
end $$;
revoke all on function still_private.check_community_post() from public, anon, authenticated;
create trigger community_posts_check before insert on public.community_posts for each row execute function still_private.check_community_post();

create function still_private.hide_reported_post() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists (select 1 from still_private.community_moderators where user_id = new.user_id)
     or (select count(*) from public.community_reports where post_id = new.post_id) >= 2 then
    update public.community_posts set hidden = true where id = new.post_id;
  end if;
  return null;
end $$;
revoke all on function still_private.hide_reported_post() from public, anon, authenticated;
create trigger community_reports_hide after insert on public.community_reports for each row execute function still_private.hide_reported_post();
