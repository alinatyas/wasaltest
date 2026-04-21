-- =====================================================================
-- Migration 0012 — Allow users to re-apply after a declined / removed
-- join request.
--
-- Problem:
--   wasal_join_requests has a unique (wasal_id, user_id) constraint, so
--   re-applying after a decline must UPDATE the existing row. The only
--   UPDATE policy on the table is `join_req_update_admin`, which means
--   the row owner gets "new row violates row-level security policy".
--
-- Fix:
--   Add a narrowly-scoped UPDATE policy that lets the owner re-open
--   their OWN request only when its current status is `declined` or
--   `removed`, and only to set status back to `pending` (clearing the
--   reviewer fields). Admins keep their existing broad update policy.
-- =====================================================================

drop policy if exists join_req_update_self_reapply on public.wasal_join_requests;

create policy join_req_update_self_reapply
  on public.wasal_join_requests
  for update
  to authenticated
  using (
    user_id = auth.uid()
    and status in ('declined', 'removed')
  )
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

notify pgrst, 'reload schema';
