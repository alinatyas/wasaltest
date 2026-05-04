-- =====================================================================
-- Migration 0035 — Batch event stats
--
-- The single-event get_event_stats(_event_id uuid) RPC is invoked once per
-- event when listing events, producing N round-trips. This migration adds
-- a batch variant that takes a uuid[] and returns one row per event.
-- The single-event function is left in place for detail screens.
--
-- Mirrors the row shape of get_event_stats plus an event_id column so
-- callers can index by event.
-- =====================================================================

create or replace function public.get_event_stats_batch(_event_ids uuid[])
returns table (
  event_id uuid,
  attending_count integer,
  regrets_count integer,
  my_response event_rsvp_status,
  is_invited boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with ids as (select unnest(_event_ids) as event_id)
  select
    ids.event_id,
    coalesce((
      select count(*)::int from public.event_rsvps r
      where r.event_id = ids.event_id and r.response_status = 'attending'
    ), 0) as attending_count,
    coalesce((
      select count(*)::int from public.event_rsvps r
      where r.event_id = ids.event_id and r.response_status = 'regrets'
    ), 0) as regrets_count,
    (
      select r.response_status from public.event_rsvps r
      where r.event_id = ids.event_id and r.user_id = auth.uid() limit 1
    ) as my_response,
    exists (
      select 1 from public.event_audiences a
      where a.event_id = ids.event_id
        and (a.audience_type = 'all_members' or a.target_user_id = auth.uid())
    ) as is_invited
  from ids;
$$;
