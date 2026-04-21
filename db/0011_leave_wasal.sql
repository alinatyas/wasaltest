-- =====================================================================
-- Migration 0011 — "Leave Wasal" self-leave flow
--
-- - Adds a SECURITY DEFINER RPC `leave_wasal(_wasal_id, _farewell)` that
--   lets an approved member set their own membership to 'removed'.
-- - Blocks the sole main_admin from leaving (would orphan the community).
-- - Optionally writes an admin-visible 'system' feed post with the
--   farewell message so admins can see the departure on the home feed.
-- - Idempotent: safe to re-run.
-- =====================================================================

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

  -- Mark membership as removed (kept for audit history).
  update public.wasal_memberships
     set status = 'removed'
   where wasal_id = _wasal_id and user_id = _me;

  -- Reset any pending join request (so re-join flow is clean).
  update public.wasal_join_requests
     set status = 'declined',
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
          when _farewell is not null and length(trim(_farewell)) > 0
            then E'\n\n"' || trim(_farewell) || '"'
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
