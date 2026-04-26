-- =====================================================================
-- Migration 0030 — Leave Wasal sole-admin race lock
--
-- Redefines public.leave_wasal to lock the caller's membership row before
-- checking remaining main_admin memberships, preventing concurrent leaves
-- from orphaning a Wasal. Idempotent and safe to re-run.
-- =====================================================================

create or replace function public.leave_wasal(_wasal_id uuid, _farewell text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _me uuid := auth.uid();
  _my_role public.wasal_role;
  _my_status public.membership_status;
  _remaining_admins int;
  _display text;
  _clean_farewell text;
begin
  if _me is null then
    raise exception 'Not authenticated' using errcode = 'P0001';
  end if;

  select role, status into _my_role, _my_status
  from public.wasal_memberships
  where wasal_id = _wasal_id and user_id = _me
  for update;

  if _my_role is null then
    raise exception 'You are not a member of this Wasal' using errcode = 'P0001';
  end if;

  if _my_status <> 'approved' then
    raise exception 'Only approved members can leave' using errcode = 'P0001';
  end if;

  if _my_role = 'main_admin' then
    select count(*) into _remaining_admins
    from public.wasal_memberships
    where wasal_id = _wasal_id
      and user_id <> _me
      and role = 'main_admin'
      and status = 'approved';

    if _remaining_admins = 0 then
      raise exception 'Transfer admin or close the Wasal before leaving.' using errcode = 'P0001';
    end if;
  end if;

  _clean_farewell := nullif(trim(coalesce(_farewell, '')), '');

  update public.wasal_memberships
     set status = 'removed',
         farewell_message = _clean_farewell,
         left_at = now()
   where wasal_id = _wasal_id and user_id = _me;

  update public.wasal_join_requests
     set status = 'declined',
         reviewed_by = _me,
         reviewed_at = now()
   where wasal_id = _wasal_id and user_id = _me and status = 'pending';

  begin
    select coalesce(display_name, 'A member') into _display
    from public.profiles
    where id = _me;

    insert into public.feed_posts (wasal_id, author_id, type, body)
    values (
      _wasal_id,
      _me,
      'system',
      _display || ' left the community' ||
        case
          when _clean_farewell is not null then E'\n\n"' || _clean_farewell || '"'
          else ''
        end
    );
  exception when others then
    null;
  end;
end
$$;

revoke all on function public.leave_wasal(uuid, text) from public;
grant execute on function public.leave_wasal(uuid, text) to authenticated;

notify pgrst, 'reload schema';
