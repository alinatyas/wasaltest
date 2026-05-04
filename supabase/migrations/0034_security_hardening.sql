-- =====================================================================
-- Migration 0034 — Security hardening
--
-- 1. Drop dead phone/email columns from public.profiles. The columns are
--    never read in the application (email is sourced from auth.users),
--    but were SELECT-able by every approved co-member through
--    profiles_select_co_members, leaking PII.
--
-- 2. Tighten wasal_memberships SELECT so co-members can only see other
--    members whose status = 'approved'. Owners can still see their own
--    pending/declined/removed rows. Closes enumeration of pending and
--    declined memberships.
--
-- 3. Block sellers from transitioning a listing off status='deleted'.
--    Once an admin (or the seller) marks a listing deleted, only a
--    main_admin of the wasal can revive it. Closes the moderation-undo
--    attack vector where a seller could flip an admin-removed listing
--    back to 'active' via a direct PostgREST PATCH.
--
-- All steps are idempotent and safe to re-run.
-- =====================================================================

-- ----- 1. Drop dead PII columns ---------------------------------------
alter table public.profiles drop column if exists phone;
alter table public.profiles drop column if exists email;

-- ----- 2. Restrict membership visibility to approved rows -------------
drop policy if exists memberships_select on public.wasal_memberships;
create policy memberships_select on public.wasal_memberships
  for select using (
    user_id = auth.uid()
    or (
      public.is_wasal_member(wasal_id, auth.uid())
      and status = 'approved'
    )
  );

-- ----- 3. Pin marketplace status: 'deleted' is terminal for sellers ---
create or replace function public.prevent_marketplace_seller_revive_deleted()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'deleted'
     and new.status is distinct from old.status
     and not exists (
       select 1
       from public.wasal_memberships m
       where m.wasal_id = old.wasal_id
         and m.user_id = auth.uid()
         and m.status = 'approved'
         and m.role = 'main_admin'
     ) then
    raise exception 'Cannot reactivate a deleted listing.'
      using errcode = 'P0001';
  end if;

  return new;
end
$$;

drop trigger if exists marketplace_prevent_revive on public.marketplace_listings;
create trigger marketplace_prevent_revive
  before update on public.marketplace_listings
  for each row execute function public.prevent_marketplace_seller_revive_deleted();

-- ----- 4. Length CHECK constraints on user-supplied content -----------
-- Defense in depth: form-level / service-level validation can be bypassed
-- by anyone calling PostgREST directly from devtools. Database CHECK
-- constraints are the real ceiling. Limits are generous; existing data
-- is well within them (current max body lengths are < 100 chars).

alter table public.feed_posts
  drop constraint if exists feed_posts_title_length,
  add  constraint feed_posts_title_length check (title is null or length(title) <= 200),
  drop constraint if exists feed_posts_body_length,
  add  constraint feed_posts_body_length  check (body is null or length(body) <= 10000);

alter table public.marketplace_listings
  drop constraint if exists marketplace_listings_title_length,
  add  constraint marketplace_listings_title_length         check (length(title) <= 200),
  drop constraint if exists marketplace_listings_description_length,
  add  constraint marketplace_listings_description_length   check (description is null or length(description) <= 10000),
  drop constraint if exists marketplace_listings_location_text_length,
  add  constraint marketplace_listings_location_text_length check (location_text is null or length(location_text) <= 200);

alter table public.events
  drop constraint if exists events_title_length,
  add  constraint events_title_length       check (length(title) <= 200),
  drop constraint if exists events_description_length,
  add  constraint events_description_length check (description is null or length(description) <= 10000);

alter table public.direct_messages
  drop constraint if exists direct_messages_body_length,
  add  constraint direct_messages_body_length check (length(body) <= 4000);

alter table public.group_messages
  drop constraint if exists group_messages_body_length,
  add  constraint group_messages_body_length check (length(body) <= 4000);

alter table public.wasals
  drop constraint if exists wasals_name_length,
  add  constraint wasals_name_length check (length(name) <= 80);
