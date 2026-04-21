-- =====================================================================
-- Migration 0008b — Feed comments, pinned_until, gathering-point updates,
-- and a richer welcome post body.
-- RUN AFTER 0008a has committed.
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1) pinned_until on feed_posts ----------------------------
alter table public.feed_posts
  add column if not exists pinned_until timestamptz;

-- Composite index so the inbox-style "pinned first, then newest" sort is fast.
create index if not exists feed_posts_pinned_idx
  on public.feed_posts (wasal_id, pinned desc, created_at desc);

-- ---------- 2) feed_comments ----------------------------------------
create table if not exists public.feed_comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.feed_posts(id) on delete cascade,
  author_id   uuid not null references auth.users(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  created_at  timestamptz not null default now()
);

-- FK to profiles so PostgREST can resolve "author:profiles!feed_comments_author_id_fkey".
do $$ begin
  alter table public.feed_comments
    add constraint feed_comments_author_id_fkey
    foreign key (author_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

create index if not exists feed_comments_post_idx
  on public.feed_comments (post_id, created_at);

alter table public.feed_comments enable row level security;

-- A user can read comments only on posts in a Wasal they belong to.
drop policy if exists feed_comments_select_member on public.feed_comments;
create policy feed_comments_select_member on public.feed_comments
  for select to authenticated using (
    exists (
      select 1 from public.feed_posts p
      where p.id = feed_comments.post_id
        and public.is_wasal_member(p.wasal_id, auth.uid())
    )
  );

-- A user can comment only on posts in a Wasal they belong to,
-- and the author_id must be themselves.
drop policy if exists feed_comments_insert_member on public.feed_comments;
create policy feed_comments_insert_member on public.feed_comments
  for insert to authenticated with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.feed_posts p
      where p.id = feed_comments.post_id
        and public.is_wasal_member(p.wasal_id, auth.uid())
    )
  );

-- Authors can delete their own comments; admins of the Wasal can delete any.
drop policy if exists feed_comments_delete on public.feed_comments;
create policy feed_comments_delete on public.feed_comments
  for delete to authenticated using (
    author_id = auth.uid()
    or exists (
      select 1 from public.feed_posts p
      where p.id = feed_comments.post_id
        and public.is_wasal_admin(p.wasal_id, auth.uid())
    )
  );

-- ---------- 3) Allow admins to insert 'update' posts -----------------
-- Re-create the feed insert policy: admins may post any type;
-- members may post 'question' only. (Welcome posts are inserted by a
-- SECURITY DEFINER trigger and bypass RLS.)
drop policy if exists feed_insert on public.feed_posts;
create policy feed_insert on public.feed_posts
  for insert to authenticated with check (
    author_id = auth.uid()
    and public.is_wasal_member(wasal_id, auth.uid())
    and (
      public.is_wasal_admin(wasal_id, auth.uid())
      or type = 'question'
    )
  );

-- ---------- 4) Richer welcome post body ------------------------------
-- Includes account type and zone label when available.
create or replace function public.handle_join_request_decision()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _name  text;
  _kind  text;
  _zone  text;
  _body  text;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    insert into public.wasal_memberships (wasal_id, user_id, role, status, joined_at)
    values (new.wasal_id, new.user_id, 'member', 'approved', now())
    on conflict (wasal_id, user_id)
    do update set status = 'approved', joined_at = excluded.joined_at;

    select coalesce(p.display_name, 'A new member'),
           p.account_type::text,
           p.zone_label
      into _name, _kind, _zone
    from public.profiles p where p.id = new.user_id;

    _body := _name || ' just joined the community 👋';
    if _kind is not null then
      _body := _body || ' · ' ||
        case when _kind = 'family' then 'Family account' else 'Individual account' end;
    end if;
    if _zone is not null and length(_zone) > 0 then
      _body := _body || ' · ' || _zone;
    end if;

    insert into public.feed_posts (wasal_id, author_id, type, body)
    values (new.wasal_id, coalesce(new.reviewed_by, new.user_id), 'welcome', _body);
  end if;
  return new;
end $$;

-- ---------- 5) Realtime ----------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.feed_comments;
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
