# Wasal Join Request Visibility + Leave Wasal Fix Summary

## Issue 1 — Admin cannot see pending join requests

### Root cause
The admin panel resolved which Wasal it managed via `useActiveWasal`, which
loads `localStorage["wasal:active_wasal_id"]` and falls back to the first
approved membership of the signed-in user. Two failure modes:

1. **Wrong wasal**: if the stored active wasal was a community the viewer was
   only a member of (or had visited but not joined), the admin panel queried
   `wasal_join_requests` for that wasal — RLS correctly returned an empty
   list because the viewer is not an admin there. The screen looked broken.
2. **Silent errors**: query errors (e.g. embed failure if migration `0002`
   FKs are missing) were caught implicitly and rendered as "No pending
   requests" instead of a real error.

The data layer itself was correct:
- `wasal_join_requests` is the source of truth for pending requests.
- RLS `join_req_select` already permits `is_wasal_admin(wasal_id, auth.uid())`.
- `INSERT` from a member also works — confirmed in `JoinWasal.tsx` →
  `membershipsService.submitJoinRequest`.

### Fix
- New service method `membershipsService.listMyAdminWasals(userId)` that
  returns wasals where the user is `main_admin`/`deputy_admin` + `approved`.
- `AdminPage` now resolves its target wasal explicitly:
  - prefer the active wasal **only if** the user is admin there,
  - otherwise auto-pick the first wasal where the user is admin and update
    the active-wasal pointer,
  - otherwise show a clear "You are not an admin of any community yet."
- Errors loading requests are surfaced both inline and via toast.
- A "Managing: <wasal name>" banner now sits at the top of the panel so the
  admin can see exactly which community they're acting on.
- Realtime subscription added on `wasal_join_requests` + `wasal_memberships`
  scoped to the admin's wasal, with an 8 s polling fallback and refresh on
  window focus.

## Issue 2 — Members couldn't leave a Wasal

### Root cause
RLS policy `memberships_update_admin` only lets admins update memberships,
so a member had no path to flip their own row to `removed`. There was also
no UI affordance.

### Fix
- New SECURITY DEFINER RPC `public.leave_wasal(_wasal_id, _farewell)` (see
  `db/0011_leave_wasal.sql`). It:
  - blocks unauthenticated callers,
  - blocks non-approved members,
  - blocks the **sole main_admin** from leaving (would orphan the community —
    they must promote a deputy first),
  - sets the caller's `wasal_memberships.status` to `'removed'` (status kept
    for audit/history),
  - declines any still-pending join request from the caller (clean re-join),
  - inserts a `feed_posts` row of `type = 'system'` with the farewell text
    so admins (and other members) see the departure in the home feed.
- New service method `membershipsService.leaveWasal(wasalId, farewell?)`.
- New `LeaveWasalSection` rendered on `/profile`, with a confirm dialog and
  optional 200-char farewell. Copy uses the requested "I have moved away"
  framing.
- `useActiveWasal` now verifies the stored active wasal corresponds to an
  approved membership; otherwise it clears the pointer and falls back to
  another approved wasal (or null). This is the access guard: a removed
  member who lands on `/home` has no active wasal and HomePage already
  redirects to discovery in that case.
- After leaving, the user is routed to `/find-wasal` and the active wasal
  is cleared.

## Schema / RLS changes

| Object | Change |
|---|---|
| `public.leave_wasal(uuid, text)` | New SECURITY DEFINER function. `EXECUTE` granted to `authenticated`. |
| `wasal_memberships` | No schema change. We re-use the existing `'removed'` value of the `membership_status` enum. |
| RLS | No new policies needed: leave goes through the SECURITY DEFINER RPC, so the existing restrictive `memberships_update_admin` policy stays as-is. |

## Final membership state model

| Status      | Meaning                                                | Set by                                                |
|-------------|--------------------------------------------------------|-------------------------------------------------------|
| `pending`   | Join request awaiting admin                            | `wasal_join_requests` insert (default)                |
| `approved`  | Active member (or admin)                               | `handle_new_wasal` trigger / `handle_join_request_decision` trigger |
| `declined`  | Admin rejected, or own pending request after self-leave| Admin update on `wasal_join_requests`, or `leave_wasal` |
| `removed`   | Member left (or future: admin removed)                 | `leave_wasal` RPC                                      |

The single source of truth for **access** is `wasal_memberships.status = 'approved'`.

## Files / components changed

- `db/0011_leave_wasal.sql` — new migration (SECURITY DEFINER `leave_wasal`).
- `src/services/memberships.ts` — added `listMyAdminWasals`, `leaveWasal`.
- `src/features/admin/pages/AdminPage.tsx` — admin-wasal resolution, error
  surfacing, realtime + polling, "Managing" banner.
- `src/features/community/hooks/useActiveWasal.ts` — verifies stored wasal
  is still an approved membership; clears stale pointers.
- `src/features/profile/components/LeaveWasalSection.tsx` — new section.
- `src/features/profile/pages/ProfilePage.tsx` — renders `LeaveWasalSection`.

## How to deploy

Run in the Supabase SQL editor (in order):
1. `db/0011_leave_wasal.sql`

No other DB changes required.

## Verified flows

- Member taps Join → request inserted into `wasal_join_requests` (`pending`).
- Admin opens `/admin` → admin's own wasal auto-resolved → request appears
  within 8 s (sooner via realtime if publication includes the table).
- Admin approves → trigger materializes membership → member's `JoinWasal`
  page flips to "approved" via realtime + polling.
- Admin declines → member sees "Request declined" state.
- Member opens `/profile` → "I have moved away" → confirm + optional
  farewell → membership flips to `removed`, system feed entry appears for
  admins, member is redirected to `/find-wasal`.
- Member's stored active wasal is cleared, so any deep link to `/home` or
  protected pages no longer resolves to the left wasal.

## Limitations

- "Other admins are notified" relies on the `feed_posts` system entry
  appearing in the home feed; we do not push a separate notification.
- Sole main_admin cannot leave; they must first promote a deputy_admin to
  main_admin (admin promotion UI is out of scope for this fix).
- Realtime requires `wasal_memberships` and `wasal_join_requests` to be in
  `supabase_realtime` (see `db/0010_realtime_memberships.sql`). Polling
  (8 s admin / 5 s join screen) is the reliable fallback either way.
- We use `'removed'` for self-leave (existing enum value). If product wants
  to distinguish self-leave vs admin-removal in future, add a new enum
  value `'left'` and branch the RPC.
