-- =====================================================================
-- Migration 0022 — Join Request Profile Visibility
--
-- Allows Wasal admins to read the profile rows for users with pending join
-- requests in their Wasal, so approval queues can show applicant names and
-- basic profile details. Existing self/co-member profile policies remain in
-- place; this only adds the pending-request admin path.
--
-- Idempotent: safe to re-run.
-- =====================================================================

drop policy if exists profiles_select_pending_join_request_admins on public.profiles;

create policy profiles_select_pending_join_request_admins
  on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.wasal_join_requests r
      where r.user_id = profiles.id
        and r.status = 'pending'
        and public.is_wasal_admin(r.wasal_id, auth.uid())
    )
  );