-- =====================================================================
-- Migration 0033 — Immutable marketplace listing ownership
--
-- Prevents updates from changing a marketplace listing's Wasal or seller,
-- preserving ownership and scope invariants. Idempotent and safe to re-run.
-- =====================================================================

create or replace function public.prevent_marketplace_identity_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.wasal_id is distinct from old.wasal_id
     or new.seller_id is distinct from old.seller_id then
    raise exception 'Cannot change listing ownership or Wasal' using errcode = 'P0001';
  end if;

  return new;
end
$$;

drop trigger if exists marketplace_identity_guard on public.marketplace_listings;
create trigger marketplace_identity_guard
  before update on public.marketplace_listings
  for each row execute function public.prevent_marketplace_identity_change();
