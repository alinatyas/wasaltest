-- =====================================================================
-- Migration 0009 — Repair feed_posts / feed_comments → profiles FKs
-- and force PostgREST to reload its schema cache.
--
-- Symptom this fixes:
--   GET /rest/v1/feed_posts?select=*,author:profiles!feed_posts_author_id_fkey(...)
--   → 400 PGRST200 "Could not find a relationship between 'feed_posts'
--     and 'profiles' in the schema cache"
--
-- Cause: either the FK was never created (old DB), or PostgREST cached
-- the schema before the FK existed. This script is idempotent — safe to
-- re-run any time.
-- =====================================================================

-- 1) Ensure FK feed_posts.author_id → profiles.id exists.
do $$ begin
  alter table public.feed_posts
    add constraint feed_posts_author_id_fkey
    foreign key (author_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

-- 2) Ensure FK feed_comments.author_id → profiles.id exists
--    (only if the table has been created by 0008b).
do $$ begin
  if to_regclass('public.feed_comments') is not null then
    begin
      alter table public.feed_comments
        add constraint feed_comments_author_id_fkey
        foreign key (author_id) references public.profiles(id) on delete cascade;
    exception when duplicate_object then null; end;
  end if;
end $$;

-- 3) Force PostgREST to reload its schema cache so the embed hint resolves.
notify pgrst, 'reload schema';
