-- =====================================================================
-- Migration 0021 — Neighborhood Marketplace ("Yard Sale")
--
-- Wasal-scoped peer-to-peer listings. Strictly within one Wasal:
--   - Only approved members can create listings in their Wasal
--   - Listings are visible only to approved members of that Wasal
--   - Buyers contact sellers via the existing private DM (`get_or_create_dm`)
--   - No payments, no checkout, no public comments, no cross-Wasal browse
--
-- Storage: private bucket `marketplace-media`, layout
--   {wasal_id}/{seller_id}/{listing_id}/{uuid}.{ext}
-- Mirrors the pattern from migration 0017 (`wasal-media`).
--
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1. Enums --------------------------------------------------

do $$ begin
  create type public.marketplace_category as enum
    ('vehicles', 'real_estate', 'land', 'furniture', 'electronics', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.marketplace_status as enum ('active', 'sold', 'deleted');
exception when duplicate_object then null; end $$;

-- ---------- 2. marketplace_listings ----------------------------------

create table if not exists public.marketplace_listings (
  id              uuid primary key default gen_random_uuid(),
  wasal_id        uuid not null references public.wasals(id)   on delete cascade,
  seller_id       uuid not null references public.profiles(id) on delete cascade,
  title           text not null check (char_length(title) between 2 and 120),
  category        public.marketplace_category not null,
  price_cents     bigint not null check (price_cents >= 0),
  currency        text   not null default 'AED'
                          check (currency in ('AED', 'USD', 'EUR', 'SAR')),
  negotiable      boolean not null default false,
  description     text,
  location_text   text,
  status          public.marketplace_status not null default 'active',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists marketplace_listings_wasal_status_idx
  on public.marketplace_listings (wasal_id, status, created_at desc);
create index if not exists marketplace_listings_seller_idx
  on public.marketplace_listings (seller_id, created_at desc);
create index if not exists marketplace_listings_category_idx
  on public.marketplace_listings (wasal_id, category, status, created_at desc);

alter table public.marketplace_listings enable row level security;

-- updated_at trigger
create or replace function public.marketplace_listings_touch()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists marketplace_listings_touch on public.marketplace_listings;
create trigger marketplace_listings_touch
  before update on public.marketplace_listings
  for each row execute procedure public.marketplace_listings_touch();

-- ---------- 3. marketplace_images ------------------------------------

create table if not exists public.marketplace_images (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references public.marketplace_listings(id) on delete cascade,
  storage_path  text not null,
  ord           int  not null default 0,    -- display order 0..4
  created_at    timestamptz not null default now()
);

create index if not exists marketplace_images_listing_idx
  on public.marketplace_images (listing_id, ord);

alter table public.marketplace_images enable row level security;

-- Hard cap: max 5 images per listing
create or replace function public.marketplace_images_cap()
returns trigger language plpgsql as $$
declare existing int;
begin
  select count(*) into existing
    from public.marketplace_images
    where listing_id = new.listing_id;
  if existing >= 5 then
    raise exception 'marketplace_image_cap_exceeded'
      using errcode = 'check_violation',
            hint = 'A listing can have at most 5 images.';
  end if;
  return new;
end $$;

drop trigger if exists marketplace_images_cap on public.marketplace_images;
create trigger marketplace_images_cap
  before insert on public.marketplace_images
  for each row execute procedure public.marketplace_images_cap();

-- ---------- 4. RLS — marketplace_listings ----------------------------

-- SELECT: any approved member of the Wasal sees active/sold listings.
-- Sellers always see their own (any status incl. deleted). Admins see all.
drop policy if exists marketplace_listings_select on public.marketplace_listings;
create policy marketplace_listings_select on public.marketplace_listings
  for select to authenticated
  using (
    seller_id = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
    or (
      status <> 'deleted'
      and public.is_wasal_member(wasal_id, auth.uid())
    )
  );

-- INSERT: must be self + approved member of the Wasal
drop policy if exists marketplace_listings_insert on public.marketplace_listings;
create policy marketplace_listings_insert on public.marketplace_listings
  for insert to authenticated
  with check (
    seller_id = auth.uid()
    and public.is_wasal_member(wasal_id, auth.uid())
  );

-- UPDATE: seller (manage own) OR admin (moderation)
drop policy if exists marketplace_listings_update on public.marketplace_listings;
create policy marketplace_listings_update on public.marketplace_listings
  for update to authenticated
  using (
    seller_id = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  )
  with check (
    seller_id = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- DELETE: seller OR admin (we soft-delete via status='deleted' in app code,
-- but allow hard delete for admin moderation/cleanup)
drop policy if exists marketplace_listings_delete on public.marketplace_listings;
create policy marketplace_listings_delete on public.marketplace_listings
  for delete to authenticated
  using (
    seller_id = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- ---------- 5. RLS — marketplace_images ------------------------------

-- SELECT: anyone who can SELECT the parent listing
drop policy if exists marketplace_images_select on public.marketplace_images;
create policy marketplace_images_select on public.marketplace_images
  for select to authenticated
  using (
    exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id
        and (
          l.seller_id = auth.uid()
          or public.is_wasal_admin(l.wasal_id, auth.uid())
          or (l.status <> 'deleted' and public.is_wasal_member(l.wasal_id, auth.uid()))
        )
    )
  );

-- INSERT: only seller of the parent listing
drop policy if exists marketplace_images_insert on public.marketplace_images;
create policy marketplace_images_insert on public.marketplace_images
  for insert to authenticated
  with check (
    exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id
        and l.seller_id = auth.uid()
        and public.is_wasal_member(l.wasal_id, auth.uid())
    )
  );

-- DELETE: seller OR wasal admin
drop policy if exists marketplace_images_delete on public.marketplace_images;
create policy marketplace_images_delete on public.marketplace_images
  for delete to authenticated
  using (
    exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id
        and (
          l.seller_id = auth.uid()
          or public.is_wasal_admin(l.wasal_id, auth.uid())
        )
    )
  );

-- ---------- 6. Storage bucket: marketplace-media ---------------------

insert into storage.buckets (id, name, public)
values ('marketplace-media', 'marketplace-media', false)
on conflict (id) do nothing;

-- Path layout: {wasal_id}/{seller_id}/{listing_id}/{filename}
-- foldername(name) returns text[] of segments.

-- SELECT: owner of the file OR approved member/admin of the wasal
drop policy if exists "marketplace-media read" on storage.objects;
create policy "marketplace-media read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'marketplace-media'
    and (
      auth.uid()::text = (storage.foldername(name))[2]
      or public.is_wasal_member(((storage.foldername(name))[1])::uuid, auth.uid())
      or public.is_wasal_admin(((storage.foldername(name))[1])::uuid, auth.uid())
    )
  );

-- INSERT: must be the user-segment owner AND a member of the wasal
drop policy if exists "marketplace-media write own" on storage.objects;
create policy "marketplace-media write own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'marketplace-media'
    and auth.uid()::text = (storage.foldername(name))[2]
    and public.is_wasal_member(((storage.foldername(name))[1])::uuid, auth.uid())
  );

-- DELETE: owner OR wasal admin
drop policy if exists "marketplace-media delete" on storage.objects;
create policy "marketplace-media delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'marketplace-media'
    and (
      auth.uid()::text = (storage.foldername(name))[2]
      or public.is_wasal_admin(((storage.foldername(name))[1])::uuid, auth.uid())
    )
  );

-- UPDATE: owner OR wasal admin (rare metadata changes)
drop policy if exists "marketplace-media update" on storage.objects;
create policy "marketplace-media update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'marketplace-media'
    and (
      auth.uid()::text = (storage.foldername(name))[2]
      or public.is_wasal_admin(((storage.foldername(name))[1])::uuid, auth.uid())
    )
  );
