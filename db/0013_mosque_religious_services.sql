-- =====================================================================
-- Migration 0013 — Mosque Religious Services
--
-- Scope: Adds the backend needed for the religious-services module that
-- is shown ONLY for wasals where gathering_point_type = 'mosque'.
--
-- Tables introduced:
--   * mosque_settings              — per-wasal mosque-only config
--   * mosque_schedules             — daily prayers, classes, events,
--                                    Ramadan-special, Iftar entries
--   * prayer_notification_prefs    — per-user-per-mosque notification toggles
--   * iftar_signups                — lightweight RSVP for Iftar entries
--
-- All tables RLS-locked: only approved members of the (mosque) wasal can
-- read; only mosque admins can write the shared content. Notification
-- prefs are per-user, Iftar signups per-user.
--
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1. Enums --------------------------------------------------

do $$ begin
  create type public.mosque_schedule_category as enum (
    'daily_prayer',
    'ramadan_special',
    'class',
    'event',
    'iftar'
  );
exception when duplicate_object then null; end $$;

-- ---------- 2. mosque_settings ---------------------------------------
-- One row per mosque-type wasal. Stores Imam pointer + calc method.

create table if not exists public.mosque_settings (
  wasal_id           uuid primary key references public.wasals(id) on delete cascade,
  imam_user_id       uuid references public.profiles(id) on delete set null,
  calc_method        text not null default 'MWL',   -- e.g. MWL, ISNA, Egypt, Makkah
  asr_method         text not null default 'Standard', -- Standard | Hanafi
  timezone           text,                            -- IANA tz, e.g. 'Asia/Riyadh'
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

alter table public.mosque_settings enable row level security;

drop policy if exists mosque_settings_select on public.mosque_settings;
create policy mosque_settings_select on public.mosque_settings
  for select to authenticated
  using (public.is_wasal_member(wasal_id, auth.uid()));

drop policy if exists mosque_settings_upsert on public.mosque_settings;
create policy mosque_settings_upsert on public.mosque_settings
  for insert to authenticated
  with check (public.is_wasal_admin(wasal_id, auth.uid()));

drop policy if exists mosque_settings_update on public.mosque_settings;
create policy mosque_settings_update on public.mosque_settings
  for update to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()))
  with check (public.is_wasal_admin(wasal_id, auth.uid()));

-- ---------- 3. mosque_schedules --------------------------------------
-- Calendar entries for prayers / classes / events / Ramadan / Iftar.

create table if not exists public.mosque_schedules (
  id                 uuid primary key default gen_random_uuid(),
  wasal_id           uuid not null references public.wasals(id) on delete cascade,
  category           public.mosque_schedule_category not null,
  title              text not null,
  description        text,
  -- For one-off entries:
  start_at           timestamptz,
  end_at             timestamptz,
  -- For repeating daily entries (e.g. fixed prayer / class times):
  day_time           time,             -- e.g. 04:45 for fajr override
  weekday_mask       int,              -- 0..127 bitmap, NULL = every day
  location           text,
  created_by         uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists mosque_sched_wasal_cat_idx
  on public.mosque_schedules (wasal_id, category, start_at);

alter table public.mosque_schedules enable row level security;

drop policy if exists mosque_sched_select on public.mosque_schedules;
create policy mosque_sched_select on public.mosque_schedules
  for select to authenticated
  using (public.is_wasal_member(wasal_id, auth.uid()));

drop policy if exists mosque_sched_insert on public.mosque_schedules;
create policy mosque_sched_insert on public.mosque_schedules
  for insert to authenticated
  with check (public.is_wasal_admin(wasal_id, auth.uid()));

drop policy if exists mosque_sched_update on public.mosque_schedules;
create policy mosque_sched_update on public.mosque_schedules
  for update to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()))
  with check (public.is_wasal_admin(wasal_id, auth.uid()));

drop policy if exists mosque_sched_delete on public.mosque_schedules;
create policy mosque_sched_delete on public.mosque_schedules
  for delete to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()));

-- ---------- 4. prayer_notification_prefs -----------------------------
-- One row per (user, mosque). Controls 10-min-before reminders.

create table if not exists public.prayer_notification_prefs (
  user_id                  uuid not null references public.profiles(id) on delete cascade,
  wasal_id                 uuid not null references public.wasals(id) on delete cascade,
  prayer_reminders_enabled boolean not null default true,
  fajr_enabled             boolean not null default true,
  dhuhr_enabled            boolean not null default true,
  asr_enabled              boolean not null default true,
  maghrib_enabled          boolean not null default true,
  isha_enabled             boolean not null default true,
  updated_at               timestamptz not null default now(),
  primary key (user_id, wasal_id)
);

alter table public.prayer_notification_prefs enable row level security;

drop policy if exists prefs_select_self on public.prayer_notification_prefs;
create policy prefs_select_self on public.prayer_notification_prefs
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists prefs_upsert_self on public.prayer_notification_prefs;
create policy prefs_upsert_self on public.prayer_notification_prefs
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_wasal_member(wasal_id, auth.uid()));

drop policy if exists prefs_update_self on public.prayer_notification_prefs;
create policy prefs_update_self on public.prayer_notification_prefs
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------- 5. iftar_signups -----------------------------------------
-- Lightweight per-user response on an Iftar schedule entry.

do $$ begin
  create type public.iftar_response as enum ('attending', 'interested', 'volunteering');
exception when duplicate_object then null; end $$;

create table if not exists public.iftar_signups (
  schedule_id  uuid not null references public.mosque_schedules(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  response     public.iftar_response not null default 'attending',
  created_at   timestamptz not null default now(),
  primary key (schedule_id, user_id)
);

alter table public.iftar_signups enable row level security;

-- Members of the schedule's wasal can read all signups (count + list).
drop policy if exists iftar_select on public.iftar_signups;
create policy iftar_select on public.iftar_signups
  for select to authenticated
  using (
    exists (
      select 1 from public.mosque_schedules s
      where s.id = schedule_id
        and public.is_wasal_member(s.wasal_id, auth.uid())
    )
  );

drop policy if exists iftar_upsert_self on public.iftar_signups;
create policy iftar_upsert_self on public.iftar_signups
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.mosque_schedules s
      where s.id = schedule_id
        and public.is_wasal_member(s.wasal_id, auth.uid())
    )
  );

drop policy if exists iftar_update_self on public.iftar_signups;
create policy iftar_update_self on public.iftar_signups
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists iftar_delete_self on public.iftar_signups;
create policy iftar_delete_self on public.iftar_signups
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------- 6. RPC: ask_imam -----------------------------------------
-- Returns (or creates) the DM conversation between the caller and the
-- mosque's configured Imam. Validates that:
--   * the wasal exists and is type=mosque
--   * the caller is an approved member
--   * an imam_user_id is configured
-- and then defers to get_or_create_dm.

create or replace function public.ask_imam(_wasal_id uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  _imam uuid;
  _gpt  public.gathering_point_type;
begin
  select gathering_point_type into _gpt from public.wasals where id = _wasal_id;
  if _gpt is null then
    raise exception 'Wasal not found';
  end if;
  if _gpt <> 'mosque' then
    raise exception 'Ask the Imam is only available for mosque wasals';
  end if;
  if not public.is_wasal_member(_wasal_id, auth.uid()) then
    raise exception 'Not a member of this wasal';
  end if;
  select imam_user_id into _imam from public.mosque_settings where wasal_id = _wasal_id;
  if _imam is null then
    raise exception 'No Imam has been configured for this mosque yet';
  end if;
  if _imam = auth.uid() then
    raise exception 'You are the Imam of this mosque';
  end if;
  return public.get_or_create_dm(_wasal_id, _imam);
end $$;

notify pgrst, 'reload schema';
