-- =====================================================================
-- Migration 0016 — Neighborhood Services & Mutual Aid
--
-- Adds a single Wasal-scoped table powering:
--   * help_request    — "I need a hand" posts
--   * giveaway        — free items / food
--   * lend            — "I have X, you can borrow it"
--   * borrow          — "Looking to borrow X"
--
-- Responses to posts are NEVER public threads — they are 1:1 DMs handled
-- by the existing direct_messages stack (`get_or_create_dm`). This file
-- intentionally does NOT add a comments table.
--
-- RLS contract:
--   - SELECT: any approved member of the wasal
--   - INSERT: approved member, created_by = auth.uid()
--   - UPDATE/DELETE: post owner OR wasal admin (moderation)
--
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1. Enums --------------------------------------------------

do $$ begin
  create type public.service_post_type as enum (
    'help_request',
    'giveaway',
    'lend',
    'borrow'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.service_post_status as enum (
    'open',
    'fulfilled',
    'closed'
  );
exception when duplicate_object then null; end $$;

-- ---------- 2. service_posts -----------------------------------------

create table if not exists public.service_posts (
  id                    uuid primary key default gen_random_uuid(),
  wasal_id              uuid not null references public.wasals(id) on delete cascade,
  created_by            uuid not null references public.profiles(id) on delete cascade,
  type                  public.service_post_type not null,
  category              text,                  -- free-form: 'ride','tool','furniture',...
  title                 text not null check (length(trim(title)) > 0),
  description           text,
  urgency               text,                  -- 'low' | 'normal' | 'urgent' (help_request only, optional)
  location_note         text,
  status                public.service_post_status not null default 'open',
  fulfilled_by_user_id  uuid references public.profiles(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists service_posts_wasal_status_idx
  on public.service_posts (wasal_id, status, created_at desc);

create index if not exists service_posts_wasal_type_idx
  on public.service_posts (wasal_id, type, created_at desc);

create index if not exists service_posts_author_idx
  on public.service_posts (created_by, created_at desc);

alter table public.service_posts enable row level security;

-- SELECT — approved members only (cross-wasal isolation enforced here)
drop policy if exists service_posts_select on public.service_posts;
create policy service_posts_select on public.service_posts
  for select to authenticated
  using (public.is_wasal_member(wasal_id, auth.uid()));

-- INSERT — approved member, must be themselves
drop policy if exists service_posts_insert on public.service_posts;
create policy service_posts_insert on public.service_posts
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_wasal_member(wasal_id, auth.uid())
  );

-- UPDATE — owner OR admin
drop policy if exists service_posts_update on public.service_posts;
create policy service_posts_update on public.service_posts
  for update to authenticated
  using (
    created_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  )
  with check (
    created_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- DELETE — owner OR admin
drop policy if exists service_posts_delete on public.service_posts;
create policy service_posts_delete on public.service_posts
  for delete to authenticated
  using (
    created_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

-- ---------- 3. updated_at touch trigger -------------------------------

create or replace function public.touch_service_posts()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists service_posts_touch on public.service_posts;
create trigger service_posts_touch
  before update on public.service_posts
  for each row execute procedure public.touch_service_posts();
