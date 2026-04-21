-- =====================================================================
-- Migration 0017 — Wasal Media Album (photos & videos)
--
-- Wasal-scoped, moderated media album. Files live in the private storage
-- bucket `wasal-media` with the layout:
--     {wasal_id}/{user_id}/{uuid}.{ext}
--
-- Visibility rules (RLS):
--   - members can SELECT approved media in their wasal
--   - owner can SELECT their own pending/rejected items
--   - admins can SELECT all media in their wasal (any status)
--   - members can INSERT only as themselves AND only into a wasal they
--     are an approved member of
--   - owner OR admin can UPDATE (caption / status) and DELETE
--
-- Pre-approval:
--   - public.wasals.media_preapproval_enabled — when true, new uploads
--     start as 'pending'; otherwise auto-'approved'. Enforced by trigger
--     so clients cannot bypass it.
--
-- Quota:
--   - per (wasal, user) limit of MEDIA_DAILY_LIMIT uploads in the last 24h
--     (enforced by BEFORE INSERT trigger).
--
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1. Enums --------------------------------------------------

do $$ begin
  create type public.media_kind as enum ('image', 'video');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.media_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

-- ---------- 2. Wasal-level setting -----------------------------------

alter table public.wasals
  add column if not exists media_preapproval_enabled boolean not null default false;

-- ---------- 3. media_items table -------------------------------------

create table if not exists public.media_items (
  id                uuid primary key default gen_random_uuid(),
  wasal_id          uuid not null references public.wasals(id) on delete cascade,
  uploaded_by       uuid not null references public.profiles(id) on delete cascade,
  storage_path      text not null,                       -- key inside wasal-media bucket
  file_type         public.media_kind not null,
  mime_type         text,
  size_bytes        bigint,
  caption           text,
  status            public.media_status not null default 'approved',
  reviewed_by       uuid references public.profiles(id) on delete set null,
  reviewed_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists media_items_wasal_status_idx
  on public.media_items (wasal_id, status, created_at desc);

create index if not exists media_items_uploader_idx
  on public.media_items (uploaded_by, created_at desc);

create index if not exists media_items_wasal_user_day_idx
  on public.media_items (wasal_id, uploaded_by, created_at desc);

alter table public.media_items enable row level security;

-- ---------- 4. RLS policies ------------------------------------------

-- SELECT — members see approved; owner sees their own (any status); admins see all
drop policy if exists media_items_select on public.media_items;
create policy media_items_select on public.media_items
  for select to authenticated
  using (
    (
      status = 'approved'
      and public.is_wasal_member(wasal_id, auth.uid())
    )
    or uploaded_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- INSERT — must be self AND approved member of the wasal
drop policy if exists media_items_insert on public.media_items;
create policy media_items_insert on public.media_items
  for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and public.is_wasal_member(wasal_id, auth.uid())
  );

-- UPDATE — owner OR admin (status changes are admin-only via trigger)
drop policy if exists media_items_update on public.media_items;
create policy media_items_update on public.media_items
  for update to authenticated
  using (
    uploaded_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  )
  with check (
    uploaded_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- DELETE — owner OR admin
drop policy if exists media_items_delete on public.media_items;
create policy media_items_delete on public.media_items
  for delete to authenticated
  using (
    uploaded_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- ---------- 5. Pre-approval + quota trigger --------------------------

create or replace function public.media_items_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  preapproval boolean;
  recent_count int;
  daily_limit constant int := 10;
begin
  -- Force the correct initial status based on the wasal setting.
  select coalesce(media_preapproval_enabled, false)
    into preapproval
    from public.wasals
    where id = new.wasal_id;

  if preapproval then
    new.status := 'pending';
  else
    new.status := 'approved';
  end if;

  -- Enforce quota: max `daily_limit` uploads per (wasal, user) per 24h
  select count(*) into recent_count
    from public.media_items
    where wasal_id = new.wasal_id
      and uploaded_by = new.uploaded_by
      and created_at > now() - interval '24 hours';

  if recent_count >= daily_limit then
    raise exception 'media_quota_exceeded'
      using errcode = 'check_violation',
            hint = format('Limit is %s uploads per 24h per community.', daily_limit);
  end if;

  return new;
end $$;

drop trigger if exists media_items_before_insert on public.media_items;
create trigger media_items_before_insert
  before insert on public.media_items
  for each row execute procedure public.media_items_before_insert();

-- ---------- 6. Status-change auditing on UPDATE ----------------------

-- Stamps reviewed_by / reviewed_at when an admin moves status away from
-- 'pending'. Owners can edit their own caption but cannot self-approve:
-- non-admin updates that try to change status are reverted to the old
-- value. Status changes are therefore admin-only in practice.
create or replace function public.media_items_before_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_admin boolean;
begin
  new.updated_at := now();

  if new.status is distinct from old.status then
    is_admin := public.is_wasal_admin(new.wasal_id, auth.uid());
    if not is_admin then
      -- Silently ignore status changes from non-admins.
      new.status := old.status;
    else
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
  end if;

  return new;
end $$;

drop trigger if exists media_items_before_update on public.media_items;
create trigger media_items_before_update
  before update on public.media_items
  for each row execute procedure public.media_items_before_update();

-- ---------- 7. Storage bucket: wasal-media (private) -----------------

insert into storage.buckets (id, name, public)
values ('wasal-media', 'wasal-media', false)
on conflict (id) do nothing;

-- Helper: extract wasal_id (1st path segment) from a storage object name.
-- Storage layout: {wasal_id}/{user_id}/{filename}
-- We re-use existing membership/admin helpers to keep one source of truth.

-- SELECT — approved members of the wasal can read all objects (we filter
-- pending visibility in the DB layer). Owner-only read for their own
-- pending/rejected items is also covered.
drop policy if exists "wasal-media read" on storage.objects;
create policy "wasal-media read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'wasal-media'
    and (
      -- Owner of the file (path[2] = user id)
      auth.uid()::text = (storage.foldername(name))[2]
      -- OR approved member / admin of the wasal (path[1] = wasal id)
      or public.is_wasal_member(((storage.foldername(name))[1])::uuid, auth.uid())
      or public.is_wasal_admin(((storage.foldername(name))[1])::uuid, auth.uid())
    )
  );

-- INSERT — uploader must be the user in the path AND a member of the wasal
drop policy if exists "wasal-media write own" on storage.objects;
create policy "wasal-media write own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'wasal-media'
    and auth.uid()::text = (storage.foldername(name))[2]
    and public.is_wasal_member(((storage.foldername(name))[1])::uuid, auth.uid())
  );

-- DELETE — owner OR admin of the wasal
drop policy if exists "wasal-media delete" on storage.objects;
create policy "wasal-media delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'wasal-media'
    and (
      auth.uid()::text = (storage.foldername(name))[2]
      or public.is_wasal_admin(((storage.foldername(name))[1])::uuid, auth.uid())
    )
  );

-- UPDATE — owner OR admin (rare, but allowed for metadata)
drop policy if exists "wasal-media update" on storage.objects;
create policy "wasal-media update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'wasal-media'
    and (
      auth.uid()::text = (storage.foldername(name))[2]
      or public.is_wasal_admin(((storage.foldername(name))[1])::uuid, auth.uid())
    )
  );
