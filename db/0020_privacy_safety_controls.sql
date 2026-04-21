-- =====================================================================
-- Migration 0020 — Privacy & Safety Controls
--
-- Adds:
--   1) profiles.is_name_visible, profiles.is_avatar_visible
--      (default TRUE — opt-out model; visibility flags are user-controlled).
--   2) wasal_memberships.farewell_message, wasal_memberships.left_at
--      (proper audit columns instead of stuffing the farewell into a feed
--       body). The leave_wasal RPC is updated to populate them.
--   3) Updated leave_wasal RPC: writes left_at + farewell_message and
--      still posts the admin-visible system feed entry (best-effort).
--
-- Privacy invariants enforced ELSEWHERE (already in place — re-asserted
-- here as comments for the auditor):
--   - direct_messages SELECT/INSERT is restricted to conversation
--     participants only via `is_dm_participant` (migrations 0001/0002).
--     Admins CANNOT read DMs through any moderation tooling.
--   - group_messages (migration 0018) is a SEPARATE table; admin
--     moderation queries (`message_reports`, `moderation_alerts`,
--     `admin_audit_log`) reference group_messages only — never DMs.
--   - profiles SELECT is restricted to self + co-Wasal members
--     (migration 0001 policy `profiles_select_co_members`). The new
--     name/avatar flags are enforced at the SERVICE layer for the
--     directory + profile views (and would otherwise still be filtered
--     to co-members only).
--
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- 1) Profile visibility flags ------------------------------
alter table public.profiles
  add column if not exists is_name_visible    boolean not null default true,
  add column if not exists is_avatar_visible  boolean not null default true;

comment on column public.profiles.is_name_visible is
  'When false, co-Wasal members see a generic label (e.g. "Community Member") instead of display_name.';
comment on column public.profiles.is_avatar_visible is
  'When false, co-Wasal members see a neutral placeholder instead of avatar_url / initials.';

-- ---------- 2) Membership leave audit columns ------------------------
alter table public.wasal_memberships
  add column if not exists farewell_message  text,
  add column if not exists left_at           timestamptz;

comment on column public.wasal_memberships.farewell_message is
  'Optional farewell message provided by the member when self-leaving.';
comment on column public.wasal_memberships.left_at is
  'Timestamp when status was flipped to "removed" via the leave_wasal RPC.';

-- ---------- 3) Update leave_wasal RPC --------------------------------
create or replace function public.leave_wasal(_wasal_id uuid, _farewell text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _my_role wasal_role;
  _my_status membership_status;
  _other_admins int;
  _display text;
  _clean_farewell text;
begin
  if _me is null then
    raise exception 'Not authenticated';
  end if;

  select role, status into _my_role, _my_status
  from public.wasal_memberships
  where wasal_id = _wasal_id and user_id = _me;

  if _my_role is null then
    raise exception 'You are not a member of this Wasal';
  end if;

  if _my_status <> 'approved' then
    raise exception 'Only approved members can leave';
  end if;

  -- Sole main_admin guard: block leave if no other main_admin remains.
  if _my_role = 'main_admin' then
    select count(*) into _other_admins
    from public.wasal_memberships
    where wasal_id = _wasal_id
      and user_id <> _me
      and role = 'main_admin'
      and status = 'approved';

    if _other_admins = 0 then
      raise exception 'You are the only main admin. Promote another admin before leaving.';
    end if;
  end if;

  _clean_farewell := nullif(trim(coalesce(_farewell, '')), '');

  -- Mark membership as removed, persist farewell + left_at for audit.
  update public.wasal_memberships
     set status           = 'removed',
         farewell_message = _clean_farewell,
         left_at          = now()
   where wasal_id = _wasal_id and user_id = _me;

  -- Reset any pending join request (so re-join flow is clean).
  update public.wasal_join_requests
     set status      = 'declined',
         reviewed_by = _me,
         reviewed_at = now()
   where wasal_id = _wasal_id and user_id = _me and status = 'pending';

  -- Admin-visible feed entry (system post). Best-effort — never fail leave.
  begin
    select coalesce(display_name, 'A member') into _display
      from public.profiles where id = _me;

    insert into public.feed_posts (wasal_id, author_id, type, body)
    values (
      _wasal_id,
      _me,
      'system',
      _display || ' left the community' ||
        case
          when _clean_farewell is not null
            then E'\n\n"' || _clean_farewell || '"'
          else ''
        end
    );
  exception when others then
    -- Swallow: leaving must succeed even if the feed insert is blocked.
    null;
  end;
end
$$;

revoke all on function public.leave_wasal(uuid, text) from public;
grant execute on function public.leave_wasal(uuid, text) to authenticated;

notify pgrst, 'reload schema';
