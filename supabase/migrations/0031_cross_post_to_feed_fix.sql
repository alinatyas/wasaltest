-- =====================================================================
-- Migration 0031 — Marketplace cross-post to feed schema fix
--
-- Redefines public.cross_post_to_feed to match the current feed_posts
-- columns and create a marketplace feed entry without relying on client-side
-- schema assumptions. Idempotent and safe to re-run.
-- =====================================================================

create or replace function public.cross_post_to_feed(p_listing_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _listing public.marketplace_listings%rowtype;
  _post_id uuid;
  _body text;
  _post_type public.feed_post_type := 'system';
begin
  if _me is null then
    raise exception 'Not authenticated' using errcode = 'P0001';
  end if;

  select * into _listing
  from public.marketplace_listings
  where id = p_listing_id;

  if not found then
    raise exception 'Marketplace listing not found.' using errcode = 'P0001';
  end if;

  if _listing.seller_id <> _me then
    raise exception 'Only the listing seller can cross-post this listing.' using errcode = 'P0001';
  end if;

  if not public.is_wasal_member(_listing.wasal_id, _me) then
    raise exception 'Only approved members can cross-post marketplace listings.' using errcode = 'P0001';
  end if;

  _body := 'Marketplace listing: ' || _listing.title ||
    case
      when nullif(trim(coalesce(_listing.description, '')), '') is not null
        then E'\n\n' || left(trim(_listing.description), 180)
      else ''
    end;

  begin
    execute $sql$
      insert into public.feed_posts (wasal_id, author_id, type, body, metadata)
      values ($1, $2, $3, $4, jsonb_build_object('marketplace_listing_id', $5))
      returning id
    $sql$
    into _post_id
    using _listing.wasal_id, _listing.seller_id, _post_type, _body, _listing.id;
  exception when undefined_column then
    insert into public.feed_posts (wasal_id, author_id, type, body)
    values (_listing.wasal_id, _listing.seller_id, _post_type, _body)
    returning id into _post_id;
  end;

  return _post_id;
end
$$;

revoke all on function public.cross_post_to_feed(uuid) from public;
grant execute on function public.cross_post_to_feed(uuid) to authenticated;

notify pgrst, 'reload schema';
