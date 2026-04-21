-- =====================================================================
-- Migration 0006b — Messaging, Questions & Expert Roles (post-enum)
-- RUN THIS AFTER 0006a has been executed and committed.
-- Idempotent: safe to re-run.
-- =====================================================================

-- 1) Expert role columns on wasal_memberships
alter table public.wasal_memberships
  add column if not exists is_expert    boolean not null default false,
  add column if not exists expert_title text;

create index if not exists memberships_expert_idx
  on public.wasal_memberships (wasal_id) where is_expert = true;

-- 2) Replace feed insert policy: members may post type='question',
--    admins may post any type. Both must be approved members.
drop policy if exists feed_insert_admin on public.feed_posts;
drop policy if exists feed_insert_member_question on public.feed_posts;
drop policy if exists feed_insert on public.feed_posts;

create policy feed_insert on public.feed_posts
  for insert to authenticated with check (
    author_id = auth.uid()
    and public.is_wasal_member(wasal_id, auth.uid())
    and (
      public.is_wasal_admin(wasal_id, auth.uid())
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

-- 3) Performance indexes for direct messaging
create index if not exists dm_messages_sender_idx
  on public.direct_messages (sender_id, created_at);

create index if not exists dm_conv_wasal_idx
  on public.direct_conversations (wasal_id);

-- 4) Experts directory RPC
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

notify pgrst, 'reload schema';
