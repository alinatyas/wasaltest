-- =====================================================================
-- Migration 0014 — Events & Invitations
--
-- Adds Wasal-scoped event/invitation system:
--   * events                — one row per invitation/event in a wasal
--   * event_audiences       — audience targeting (all_members / selected_*)
--   * event_rsvps           — per-user response (attending / regrets)
--
-- Pinning to the feed is supported via the existing feed_posts.pinned
-- mechanism: when an admin pins an event, we also write a feed_post of
-- type 'announcement' linked back to the event via title/body. This
-- avoids duplicating the pinning system.
--
-- All tables are RLS-locked so that:
--   - only approved members of the wasal can SELECT events
--   - only approved members can INSERT events (creator must be themselves)
--   - audience rows readable by approved members of the parent event's wasal
--   - rsvps readable by approved members; only own row writable
--   - is_pinned can only be toggled by admins (enforced by trigger)
--
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1. Enums --------------------------------------------------

do $$ begin
  create type public.event_type as enum (
    'wedding',
    'birth',
    'aqiqa',
    'graduation',
    'condolences',
    'religious',
    'gathering',
    'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.event_audience_type as enum (
    'all_members',
    'selected_families',
    'selected_members'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.event_rsvp_status as enum ('attending', 'regrets');
exception when duplicate_object then null; end $$;

-- ---------- 2. events -------------------------------------------------

create table if not exists public.events (
  id              uuid primary key default gen_random_uuid(),
  wasal_id        uuid not null references public.wasals(id) on delete cascade,
  created_by      uuid not null references public.profiles(id) on delete cascade,
  event_type      public.event_type not null default 'gathering',
  title           text not null,
  description     text,
  location_label  text,
  starts_at       timestamptz not null,
  ends_at         timestamptz,
  is_pinned       boolean not null default false,
  feed_post_id    uuid references public.feed_posts(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists events_wasal_starts_idx
  on public.events (wasal_id, starts_at desc);

create index if not exists events_wasal_pinned_idx
  on public.events (wasal_id, is_pinned)
  where is_pinned = true;

alter table public.events enable row level security;

drop policy if exists events_select on public.events;
create policy events_select on public.events
  for select to authenticated
  using (public.is_wasal_member(wasal_id, auth.uid()));

drop policy if exists events_insert on public.events;
create policy events_insert on public.events
  for insert to authenticated
  with check (
    public.is_wasal_member(wasal_id, auth.uid())
    and created_by = auth.uid()
  );

drop policy if exists events_update on public.events;
create policy events_update on public.events
  for update to authenticated
  using (
    created_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  )
  with check (
    created_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

drop policy if exists events_delete on public.events;
create policy events_delete on public.events
  for delete to authenticated
  using (
    created_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- Only admins may toggle is_pinned. Enforced by a BEFORE UPDATE trigger
-- so creators can edit their event details but cannot self-promote.
create or replace function public.events_guard_pin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.is_pinned is distinct from old.is_pinned)
     and not public.is_wasal_admin(new.wasal_id, auth.uid()) then
    raise exception 'only wasal admins can pin events';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_events_guard_pin on public.events;
create trigger trg_events_guard_pin
  before update on public.events
  for each row execute function public.events_guard_pin();

-- ---------- 3. event_audiences ---------------------------------------
-- For 'all_members' there's a single row with target_user_id = NULL.
-- For 'selected_members' / 'selected_families' there's one row per
-- targeted user (we treat 'family' targeting as the selection of a
-- profile whose account_type = 'family').

create table if not exists public.event_audiences (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references public.events(id) on delete cascade,
  audience_type   public.event_audience_type not null,
  target_user_id  uuid references public.profiles(id) on delete cascade,
  created_at      timestamptz not null default now(),
  unique (event_id, target_user_id)
);

create index if not exists event_audiences_event_idx
  on public.event_audiences (event_id);
create index if not exists event_audiences_user_idx
  on public.event_audiences (target_user_id);

alter table public.event_audiences enable row level security;

drop policy if exists event_audiences_select on public.event_audiences;
create policy event_audiences_select on public.event_audiences
  for select to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_audiences.event_id
        and public.is_wasal_member(e.wasal_id, auth.uid())
    )
  );

drop policy if exists event_audiences_insert on public.event_audiences;
create policy event_audiences_insert on public.event_audiences
  for insert to authenticated
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_audiences.event_id
        and (e.created_by = auth.uid() or public.is_wasal_admin(e.wasal_id, auth.uid()))
    )
  );

drop policy if exists event_audiences_delete on public.event_audiences;
create policy event_audiences_delete on public.event_audiences
  for delete to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_audiences.event_id
        and (e.created_by = auth.uid() or public.is_wasal_admin(e.wasal_id, auth.uid()))
    )
  );

-- ---------- 4. event_rsvps -------------------------------------------

create table if not exists public.event_rsvps (
  event_id        uuid not null references public.events(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  response_status public.event_rsvp_status not null,
  responded_at    timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists event_rsvps_event_idx
  on public.event_rsvps (event_id, response_status);

alter table public.event_rsvps enable row level security;

drop policy if exists event_rsvps_select on public.event_rsvps;
create policy event_rsvps_select on public.event_rsvps
  for select to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_rsvps.event_id
        and public.is_wasal_member(e.wasal_id, auth.uid())
    )
  );

drop policy if exists event_rsvps_upsert_own on public.event_rsvps;
create policy event_rsvps_upsert_own on public.event_rsvps
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.events e
      where e.id = event_rsvps.event_id
        and public.is_wasal_member(e.wasal_id, auth.uid())
        and (
          -- 'all_members' audience → anyone in the wasal can RSVP.
          exists (
            select 1 from public.event_audiences a
            where a.event_id = e.id
              and a.audience_type = 'all_members'
          )
          -- Or the user is explicitly invited.
          or exists (
            select 1 from public.event_audiences a
            where a.event_id = e.id
              and a.target_user_id = auth.uid()
          )
        )
    )
  );

drop policy if exists event_rsvps_update_own on public.event_rsvps;
create policy event_rsvps_update_own on public.event_rsvps
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists event_rsvps_delete_own on public.event_rsvps;
create policy event_rsvps_delete_own on public.event_rsvps
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------- 5. RPC helpers -------------------------------------------

-- Aggregate attending count + viewer's own rsvp + invited flag for one event.
create or replace function public.get_event_stats(_event_id uuid)
returns table (
  attending_count int,
  regrets_count int,
  my_response public.event_rsvp_status,
  is_invited boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((select count(*)::int from public.event_rsvps r
              where r.event_id = _event_id and r.response_status = 'attending'), 0),
    coalesce((select count(*)::int from public.event_rsvps r
              where r.event_id = _event_id and r.response_status = 'regrets'), 0),
    (select r.response_status from public.event_rsvps r
      where r.event_id = _event_id and r.user_id = auth.uid() limit 1),
    exists (
      select 1 from public.event_audiences a
      where a.event_id = _event_id
        and (a.audience_type = 'all_members' or a.target_user_id = auth.uid())
    )
$$;

grant execute on function public.get_event_stats(uuid) to authenticated;
