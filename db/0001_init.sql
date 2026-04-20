-- =====================================================================
-- Wasal — Phase 1 MVP schema
-- Run this entire file once in the Supabase SQL Editor.
-- Idempotent where practical (uses IF NOT EXISTS / CREATE OR REPLACE).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Enums -----------------------------------------------------
do $$ begin
  create type account_type as enum ('individual', 'family');
exception when duplicate_object then null; end $$;

do $$ begin
  create type gathering_point_type as enum ('mosque', 'majlis', 'social_center', 'residential');
exception when duplicate_object then null; end $$;

do $$ begin
  create type membership_policy as enum ('open', 'approval', 'invite_only');
exception when duplicate_object then null; end $$;

do $$ begin
  create type wasal_role as enum ('member', 'main_admin', 'deputy_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type membership_status as enum ('pending', 'approved', 'declined', 'removed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type feed_post_type as enum ('announcement', 'welcome', 'system');
exception when duplicate_object then null; end $$;

-- ---------- profiles --------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null,
  account_type  account_type not null default 'individual',
  avatar_url    text,
  street_label  text,
  zone_label    text,
  skills        text[] not null default '{}',
  phone         text,
  email         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------- wasals ----------------------------------------------------
create table if not exists public.wasals (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  gathering_point_type  gathering_point_type not null,
  membership_policy     membership_policy not null default 'approval',
  admin_contact_phone   text,
  admin_contact_email   text,
  zone_label            text,
  address               text,
  center_lat            double precision,
  center_lng            double precision,
  -- Placeholder for future polygon. TODO(phase-2): switch to PostGIS geography.
  boundary_geojson      jsonb,
  created_by            uuid not null references auth.users(id) on delete cascade,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists wasals_name_idx on public.wasals using gin (to_tsvector('simple', name));
create index if not exists wasals_zone_idx on public.wasals (zone_label);

-- ---------- memberships ----------------------------------------------
create table if not exists public.wasal_memberships (
  id          uuid primary key default gen_random_uuid(),
  wasal_id    uuid not null references public.wasals(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        wasal_role not null default 'member',
  status      membership_status not null default 'approved',
  joined_at   timestamptz default now(),
  created_at  timestamptz not null default now(),
  unique (wasal_id, user_id)
);

create index if not exists memberships_user_idx on public.wasal_memberships (user_id);
create index if not exists memberships_wasal_idx on public.wasal_memberships (wasal_id);

-- ---------- join requests --------------------------------------------
create table if not exists public.wasal_join_requests (
  id            uuid primary key default gen_random_uuid(),
  wasal_id      uuid not null references public.wasals(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  message       text,
  status        membership_status not null default 'pending',
  reviewed_by   uuid references auth.users(id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  unique (wasal_id, user_id)
);

create index if not exists join_requests_wasal_status_idx
  on public.wasal_join_requests (wasal_id, status);

-- ---------- feed posts (announcements, welcome posts) ----------------
create table if not exists public.feed_posts (
  id          uuid primary key default gen_random_uuid(),
  wasal_id    uuid not null references public.wasals(id) on delete cascade,
  author_id   uuid not null references auth.users(id) on delete cascade,
  type        feed_post_type not null default 'announcement',
  title       text,
  body        text not null,
  pinned      boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists feed_posts_wasal_idx on public.feed_posts (wasal_id, created_at desc);

-- ---------- direct messaging -----------------------------------------
create table if not exists public.direct_conversations (
  id          uuid primary key default gen_random_uuid(),
  wasal_id    uuid not null references public.wasals(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.direct_conversation_participants (
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  primary key (conversation_id, user_id)
);

create index if not exists dm_participants_user_idx on public.direct_conversation_participants (user_id);

create table if not exists public.direct_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  sender_id       uuid not null references auth.users(id) on delete cascade,
  body            text not null,
  created_at      timestamptz not null default now()
);

create index if not exists dm_conv_idx on public.direct_messages (conversation_id, created_at);

-- =====================================================================
-- Helper functions (SECURITY DEFINER to avoid RLS recursion)
-- =====================================================================

create or replace function public.is_wasal_member(_wasal_id uuid, _user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.wasal_memberships
    where wasal_id = _wasal_id and user_id = _user_id and status = 'approved'
  );
$$;

create or replace function public.is_wasal_admin(_wasal_id uuid, _user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.wasal_memberships
    where wasal_id = _wasal_id
      and user_id = _user_id
      and status = 'approved'
      and role in ('main_admin', 'deputy_admin')
  );
$$;

create or replace function public.get_or_create_dm(_wasal_id uuid, _other_user uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _conv uuid;
begin
  if _me is null then raise exception 'Not authenticated'; end if;
  if not public.is_wasal_member(_wasal_id, _me)
     or not public.is_wasal_member(_wasal_id, _other_user) then
    raise exception 'Both users must be approved members of the wasal';
  end if;

  select dc.id into _conv
  from public.direct_conversations dc
  join public.direct_conversation_participants p1
    on p1.conversation_id = dc.id and p1.user_id = _me
  join public.direct_conversation_participants p2
    on p2.conversation_id = dc.id and p2.user_id = _other_user
  where dc.wasal_id = _wasal_id
  group by dc.id
  having count(*) = 2
  limit 1;

  if _conv is not null then return _conv; end if;

  insert into public.direct_conversations (wasal_id) values (_wasal_id) returning id into _conv;
  insert into public.direct_conversation_participants (conversation_id, user_id)
    values (_conv, _me), (_conv, _other_user);

  return _conv;
end $$;

-- Auto-update updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists trg_profiles_touch on public.profiles;
create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_wasals_touch on public.wasals;
create trigger trg_wasals_touch before update on public.wasals
  for each row execute function public.touch_updated_at();

-- Wasal creator becomes main_admin automatically
create or replace function public.handle_new_wasal()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.wasal_memberships (wasal_id, user_id, role, status, joined_at)
  values (new.id, new.created_by, 'main_admin', 'approved', now());
  return new;
end $$;

drop trigger if exists trg_wasal_creator_membership on public.wasals;
create trigger trg_wasal_creator_membership
  after insert on public.wasals
  for each row execute function public.handle_new_wasal();

-- Approving a join request materializes membership + welcome post
create or replace function public.handle_join_request_decision()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    insert into public.wasal_memberships (wasal_id, user_id, role, status, joined_at)
    values (new.wasal_id, new.user_id, 'member', 'approved', now())
    on conflict (wasal_id, user_id)
    do update set status = 'approved', joined_at = excluded.joined_at;

    insert into public.feed_posts (wasal_id, author_id, type, body)
    values (
      new.wasal_id,
      coalesce(new.reviewed_by, new.user_id),
      'welcome',
      (select coalesce(display_name, 'A new member') from public.profiles where id = new.user_id)
        || ' just joined the community 👋'
    );
  end if;
  return new;
end $$;

drop trigger if exists trg_join_request_decision on public.wasal_join_requests;
create trigger trg_join_request_decision
  after update on public.wasal_join_requests
  for each row execute function public.handle_join_request_decision();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles                         enable row level security;
alter table public.wasals                           enable row level security;
alter table public.wasal_memberships                enable row level security;
alter table public.wasal_join_requests              enable row level security;
alter table public.feed_posts                       enable row level security;
alter table public.direct_conversations             enable row level security;
alter table public.direct_conversation_participants enable row level security;
alter table public.direct_messages                  enable row level security;

-- profiles
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists profiles_select_co_members on public.profiles;
create policy profiles_select_co_members on public.profiles
  for select to authenticated using (
    exists (
      select 1
      from public.wasal_memberships m1
      join public.wasal_memberships m2 on m1.wasal_id = m2.wasal_id
      where m1.user_id = auth.uid() and m1.status = 'approved'
        and m2.user_id = profiles.id and m2.status = 'approved'
    )
  );

drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- wasals
drop policy if exists wasals_select_all on public.wasals;
create policy wasals_select_all on public.wasals
  for select to authenticated using (true);

drop policy if exists wasals_insert_authed on public.wasals;
create policy wasals_insert_authed on public.wasals
  for insert to authenticated with check (auth.uid() = created_by);

drop policy if exists wasals_update_admin on public.wasals;
create policy wasals_update_admin on public.wasals
  for update to authenticated using (public.is_wasal_admin(id, auth.uid()));

-- memberships
drop policy if exists memberships_select on public.wasal_memberships;
create policy memberships_select on public.wasal_memberships
  for select to authenticated using (
    user_id = auth.uid() or public.is_wasal_member(wasal_id, auth.uid())
  );

drop policy if exists memberships_update_admin on public.wasal_memberships;
create policy memberships_update_admin on public.wasal_memberships
  for update to authenticated using (public.is_wasal_admin(wasal_id, auth.uid()));

-- (No insert policy = inserts only via SECURITY DEFINER triggers.)

-- join requests
drop policy if exists join_req_select on public.wasal_join_requests;
create policy join_req_select on public.wasal_join_requests
  for select to authenticated using (
    user_id = auth.uid() or public.is_wasal_admin(wasal_id, auth.uid())
  );

drop policy if exists join_req_insert_self on public.wasal_join_requests;
create policy join_req_insert_self on public.wasal_join_requests
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists join_req_update_admin on public.wasal_join_requests;
create policy join_req_update_admin on public.wasal_join_requests
  for update to authenticated using (public.is_wasal_admin(wasal_id, auth.uid()));

-- feed posts
drop policy if exists feed_select_member on public.feed_posts;
create policy feed_select_member on public.feed_posts
  for select to authenticated using (public.is_wasal_member(wasal_id, auth.uid()));

drop policy if exists feed_insert_admin on public.feed_posts;
create policy feed_insert_admin on public.feed_posts
  for insert to authenticated with check (
    public.is_wasal_admin(wasal_id, auth.uid()) and author_id = auth.uid()
  );

drop policy if exists feed_update_admin on public.feed_posts;
create policy feed_update_admin on public.feed_posts
  for update to authenticated using (public.is_wasal_admin(wasal_id, auth.uid()));

drop policy if exists feed_delete_admin on public.feed_posts;
create policy feed_delete_admin on public.feed_posts
  for delete to authenticated using (public.is_wasal_admin(wasal_id, auth.uid()));

-- direct conversations & messages
drop policy if exists dm_conv_select on public.direct_conversations;
create policy dm_conv_select on public.direct_conversations
  for select to authenticated using (
    exists (
      select 1 from public.direct_conversation_participants
      where conversation_id = direct_conversations.id and user_id = auth.uid()
    )
  );

drop policy if exists dm_part_select on public.direct_conversation_participants;
create policy dm_part_select on public.direct_conversation_participants
  for select to authenticated using (
    user_id = auth.uid() or exists (
      select 1 from public.direct_conversation_participants p
      where p.conversation_id = direct_conversation_participants.conversation_id
        and p.user_id = auth.uid()
    )
  );

drop policy if exists dm_messages_select on public.direct_messages;
create policy dm_messages_select on public.direct_messages
  for select to authenticated using (
    exists (
      select 1 from public.direct_conversation_participants
      where conversation_id = direct_messages.conversation_id and user_id = auth.uid()
    )
  );

drop policy if exists dm_messages_insert on public.direct_messages;
create policy dm_messages_insert on public.direct_messages
  for insert to authenticated with check (
    sender_id = auth.uid() and exists (
      select 1 from public.direct_conversation_participants
      where conversation_id = direct_messages.conversation_id and user_id = auth.uid()
    )
  );

-- =====================================================================
-- Realtime
-- =====================================================================
alter publication supabase_realtime add table public.direct_messages;
alter publication supabase_realtime add table public.feed_posts;
alter publication supabase_realtime add table public.wasal_join_requests;
