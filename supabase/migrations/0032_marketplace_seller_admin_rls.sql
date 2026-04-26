-- =====================================================================
-- Migration 0032 — Tighter marketplace seller/admin RLS
--
-- Recreates marketplace_listings policies so approved Wasal membership is
-- required for reads/creates, sellers manage their own listings, and main
-- admins can moderate only status. Idempotent and safe to re-run.
-- =====================================================================

alter table public.marketplace_listings enable row level security;

create or replace function public.prevent_marketplace_admin_content_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.seller_id is distinct from auth.uid()
     and exists (
       select 1
       from public.wasal_memberships m
       where m.wasal_id = old.wasal_id
         and m.user_id = auth.uid()
         and m.status = 'approved'
         and m.role = 'main_admin'
     )
     and (
       new.title is distinct from old.title
       or new.category is distinct from old.category
       or new.price_cents is distinct from old.price_cents
       or new.currency is distinct from old.currency
       or new.negotiable is distinct from old.negotiable
       or new.description is distinct from old.description
       or new.location_text is distinct from old.location_text
       or new.created_at is distinct from old.created_at
     ) then
    raise exception 'Admins can only update listing moderation status.' using errcode = 'P0001';
  end if;

  return new;
end
$$;

drop trigger if exists marketplace_admin_content_guard on public.marketplace_listings;
create trigger marketplace_admin_content_guard
  before update on public.marketplace_listings
  for each row execute function public.prevent_marketplace_admin_content_change();

drop policy if exists marketplace_listings_select on public.marketplace_listings;
drop policy if exists marketplace_listings_insert on public.marketplace_listings;
drop policy if exists marketplace_listings_update on public.marketplace_listings;
drop policy if exists marketplace_listings_delete on public.marketplace_listings;

create policy marketplace_listings_select on public.marketplace_listings
  for select to authenticated
  using (
    exists (
      select 1
      from public.wasal_memberships m
      where m.wasal_id = marketplace_listings.wasal_id
        and m.user_id = auth.uid()
        and m.status = 'approved'
    )
  );

create policy marketplace_listings_insert on public.marketplace_listings
  for insert to authenticated
  with check (
    seller_id = auth.uid()
    and exists (
      select 1
      from public.wasal_memberships m
      where m.wasal_id = marketplace_listings.wasal_id
        and m.user_id = auth.uid()
        and m.status = 'approved'
    )
  );

create policy marketplace_listings_update on public.marketplace_listings
  for update to authenticated
  using (
    seller_id = auth.uid()
    or exists (
      select 1
      from public.wasal_memberships m
      where m.wasal_id = marketplace_listings.wasal_id
        and m.user_id = auth.uid()
        and m.status = 'approved'
        and m.role = 'main_admin'
    )
  )
  with check (
    seller_id = auth.uid()
    or exists (
      select 1
      from public.wasal_memberships m
      where m.wasal_id = marketplace_listings.wasal_id
        and m.user_id = auth.uid()
        and m.status = 'approved'
        and m.role = 'main_admin'
    )
  );

create policy marketplace_listings_delete on public.marketplace_listings
  for delete to authenticated
  using (
    seller_id = auth.uid()
    or exists (
      select 1
      from public.wasal_memberships m
      where m.wasal_id = marketplace_listings.wasal_id
        and m.user_id = auth.uid()
        and m.status = 'approved'
        and m.role = 'main_admin'
    )
  );

notify pgrst, 'reload schema';
