-- =====================================================================
-- Migration 0019 — Admin & Permissions consolidation:
--   • is_wasal_main_admin() helper
--   • admin_audit_log table + RLS + log_admin_action() helper
--   • Role-management RPCs (promote / demote / transfer main_admin)
--   • Wasal structural-update guard (main-admin only)
--   • Polls schema (polls, poll_options, poll_votes) + RLS + vote RPC
--   • Patches existing admin RPCs to write audit rows
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1. Main-admin helper ------------------------------------
create or replace function public.is_wasal_main_admin(_wasal_id uuid, _user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.wasal_memberships
    where wasal_id = _wasal_id
      and user_id  = _user_id
      and status   = 'approved'
      and role     = 'main_admin'
  );
$$;

-- ---------- 2. Audit log --------------------------------------------
do $$ begin
  create type admin_audit_action as enum (
    'promote_to_deputy',
    'demote_to_member',
    'transfer_main_admin',
    'delete_group_message',
    'lock_group_chat',
    'unlock_group_chat',
    'set_alert_status',
    'approve_join_request',
    'decline_join_request',
    'media_approve',
    'media_reject',
    'media_delete',
    'pin_post',
    'unpin_post',
    'delete_post',
    'create_poll',
    'close_poll'
  );
exception when duplicate_object then null; end $$;

create table if not exists public.admin_audit_log (
  id          uuid primary key default gen_random_uuid(),
  wasal_id    uuid not null references public.wasals(id) on delete cascade,
  actor_id    uuid not null references auth.users(id) on delete set null,
  action      admin_audit_action not null,
  target_type text,
  target_id   uuid,
  details     jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists admin_audit_wasal_idx
  on public.admin_audit_log (wasal_id, created_at desc);

alter table public.admin_audit_log enable row level security;

-- Admin-readable; never client-writable (writes go through SECURITY DEFINER).
drop policy if exists audit_select_admin on public.admin_audit_log;
create policy audit_select_admin on public.admin_audit_log
  for select to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()));

-- Internal helper used by every SECURITY DEFINER RPC below, and also
-- callable from the client when admins want to record a non-RPC action
-- (e.g. approving a join_request done with a plain UPDATE). The function
-- itself enforces that the caller is an admin of the target wasal so it
-- cannot be abused to forge audit entries.
create or replace function public.log_admin_action(
  _wasal_id    uuid,
  _action      admin_audit_action,
  _target_type text default null,
  _target_id   uuid default null,
  _details     jsonb default null
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can log actions for this wasal';
  end if;
  insert into public.admin_audit_log (wasal_id, actor_id, action, target_type, target_id, details)
  values (_wasal_id, auth.uid(), _action, _target_type, _target_id, _details);
end $$;

-- ---------- 3. Role-management RPCs (main-admin only) ---------------

-- Promote an approved member → deputy_admin.
create or replace function public.promote_to_deputy(_wasal_id uuid, _user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _current_role wasal_role;
begin
  if not public.is_wasal_main_admin(_wasal_id, auth.uid()) then
    raise exception 'Only the main admin can promote deputies';
  end if;

  select role into _current_role
  from public.wasal_memberships
  where wasal_id = _wasal_id and user_id = _user_id and status = 'approved';

  if _current_role is null then
    raise exception 'Target user is not an approved member';
  end if;
  if _current_role = 'main_admin' then
    raise exception 'Cannot demote the main admin via promote_to_deputy';
  end if;
  if _current_role = 'deputy_admin' then
    return; -- idempotent
  end if;

  update public.wasal_memberships
  set role = 'deputy_admin'
  where wasal_id = _wasal_id and user_id = _user_id;

  perform public.log_admin_action(
    _wasal_id, 'promote_to_deputy', 'user', _user_id, null
  );
end $$;

-- Demote a deputy_admin → member.
create or replace function public.demote_to_member(_wasal_id uuid, _user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _current_role wasal_role;
begin
  if not public.is_wasal_main_admin(_wasal_id, auth.uid()) then
    raise exception 'Only the main admin can demote deputies';
  end if;
  if _user_id = auth.uid() then
    raise exception 'Use transfer_main_admin to step down';
  end if;

  select role into _current_role
  from public.wasal_memberships
  where wasal_id = _wasal_id and user_id = _user_id and status = 'approved';

  if _current_role is null then
    raise exception 'Target user is not an approved member';
  end if;
  if _current_role = 'main_admin' then
    raise exception 'Cannot demote the main admin';
  end if;
  if _current_role = 'member' then
    return; -- idempotent
  end if;

  update public.wasal_memberships
  set role = 'member'
  where wasal_id = _wasal_id and user_id = _user_id;

  perform public.log_admin_action(
    _wasal_id, 'demote_to_member', 'user', _user_id, null
  );
end $$;

-- Transfer main_admin to another approved member.
-- The current main_admin becomes a deputy_admin (kept on the team).
create or replace function public.transfer_main_admin(_wasal_id uuid, _to_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := auth.uid(); _target_role wasal_role;
begin
  if not public.is_wasal_main_admin(_wasal_id, _me) then
    raise exception 'Only the current main admin can transfer the role';
  end if;
  if _to_user_id = _me then
    raise exception 'Target user must be different';
  end if;

  select role into _target_role
  from public.wasal_memberships
  where wasal_id = _wasal_id and user_id = _to_user_id and status = 'approved';
  if _target_role is null then
    raise exception 'Target user is not an approved member';
  end if;

  -- Two-step swap so we never have zero or two main_admins.
  update public.wasal_memberships
  set role = 'deputy_admin'
  where wasal_id = _wasal_id and user_id = _me;

  update public.wasal_memberships
  set role = 'main_admin'
  where wasal_id = _wasal_id and user_id = _to_user_id;

  perform public.log_admin_action(
    _wasal_id, 'transfer_main_admin', 'user', _to_user_id,
    jsonb_build_object('from_user_id', _me)
  );
end $$;

-- ---------- 4. Wasal structural-update guard ------------------------
-- Restrict changes to membership_policy / name / gathering_point_type
-- to the main_admin only. Deputies can still update other columns
-- (address, contacts, zone). Enforced via a BEFORE UPDATE trigger
-- because RLS can't conditionally restrict columns.
create or replace function public.guard_wasal_structural_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.membership_policy is distinct from old.membership_policy
      or new.name is distinct from old.name
      or new.gathering_point_type is distinct from old.gathering_point_type)
     and not public.is_wasal_main_admin(new.id, auth.uid()) then
    raise exception 'Only the main admin can change name, gathering type, or membership policy';
  end if;
  return new;
end $$;

drop trigger if exists trg_wasal_structural_guard on public.wasals;
create trigger trg_wasal_structural_guard
  before update on public.wasals
  for each row execute function public.guard_wasal_structural_update();

-- ---------- 5. Patch existing admin RPCs to write audit rows --------

-- Reuses the function bodies from 0018 + adds log_admin_action() calls.
create or replace function public.delete_group_message(_message_id uuid, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare _wasal_id uuid; _conv_id uuid;
begin
  select gc.wasal_id, gc.id
    into _wasal_id, _conv_id
  from public.group_messages gm
  join public.group_conversations gc on gc.id = gm.conversation_id
  where gm.id = _message_id;

  if _wasal_id is null then raise exception 'Message not found'; end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can delete group messages';
  end if;

  update public.group_messages
  set status     = 'deleted_by_admin',
      deleted_by = auth.uid(),
      deleted_at = now(),
      body       = '[Message removed by admin]'
  where id = _message_id;

  perform public.log_admin_action(
    _wasal_id, 'delete_group_message', 'group_message', _message_id,
    jsonb_build_object('conversation_id', _conv_id, 'reason', coalesce(_reason, ''))
  );
end $$;

create or replace function public.set_group_lock(_conv_id uuid, _locked boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _wasal_id uuid;
begin
  select wasal_id into _wasal_id
  from public.group_conversations where id = _conv_id;

  if _wasal_id is null then raise exception 'Conversation not found'; end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can lock conversations';
  end if;

  update public.group_conversations
  set is_locked = _locked,
      locked_at = case when _locked then now() else null end,
      locked_by = case when _locked then auth.uid() else null end
  where id = _conv_id;

  perform public.log_admin_action(
    _wasal_id,
    case when _locked then 'lock_group_chat' else 'unlock_group_chat' end,
    'group_conversation', _conv_id, null
  );
end $$;

create or replace function public.set_alert_status(_alert_id uuid, _status moderation_alert_status)
returns void language plpgsql security definer set search_path = public as $$
declare _wasal_id uuid;
begin
  select wasal_id into _wasal_id from public.moderation_alerts where id = _alert_id;
  if _wasal_id is null then raise exception 'Alert not found'; end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can update alerts';
  end if;

  update public.moderation_alerts
  set status          = _status,
      acknowledged_by = case when _status <> 'open' then auth.uid() else null end,
      acknowledged_at = case when _status <> 'open' then now() else null end
  where id = _alert_id;

  perform public.log_admin_action(
    _wasal_id, 'set_alert_status', 'moderation_alert', _alert_id,
    jsonb_build_object('status', _status::text)
  );
end $$;

-- =====================================================================
-- 6. Polls
-- =====================================================================

do $$ begin
  create type poll_status as enum ('open', 'closed');
exception when duplicate_object then null; end $$;

create table if not exists public.polls (
  id          uuid primary key default gen_random_uuid(),
  wasal_id    uuid not null references public.wasals(id) on delete cascade,
  created_by  uuid not null references auth.users(id) on delete cascade,
  question    text not null,
  status      poll_status not null default 'open',
  closes_at   timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists polls_wasal_idx
  on public.polls (wasal_id, created_at desc);

create table if not exists public.poll_options (
  id        uuid primary key default gen_random_uuid(),
  poll_id   uuid not null references public.polls(id) on delete cascade,
  label     text not null,
  position  smallint not null default 0
);
create index if not exists poll_options_poll_idx
  on public.poll_options (poll_id, position);

create table if not exists public.poll_votes (
  poll_id   uuid not null references public.polls(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  option_id uuid not null references public.poll_options(id) on delete cascade,
  voted_at  timestamptz not null default now(),
  primary key (poll_id, user_id)
);
create index if not exists poll_votes_option_idx
  on public.poll_votes (option_id);

alter table public.polls          enable row level security;
alter table public.poll_options   enable row level security;
alter table public.poll_votes     enable row level security;

-- polls: members read; admins create/update/delete
drop policy if exists polls_select on public.polls;
create policy polls_select on public.polls
  for select to authenticated using (public.is_wasal_member(wasal_id, auth.uid()));

drop policy if exists polls_insert_admin on public.polls;
create policy polls_insert_admin on public.polls
  for insert to authenticated with check (
    public.is_wasal_admin(wasal_id, auth.uid()) and created_by = auth.uid()
  );

drop policy if exists polls_update_admin on public.polls;
create policy polls_update_admin on public.polls
  for update to authenticated using (public.is_wasal_admin(wasal_id, auth.uid()));

drop policy if exists polls_delete_admin on public.polls;
create policy polls_delete_admin on public.polls
  for delete to authenticated using (public.is_wasal_admin(wasal_id, auth.uid()));

-- poll_options: read if you can read the parent poll; write only via RPC
drop policy if exists poll_opts_select on public.poll_options;
create policy poll_opts_select on public.poll_options
  for select to authenticated using (
    exists (
      select 1 from public.polls p
      where p.id = poll_options.poll_id
        and public.is_wasal_member(p.wasal_id, auth.uid())
    )
  );

-- (No INSERT/UPDATE/DELETE policy on poll_options — managed by create_poll RPC.)

-- poll_votes: users can read their own + aggregate view via RPC; insert own
drop policy if exists poll_votes_select on public.poll_votes;
create policy poll_votes_select on public.poll_votes
  for select to authenticated using (
    user_id = auth.uid() or exists (
      select 1 from public.polls p
      where p.id = poll_votes.poll_id
        and public.is_wasal_admin(p.wasal_id, auth.uid())
    )
  );

drop policy if exists poll_votes_insert on public.poll_votes;
create policy poll_votes_insert on public.poll_votes
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.polls p
      where p.id = poll_votes.poll_id
        and p.status = 'open'
        and public.is_wasal_member(p.wasal_id, auth.uid())
    )
    and exists (
      select 1 from public.poll_options o
      where o.id = poll_votes.option_id and o.poll_id = poll_votes.poll_id
    )
  );

-- Atomic poll creation (admin-only) — guarantees options + audit log row.
create or replace function public.create_poll(
  _wasal_id uuid,
  _question text,
  _options  text[],
  _closes_at timestamptz default null
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare _poll_id uuid; _i int;
begin
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can create polls';
  end if;
  if array_length(_options, 1) is null or array_length(_options, 1) < 2 then
    raise exception 'A poll needs at least 2 options';
  end if;
  if array_length(_options, 1) > 10 then
    raise exception 'A poll can have at most 10 options';
  end if;

  insert into public.polls (wasal_id, created_by, question, closes_at)
  values (_wasal_id, auth.uid(), _question, _closes_at)
  returning id into _poll_id;

  for _i in 1..array_length(_options, 1) loop
    insert into public.poll_options (poll_id, label, position)
    values (_poll_id, _options[_i], _i);
  end loop;

  perform public.log_admin_action(
    _wasal_id, 'create_poll', 'poll', _poll_id,
    jsonb_build_object('question', _question, 'option_count', array_length(_options, 1))
  );
  return _poll_id;
end $$;

create or replace function public.close_poll(_poll_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _wasal_id uuid;
begin
  select wasal_id into _wasal_id from public.polls where id = _poll_id;
  if _wasal_id is null then raise exception 'Poll not found'; end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can close polls';
  end if;
  update public.polls set status = 'closed' where id = _poll_id;
  perform public.log_admin_action(_wasal_id, 'close_poll', 'poll', _poll_id, null);
end $$;

-- Aggregate results view (admin-readable; for members we show their own
-- vote + per-option counts via this RPC so we don't expose individual votes).
create or replace function public.get_poll_results(_poll_id uuid)
returns table (
  option_id    uuid,
  option_label text,
  option_pos   smallint,
  vote_count   bigint
)
language plpgsql stable security definer set search_path = public
as $$
declare _wasal_id uuid;
begin
  select wasal_id into _wasal_id from public.polls where id = _poll_id;
  if _wasal_id is null then return; end if;
  if not public.is_wasal_member(_wasal_id, auth.uid()) then return; end if;

  return query
    select o.id, o.label, o.position, count(v.user_id)::bigint
    from public.poll_options o
    left join public.poll_votes v on v.option_id = o.id
    where o.poll_id = _poll_id
    group by o.id, o.label, o.position
    order by o.position;
end $$;

-- ---------- Realtime -------------------------------------------------
do $$ begin alter publication supabase_realtime add table public.polls;        exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.poll_votes;   exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.admin_audit_log; exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
