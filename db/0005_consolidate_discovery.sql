-- =====================================================================
-- Migration 0005 — Consolidate Member Discovery backend
-- Run this ONCE in the Supabase SQL Editor.
--
-- This is a SAFE re-run of the changes from 0002 and 0004 because the
-- preview env shows those were never applied (FK + tables/columns missing).
-- It is fully idempotent: every statement uses IF NOT EXISTS / ON CONFLICT
-- / EXCEPTION-when-duplicate guards, so running it again is a no-op.
--
-- After running, REST schema cache is reloaded so PostgREST picks up the
-- new FK relationships and columns immediately.
-- =====================================================================

-- ---------- 1) Profile fields for discovery --------------------------
alter table public.profiles
  add column if not exists bio                  text,
  add column if not exists approx_lat           double precision,
  add column if not exists approx_lng           double precision,
  add column if not exists is_location_visible  boolean not null default false;

-- ---------- 2) FK from wasal_memberships.user_id → profiles ----------
-- This is the FK PostgREST uses to resolve the
--   profile:profiles!wasal_memberships_user_id_fkey(...)
-- embed used by membershipsService.listApprovedMembers().
do $$ begin
  alter table public.wasal_memberships
    add constraint wasal_memberships_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

-- Same for join requests (used by admin pending-requests view).
do $$ begin
  alter table public.wasal_join_requests
    add constraint wasal_join_requests_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

-- And feed posts → profiles (used by feed embeds).
do $$ begin
  alter table public.feed_posts
    add constraint feed_posts_author_id_fkey
    foreign key (author_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

-- ---------- 3) Skills catalog ----------------------------------------
create table if not exists public.skills_catalog (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  category    text,
  created_at  timestamptz not null default now()
);

create index if not exists skills_catalog_category_idx on public.skills_catalog (category);

alter table public.skills_catalog enable row level security;

drop policy if exists skills_catalog_select_all on public.skills_catalog;
create policy skills_catalog_select_all on public.skills_catalog
  for select to authenticated using (true);

insert into public.skills_catalog (name, category) values
  ('Plumbing','Trades'),('Electrical','Trades'),('Carpentry','Trades'),
  ('Painting','Trades'),('Mechanic','Trades'),
  ('Medical','Health'),('Nursing','Health'),('Mental Health','Health'),
  ('Legal','Professional'),('Accounting','Professional'),
  ('IT Support','Professional'),('Web Development','Professional'),
  ('Teaching','Education'),('Tutoring','Education'),
  ('Quran Teacher','Education'),('Arabic Teacher','Education'),
  ('Cooking','Community'),('Childcare','Community'),
  ('Elderly Care','Community'),('Translation','Community'),
  ('Driving','Community'),('Counseling','Community')
on conflict (name) do nothing;

-- ---------- 4) Discovery RLS — defence in depth ----------------------
-- Re-affirm the co-Wasal SELECT policy on profiles. Already created in
-- 0001 but re-stated here so the discovery boundary is explicit & auditable.
drop policy if exists profiles_select_co_members on public.profiles;
create policy profiles_select_co_members on public.profiles
  for select to authenticated using (
    exists (
      select 1
      from public.wasal_memberships m1
      join public.wasal_memberships m2 on m1.wasal_id = m2.wasal_id
      where m1.user_id = auth.uid() and m1.status = 'approved'
        and m2.user_id = profiles.id and m2.status = 'approved'
    )
  );

-- Memberships SELECT: caller must either be the row's user OR an approved
-- member of the same Wasal. Restated for clarity.
drop policy if exists memberships_select on public.wasal_memberships;
create policy memberships_select on public.wasal_memberships
  for select to authenticated using (
    user_id = auth.uid() or public.is_wasal_member(wasal_id, auth.uid())
  );

-- Reload PostgREST so the new FK + columns + table are visible immediately.
notify pgrst, 'reload schema';
