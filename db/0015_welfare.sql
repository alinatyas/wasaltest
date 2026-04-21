-- =====================================================================
-- Migration 0015 — Wasal Welfare
--
-- Privacy-sensitive, admin-scoped welfare check-in system.
--
-- Tables:
--   * welfare_profiles  — per-(wasal,user) monitoring config
--   * welfare_checkins  — append-only "I'm OK" / admin manual check-ins
--   * welfare_alerts    — open/acknowledged/resolved alerts (admin-visible)
--   * welfare_actions   — audit log of admin actions on an alert
--
-- Visibility rules (RLS):
--   - members can SELECT/INSERT their own welfare_checkins
--   - members can SELECT their own welfare_profile + alerts
--   - ADMINS of the wasal can SELECT/INSERT/UPDATE all welfare_* rows
--   - no other member can ever read another member's welfare data
--
-- Inactivity detection:
--   - get_welfare_status(_wasal_id) RPC returns one row per monitored
--     member with last_checkin_at and days_inactive. Admins use this for
--     the dashboard.
--   - sync_welfare_alerts(_wasal_id) RPC creates an 'open' alert for each
--     monitored member whose days_inactive >= inactivity_threshold_days
--     and no open alert already exists. It also auto-resolves any open
--     alerts whose user has since checked in. Designed to be invoked from
--     the client on admin page load AND from a future cron/edge function.
--
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1. Enums --------------------------------------------------

do $$ begin
  create type public.welfare_checkin_type as enum ('im_ok', 'admin_manual');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.welfare_alert_status as enum ('open', 'acknowledged', 'resolved');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.welfare_action_type as enum (
    'contacted_member',
    'alerted_neighbor',
    'acknowledged',
    'resolved',
    'note'
  );
exception when duplicate_object then null; end $$;

-- ---------- 2. welfare_profiles ---------------------------------------

create table if not exists public.welfare_profiles (
  id                          uuid primary key default gen_random_uuid(),
  wasal_id                    uuid not null references public.wasals(id) on delete cascade,
  user_id                     uuid not null references public.profiles(id) on delete cascade,
  is_monitored                boolean not null default true,
  monitoring_reason           text,
  inactivity_threshold_days   integer not null default 3 check (inactivity_threshold_days between 1 and 60),
  nearest_neighbor_user_id    uuid references public.profiles(id) on delete set null,
  notes                       text,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  unique (wasal_id, user_id)
);

create index if not exists welfare_profiles_wasal_idx
  on public.welfare_profiles (wasal_id) where is_monitored = true;

alter table public.welfare_profiles enable row level security;

drop policy if exists welfare_profiles_select on public.welfare_profiles;
create policy welfare_profiles_select on public.welfare_profiles
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

drop policy if exists welfare_profiles_admin_write on public.welfare_profiles;
create policy welfare_profiles_admin_write on public.welfare_profiles
  for all to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()))
  with check (public.is_wasal_admin(wasal_id, auth.uid()));

-- ---------- 3. welfare_checkins ---------------------------------------

create table if not exists public.welfare_checkins (
  id              uuid primary key default gen_random_uuid(),
  wasal_id        uuid not null references public.wasals(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  checked_in_at   timestamptz not null default now(),
  checkin_type    public.welfare_checkin_type not null default 'im_ok',
  created_at      timestamptz not null default now()
);

create index if not exists welfare_checkins_wasal_user_time_idx
  on public.welfare_checkins (wasal_id, user_id, checked_in_at desc);

alter table public.welfare_checkins enable row level security;

drop policy if exists welfare_checkins_select on public.welfare_checkins;
create policy welfare_checkins_select on public.welfare_checkins
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- A user may insert their own 'im_ok' rows; admins may also insert
-- 'admin_manual' rows on behalf of a member they monitor.
drop policy if exists welfare_checkins_insert on public.welfare_checkins;
create policy welfare_checkins_insert on public.welfare_checkins
  for insert to authenticated
  with check (
    (user_id = auth.uid() and checkin_type = 'im_ok')
    or (public.is_wasal_admin(wasal_id, auth.uid()) and checkin_type = 'admin_manual')
  );

-- ---------- 4. welfare_alerts -----------------------------------------

create table if not exists public.welfare_alerts (
  id                    uuid primary key default gen_random_uuid(),
  wasal_id              uuid not null references public.wasals(id) on delete cascade,
  user_id               uuid not null references public.profiles(id) on delete cascade,
  days_inactive         integer not null default 0,
  status                public.welfare_alert_status not null default 'open',
  assigned_to_user_id   uuid references public.profiles(id) on delete set null,
  created_at            timestamptz not null default now(),
  acknowledged_at       timestamptz,
  resolved_at           timestamptz
);

-- At most one OPEN alert per (wasal, user) at any time.
create unique index if not exists welfare_alerts_open_unique
  on public.welfare_alerts (wasal_id, user_id)
  where status = 'open';

create index if not exists welfare_alerts_wasal_status_idx
  on public.welfare_alerts (wasal_id, status, created_at desc);

alter table public.welfare_alerts enable row level security;

drop policy if exists welfare_alerts_select on public.welfare_alerts;
create policy welfare_alerts_select on public.welfare_alerts
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

drop policy if exists welfare_alerts_admin_write on public.welfare_alerts;
create policy welfare_alerts_admin_write on public.welfare_alerts
  for all to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()))
  with check (public.is_wasal_admin(wasal_id, auth.uid()));

-- ---------- 5. welfare_actions (audit) --------------------------------

create table if not exists public.welfare_actions (
  id                  uuid primary key default gen_random_uuid(),
  welfare_alert_id    uuid not null references public.welfare_alerts(id) on delete cascade,
  action_by_user_id   uuid not null references public.profiles(id) on delete cascade,
  action_type         public.welfare_action_type not null,
  notes               text,
  created_at          timestamptz not null default now()
);

create index if not exists welfare_actions_alert_idx
  on public.welfare_actions (welfare_alert_id, created_at desc);

alter table public.welfare_actions enable row level security;

-- Visible to admins of the alert's wasal, or to the alert's subject user.
drop policy if exists welfare_actions_select on public.welfare_actions;
create policy welfare_actions_select on public.welfare_actions
  for select to authenticated
  using (
    exists (
      select 1 from public.welfare_alerts a
      where a.id = welfare_actions.welfare_alert_id
        and (a.user_id = auth.uid() or public.is_wasal_admin(a.wasal_id, auth.uid()))
    )
  );

drop policy if exists welfare_actions_admin_insert on public.welfare_actions;
create policy welfare_actions_admin_insert on public.welfare_actions
  for insert to authenticated
  with check (
    action_by_user_id = auth.uid()
    and exists (
      select 1 from public.welfare_alerts a
      where a.id = welfare_actions.welfare_alert_id
        and public.is_wasal_admin(a.wasal_id, auth.uid())
    )
  );

-- ---------- 6. Touch trigger for updated_at ---------------------------

create or replace function public.touch_welfare_profiles()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists welfare_profiles_touch on public.welfare_profiles;
create trigger welfare_profiles_touch
  before update on public.welfare_profiles
  for each row execute procedure public.touch_welfare_profiles();

-- ---------- 7. RPC: get_welfare_status --------------------------------
-- Returns one row per monitored member of a wasal with their last
-- check-in and computed days_inactive. SECURITY DEFINER so we can read
-- profile names regardless of caller's membership; we still gate on
-- is_wasal_admin so non-admins get nothing.

create or replace function public.get_welfare_status(_wasal_id uuid)
returns table (
  user_id                     uuid,
  display_name                text,
  avatar_url                  text,
  is_monitored                boolean,
  monitoring_reason           text,
  inactivity_threshold_days   integer,
  nearest_neighbor_user_id    uuid,
  last_checkin_at             timestamptz,
  days_inactive               integer,
  open_alert_id               uuid
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    return;
  end if;

  return query
  select
    wp.user_id,
    p.display_name,
    p.avatar_url,
    wp.is_monitored,
    wp.monitoring_reason,
    wp.inactivity_threshold_days,
    wp.nearest_neighbor_user_id,
    last_ci.checked_in_at as last_checkin_at,
    case
      when last_ci.checked_in_at is null then null::int
      else greatest(0, extract(day from (now() - last_ci.checked_in_at))::int)
    end as days_inactive,
    open_a.id as open_alert_id
  from public.welfare_profiles wp
  join public.profiles p on p.id = wp.user_id
  left join lateral (
    select c.checked_in_at
    from public.welfare_checkins c
    where c.wasal_id = wp.wasal_id and c.user_id = wp.user_id
    order by c.checked_in_at desc
    limit 1
  ) last_ci on true
  left join public.welfare_alerts open_a
    on open_a.wasal_id = wp.wasal_id
   and open_a.user_id = wp.user_id
   and open_a.status = 'open'
  where wp.wasal_id = _wasal_id
    and wp.is_monitored = true
  order by days_inactive desc nulls first, p.display_name asc;
end $$;

grant execute on function public.get_welfare_status(uuid) to authenticated;

-- ---------- 8. RPC: sync_welfare_alerts -------------------------------
-- Idempotent reconciliation. Admin-only.
--   * Opens an alert for every monitored member who is past threshold and
--     has no current open alert.
--   * Auto-resolves any open alerts whose user has checked in since the
--     alert was opened.

create or replace function public.sync_welfare_alerts(_wasal_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  opened   integer := 0;
  resolved integer := 0;
begin
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Not authorized';
  end if;

  -- Auto-resolve alerts where the user has checked in after the alert was opened.
  with to_close as (
    select a.id
    from public.welfare_alerts a
    where a.wasal_id = _wasal_id
      and a.status = 'open'
      and exists (
        select 1 from public.welfare_checkins c
        where c.wasal_id = a.wasal_id
          and c.user_id = a.user_id
          and c.checked_in_at > a.created_at
      )
  )
  update public.welfare_alerts a
     set status = 'resolved', resolved_at = now()
    from to_close
   where a.id = to_close.id;
  get diagnostics resolved = row_count;

  -- Open new alerts for monitored members past threshold without an open alert.
  with status as (
    select
      wp.user_id,
      wp.inactivity_threshold_days as threshold,
      coalesce(
        (select c.checked_in_at from public.welfare_checkins c
          where c.wasal_id = wp.wasal_id and c.user_id = wp.user_id
          order by c.checked_in_at desc limit 1),
        wp.created_at
      ) as last_seen
    from public.welfare_profiles wp
    where wp.wasal_id = _wasal_id and wp.is_monitored = true
  ),
  needs_alert as (
    select s.user_id, s.threshold,
      greatest(0, extract(day from (now() - s.last_seen))::int) as days_inactive
    from status s
    where extract(day from (now() - s.last_seen))::int >= s.threshold
      and not exists (
        select 1 from public.welfare_alerts a
        where a.wasal_id = _wasal_id and a.user_id = s.user_id and a.status = 'open'
      )
  )
  insert into public.welfare_alerts (wasal_id, user_id, days_inactive)
  select _wasal_id, n.user_id, n.days_inactive from needs_alert n;
  get diagnostics opened = row_count;

  return opened + resolved;
end $$;

grant execute on function public.sync_welfare_alerts(uuid) to authenticated;
