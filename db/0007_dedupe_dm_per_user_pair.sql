-- =====================================================================
-- Migration 0007 — Enforce one DM conversation per user pair (globally)
-- Idempotent. Run once in Supabase SQL Editor.
--
-- Problem: get_or_create_dm previously deduped by (wasal_id + pair),
-- so the same two users could have multiple conversations. We also had
-- no DB-level guard, so concurrent calls could race.
--
-- Fix: dedupe on the user pair only, and enforce uniqueness in the DB.
-- =====================================================================

-- 1) Clean up any existing duplicates BEFORE adding the unique index.
--    For each pair of users that share more than one conversation, keep
--    the oldest one and merge the others' messages + participants into it.
do $$
declare
  r record;
  keep_id uuid;
begin
  for r in
    select least(p1.user_id, p2.user_id)    as u_a,
           greatest(p1.user_id, p2.user_id) as u_b,
           array_agg(distinct p1.conversation_id order by p1.conversation_id) as conv_ids
    from public.direct_conversation_participants p1
    join public.direct_conversation_participants p2
      on p1.conversation_id = p2.conversation_id
     and p1.user_id < p2.user_id
    group by 1, 2
    having count(distinct p1.conversation_id) > 1
  loop
    -- Keep the first (oldest by uuid sort is fine; pick by created_at to be safe)
    select id into keep_id
    from public.direct_conversations
    where id = any(r.conv_ids)
    order by created_at asc
    limit 1;

    -- Move messages from the dupes into the kept conversation
    update public.direct_messages
       set conversation_id = keep_id
     where conversation_id = any(r.conv_ids)
       and conversation_id <> keep_id;

    -- Delete the dupe conversations (cascades to participants)
    delete from public.direct_conversations
     where id = any(r.conv_ids)
       and id <> keep_id;
  end loop;
end $$;

-- 2) Materialize the canonical pair (least, greatest) per conversation
--    in a small helper view that we can index for uniqueness.
--
--    We can't put a unique constraint directly on participant tuples, so we
--    use a unique INDEX on a derived table approach: a unique partial index
--    on a generated column built from a small helper table.
--
--    Simpler approach: a trigger that maintains a `direct_conversation_pairs`
--    table with a unique (u_a, u_b) constraint.

create table if not exists public.direct_conversation_pairs (
  conversation_id uuid primary key references public.direct_conversations(id) on delete cascade,
  u_a uuid not null,
  u_b uuid not null,
  constraint dm_pair_ordered check (u_a < u_b),
  unique (u_a, u_b)
);

alter table public.direct_conversation_pairs enable row level security;

drop policy if exists dm_pairs_select on public.direct_conversation_pairs;
create policy dm_pairs_select on public.direct_conversation_pairs
  for select to authenticated using (
    exists (
      select 1 from public.direct_conversation_participants
      where conversation_id = direct_conversation_pairs.conversation_id
        and user_id = auth.uid()
    )
  );

-- Backfill from existing conversations
insert into public.direct_conversation_pairs (conversation_id, u_a, u_b)
select dc.id,
       least(p1.user_id, p2.user_id),
       greatest(p1.user_id, p2.user_id)
from public.direct_conversations dc
join public.direct_conversation_participants p1 on p1.conversation_id = dc.id
join public.direct_conversation_participants p2
  on p2.conversation_id = dc.id and p2.user_id > p1.user_id
on conflict (conversation_id) do nothing;

-- 3) Replace get_or_create_dm: dedupe on user pair (ignoring wasal),
--    still require both users to be approved members of the same wasal
--    (so the conversation is created in the context of a wasal they share),
--    and write the pair row to enforce uniqueness atomically.
create or replace function public.get_or_create_dm(_wasal_id uuid, _other_user uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _conv uuid;
  _u_a uuid;
  _u_b uuid;
begin
  if _me is null then raise exception 'Not authenticated'; end if;
  if _me = _other_user then raise exception 'Cannot DM yourself'; end if;
  if not public.is_wasal_member(_wasal_id, _me)
     or not public.is_wasal_member(_wasal_id, _other_user) then
    raise exception 'Both users must be approved members of the wasal';
  end if;

  _u_a := least(_me, _other_user);
  _u_b := greatest(_me, _other_user);

  -- 1) Reuse if a conversation already exists for this pair (ANY wasal).
  select conversation_id into _conv
  from public.direct_conversation_pairs
  where u_a = _u_a and u_b = _u_b;

  if _conv is not null then return _conv; end if;

  -- 2) Create new conversation + participants + pair row.
  insert into public.direct_conversations (wasal_id) values (_wasal_id) returning id into _conv;
  insert into public.direct_conversation_participants (conversation_id, user_id)
    values (_conv, _me), (_conv, _other_user);

  -- The unique index on (u_a, u_b) makes this race-safe: a concurrent caller
  -- will fail here, we catch it and return the winner.
  begin
    insert into public.direct_conversation_pairs (conversation_id, u_a, u_b)
      values (_conv, _u_a, _u_b);
  exception when unique_violation then
    -- Roll back our just-created conversation and return the existing one
    delete from public.direct_conversations where id = _conv;
    select conversation_id into _conv
    from public.direct_conversation_pairs
    where u_a = _u_a and u_b = _u_b;
  end;

  return _conv;
end $$;

notify pgrst, 'reload schema';
