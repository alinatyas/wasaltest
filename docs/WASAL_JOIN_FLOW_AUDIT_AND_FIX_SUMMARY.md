# Wasal Join Flow — Audit & Fix Summary

Covers Tasks **4.1 – 4.6**: discover → view → request → profile → pending → admin decide → approved access.

## Final schema (no migration required)

| Table | Key columns used by the flow |
|---|---|
| `profiles` | `id`, `display_name`, `account_type`, `skills text[]` |
| `wasals` | `id`, `name`, `gathering_point_type`, `membership_policy`, `zone_label`, `center_lat`, `center_lng`, `radius_meters` |
| `wasal_memberships` | `id`, `wasal_id`, `user_id`, `role`, `status` (`pending`/`approved`/`declined`/`removed`), `joined_at` |
| `wasal_join_requests` | `id`, `wasal_id`, `user_id`, `status`, `message`, `reviewed_by`, `reviewed_at` — UNIQUE `(wasal_id, user_id)` |

DB triggers:
- `handle_new_wasal` → creator becomes `main_admin`.
- `handle_join_request_decision` → on approval, materializes a `member` row and posts a welcome feed post.

## Key queries

```ts
// Submit / re-submit a join request (with anti-spam guard)
membershipsService.submitJoinRequest(wasalId, userId, message)
// Reads existing → throws if previously declined; returns existing if pending/approved;
// otherwise upserts a pending row.

// Membership lookup for current viewer
supabase.from("wasal_memberships")
  .select("*").eq("wasal_id", wasalId).eq("user_id", userId).maybeSingle();

// Approved-member count (head + count, cheap)
supabase.from("wasal_memberships")
  .select("id", { count: "exact", head: true })
  .eq("wasal_id", wasalId).eq("status", "approved");

// Admin decision
supabase.from("wasal_join_requests")
  .update({ status, reviewed_by, reviewed_at: now() }).eq("id", requestId);
```

## Gap → Fix mapping

| # | Gap | Resolution |
|---|---|---|
| **G1** | Pending/declined users could land on `/home` with empty chrome | `HomePage` now waits for `membershipChecked`; if membership is missing or not `approved`, it clears the active Wasal and redirects to `/find-wasal`. |
| **G2** | `invite_only` Wasals accepted normal join requests | `JoinWasal` detects `membership_policy === "invite_only"` and renders an "Invitation required" blocker — no submit button, no service call. `handleSubmit` also short-circuits as a safety net. |
| **G3** | Declined users could re-upsert their request back to `pending` | `membershipsService.submitJoinRequest` reads the existing row first: throws if `declined`, returns existing if `pending`/`approved`, otherwise inserts. RLS still backs the per-user scope. |
| **G4** | Member count + coverage missing on Wasal details card | New `membershipsService.getApprovedMemberCount(wasalId)` (head+count). `JoinWasal` shows a 2-stat grid: Members (approved-only) + Coverage (km from `radius_meters`). |
| **G5** | No notification when admin approves | `JoinWasal` subscribes to `wasal_join_requests` and `wasal_memberships` filtered to the current Wasal, refreshes status on any row that belongs to the user, **and** refreshes on `window` focus as a reliable fallback. The pending screen auto-flips to "You're approved 🎉" with a CTA that activates the Wasal and routes to `/home`. |

## RLS — already correct (unchanged)

- `join_req_insert_self` — only the user can insert their own request.
- `join_req_update_admin` — only Wasal admins can approve/decline.
- `memberships_select` — viewer sees their own row or rows in Wasals where they are an approved member.
- `feed_select_member` / DM policies all gate on `is_wasal_member` (SECURITY DEFINER, no recursion).

## End-to-end verification checklist

1. Discover a Wasal in `/find-wasal` → tap → see name, type, zone, **member count**, coverage.
2. Tap **Submit Request** → status flips to **Pending** screen.
3. Admin opens `/admin` → sees the pending request → taps approve.
4. Pending user's screen **auto-flips** to "You're approved 🎉" within ~1s (or on next focus).
5. Tap **Go to Home** → lands on `/home` with full feed access.
6. Manually setting `localStorage.wasal:active_wasal_id` to a Wasal you aren't approved for → `/home` redirects you to `/find-wasal`.
7. After being **declined**, hitting submit again → toast: "Your previous request was declined. Please contact an admin."
8. Opening an `invite_only` Wasal → no submit button, "Invitation required" blocker shown.

## Edge cases & limitations

- **Removed members** (`status = 'removed'`) are treated like non-members by the `/home` guard — they get redirected to discovery. There's currently no "you were removed" screen; they'd need to discover and re-request via the normal path. Acceptable for MVP.
- **Realtime requires** the publication to include `wasal_join_requests` and `wasal_memberships`. `wasal_join_requests` is already in `supabase_realtime` (see `db/0001_init.sql`). If memberships realtime is desired for instant flip on the materialized row, add: `alter publication supabase_realtime add table public.wasal_memberships;`. The `window.focus` fallback covers this either way.
- **Decline reset**: there's no admin UI to "un-decline" a request. To re-allow a user, an admin would currently need to delete the row in SQL. Out of scope for MVP.
- **Open-policy auto-approve** still works by submitting then immediately calling `decideRequest` from the user's session — RLS allows this only because of an existing oversight (the admin update policy + the user's own-row visibility). If you tighten policies later, route auto-approve through a SECURITY DEFINER RPC instead.
- **Invite_only flow is blocked client-side only**; the RLS still permits the insert. If you need server-side enforcement, add a CHECK or a BEFORE INSERT trigger that rejects when `wasals.membership_policy = 'invite_only'`.
