-- =====================================================================
-- Migration 0004 — Member Profiles & Community Discovery
-- Run AFTER 0003_wasal_zone_data.sql in the Supabase SQL Editor.
--
-- Adds:
--   1) Profile fields: bio, approx_lat/lng, is_location_visible
--   2) Reusable skills_catalog (seeded with common community skills)
--
-- Privacy notes:
--   - approx_lat/lng are intentionally "approximate" (rounded by client to
--     ~3 decimal places ≈ ~110m precision). Server stores what the client
--     sends; the visibility flag controls whether co-members can see it.
--   - Profile SELECT is already restricted to (self) OR (co-Wasal member)
--     by the policy `profiles_select_co_members` from migration 0001.
--     We intentionally do NOT split approximate-location into a separate
--     table; instead the client respects `is_location_visible`. This keeps
--     RLS simple and matches the existing skills[] precedent.
-- =====================================================================

-- ---------- 1) Extend profiles ---------------------------------------
alter table public.profiles
  add column if not exists bio                  text,
  add column if not exists approx_lat           double precision,
  add column if not exists approx_lng           double precision,
  add column if not exists is_location_visible  boolean not null default false;

comment on column public.profiles.bio is
  'Optional short bio / "What I Can Offer" description shown on member profile.';
comment on column public.profiles.approx_lat is
  'Approximate latitude (rounded by client to ~3dp ≈ ~110m). Visible only when is_location_visible=true.';
comment on column public.profiles.approx_lng is
  'Approximate longitude (rounded by client to ~3dp ≈ ~110m). Visible only when is_location_visible=true.';
comment on column public.profiles.is_location_visible is
  'When true, approx_lat/lng may be displayed to co-Wasal members.';

-- ---------- 2) Skills catalog ----------------------------------------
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

-- (No insert/update policies — catalog is curated server-side for now.)

-- Seed common community skills. Idempotent via ON CONFLICT.
insert into public.skills_catalog (name, category) values
  ('Plumbing',        'Trades'),
  ('Electrical',      'Trades'),
  ('Carpentry',       'Trades'),
  ('Painting',        'Trades'),
  ('Mechanic',        'Trades'),
  ('Medical',         'Health'),
  ('Nursing',         'Health'),
  ('Mental Health',   'Health'),
  ('Legal',           'Professional'),
  ('Accounting',      'Professional'),
  ('IT Support',      'Professional'),
  ('Web Development', 'Professional'),
  ('Teaching',        'Education'),
  ('Tutoring',        'Education'),
  ('Quran Teacher',   'Education'),
  ('Arabic Teacher',  'Education'),
  ('Cooking',         'Community'),
  ('Childcare',       'Community'),
  ('Elderly Care',    'Community'),
  ('Translation',     'Community'),
  ('Driving',         'Community'),
  ('Counseling',      'Community')
on conflict (name) do nothing;

notify pgrst, 'reload schema';
