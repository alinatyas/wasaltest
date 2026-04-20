-- =====================================================================
-- Wasal — Phase 1 fixes
-- Run this AFTER 0001_init.sql in the Supabase SQL Editor.
--
-- Fixes:
--   1) Infinite recursion in dm_part_select policy
--      → replaced with a SECURITY DEFINER helper.
--   2) PostgREST embed errors: feed_posts → profiles,
--      wasal_memberships → profiles, wasal_join_requests → profiles.
--      The columns reference auth.users; we add additional FKs to
--      public.profiles so PostgREST can resolve named embeds.
-- =====================================================================

-- ---------- 1) Fix DM participants RLS recursion ----------------------
create or replace function public.is_dm_participant(_conv_id uuid, _user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.direct_conversation_participants
    where conversation_id = _conv_id and user_id = _user_id
  );
$$;

drop policy if exists dm_part_select on public.direct_conversation_participants;
create policy dm_part_select on public.direct_conversation_participants
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_dm_participant(conversation_id, auth.uid())
  );

-- Also rewrite the conversation + messages select policies to use the helper
-- (they don't recurse, but using the helper keeps things consistent and fast).
drop policy if exists dm_conv_select on public.direct_conversations;
create policy dm_conv_select on public.direct_conversations
  for select to authenticated using (
    public.is_dm_participant(id, auth.uid())
  );

drop policy if exists dm_messages_select on public.direct_messages;
create policy dm_messages_select on public.direct_messages
  for select to authenticated using (
    public.is_dm_participant(conversation_id, auth.uid())
  );

drop policy if exists dm_messages_insert on public.direct_messages;
create policy dm_messages_insert on public.direct_messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and public.is_dm_participant(conversation_id, auth.uid())
  );

-- ---------- 2) Add FKs to public.profiles so PostgREST embeds work ----
-- Each *_user_id / author_id column already references auth.users(id).
-- Adding a SECOND FK (to profiles) makes PostgREST resolve the named embed.
-- Profiles.id itself FKs to auth.users(id), so referential integrity is preserved.

do $$ begin
  alter table public.feed_posts
    add constraint feed_posts_author_id_fkey
    foreign key (author_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.wasal_memberships
    add constraint wasal_memberships_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.wasal_join_requests
    add constraint wasal_join_requests_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.direct_conversation_participants
    add constraint direct_conversation_participants_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.direct_messages
    add constraint direct_messages_sender_id_fkey2
    foreign key (sender_id) references public.profiles(id) on delete cascade;
exception when duplicate_object then null; end $$;

-- Ask PostgREST to reload its schema cache so the new FKs are visible immediately.
notify pgrst, 'reload schema';
