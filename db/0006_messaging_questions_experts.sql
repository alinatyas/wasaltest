-- =====================================================================
-- Migration 0006 — Private Messaging, Public Questions & Expert Roles
-- Run this ONCE in the Supabase SQL Editor.
-- Idempotent: safe to re-run.
--
-- Adds:
--   1) 'question' value to feed_post_type enum (public community questions)
--   2) is_expert flag + expert_title on wasal_memberships
--   3) RLS allowing approved members to post questions (not just admins)
--   4) RLS allowing members to mark a feed_post answered by replying — kept
--      simple: inserts allowed for type='question', everything else stays
--      admin-only (announcements/welcome/system).
--   5) Helper RPC list_wasal_experts(_wasal_id) for the experts directory.
--   6) Performance indexes for messaging.
-- =====================================================================

-- 1) Extend feed_post_type with 'question'
do $$ begin
  alter type feed_post_type add value if not exists 'question';
exception when duplicate_object then null; end $$;

-- 2) Expert role columns on wasal_memberships
alter table public.wasal_memberships
  add column if not exists is_expert    boolean not null default false,
  add column if not exists expert_title text;

create index if not exists memberships_expert_idx
  on public.wasal_memberships (wasal_id) where is_expert = true;

-- 3) Replace feed insert policy to allow members to post questions
-- (admins still post announcements; members can now post questions).
drop policy if exists feed_insert_admin on public.feed_posts;
drop policy if exists feed_insert_member_question on public.feed_posts;
drop policy if exists feed_insert on public.feed_posts;

create policy feed_insert on public.feed_posts
  for insert to authenticated with check (
    author_id = auth.uid()
    and public.is_wasal_member(wasal_id, auth.uid())
    and (
      -- admins may post any type
      public.is_wasal_admin(wasal_id, auth.uid())
      -- regular members may only post 'question'
      or type = 'question'
    )
  );

-- Authors can delete their own questions; admins keep delete on anything.
drop policy if exists feed_delete_admin on public.feed_posts;
drop policy if exists feed_delete on public.feed_posts;
create policy feed_delete on public.feed_posts
  for delete to authenticated using (
    public.is_wasal_admin(wasal_id, auth.uid())
    or (author_id = auth.uid() and type = 'question')
  );

-- 4) Performance indexes for direct messaging
create index if not exists dm_messages_sender_idx
  on public.direct_messages (sender_id, created_at);

create index if not exists dm_conv_wasal_idx
  on public.direct_conversations (wasal_id);

-- 5) Experts directory RPC: returns approved members flagged as experts
--    in a wasal, joined with profile basics. RLS-safe via SECURITY DEFINER
--    that re-checks the caller is an approved member.
create or replace function public.list_wasal_experts(_wasal_id uuid)
returns table (
  user_id       uuid,
  display_name  text,
  avatar_url    text,
  expert_title  text,
  role          wasal_role,
  skills        text[]
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_wasal_member(_wasal_id, auth.uid()) then
    raise exception 'Not a member of this wasal';
  end if;

  return query
    select m.user_id,
           p.display_name,
           p.avatar_url,
           m.expert_title,
           m.role,
           p.skills
    from public.wasal_memberships m
    join public.profiles p on p.id = m.user_id
    where m.wasal_id = _wasal_id
      and m.status = 'approved'
      and (m.is_expert = true or m.role in ('main_admin', 'deputy_admin'))
    order by m.role desc, p.display_name asc;
end $$;

-- Reload PostgREST so the new column / enum value / RPC are visible.
notify pgrst, 'reload schema';
