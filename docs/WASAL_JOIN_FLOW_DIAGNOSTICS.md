# Wasal Join Flow — Diagnostics & Fix Summary (Issues A & B)

Covers:
- **Issue A** — Pending requests resolve slowly or not at all.
- **Issue B** — Some users appear in the app but seem to be missing from `auth.users`.

## Final data model (no schema change)

| Table | Role | Source of truth? |
|---|---|---|
| `wasal_join_requests` | Workflow row created by the requester. UNIQUE `(wasal_id, user_id)`. | Drives **pending/declined screens**. |
| `wasal_memberships` | Materialized membership; created by trigger when a request is approved. UNIQUE `(wasal_id, user_id)`. | **Drives access** (`is_wasal_member`, RLS for feed/DMs, `/home` guard). |
| `profiles` | Display data, FK → `auth.users(id)`. | Display only. |
| `auth.users` | Identity. | Identity only — every membership/profile FKs into it. |

The DB trigger `handle_join_request_decision` keeps the two tables consistent: when a request flips to `approved`, it inserts/updates the matching `wasal_memberships` row and posts a welcome feed post.

## Root causes

### Issue A — slow / never-resolving pending state
1. `wasal_memberships` was **not in the realtime publication**, and `wasal_join_requests` may not be either if the user re-applied schema by hand.
2. The pending screen only had a **`window.focus`** fallback — sitting still on the screen with realtime broken meant the state never refreshed.

### Issue B — "ghost" users
- The 5 seeded AL Noor members (`omar.demo@wasal.test`, `fatima.demo@wasal.test`, `yusuf.demo@wasal.test`, `aisha.demo@wasal.test`, `khalid.demo@wasal.test`) **do exist in `auth.users`** — `db/seed_al_noor_members.sql` inserts them with a random hashed password (login disabled).
- The schema's FKs (`profiles.id REFERENCES auth.users(id)`, `wasal_memberships.user_id REFERENCES auth.users(id)`) make a true orphan **structurally impossible**.
- Conclusion: there is no integrity bug. The demo users are intentional directory fixtures.

## Fixes applied

| # | Change | File |
|---|---|---|
| 1 | 5-second polling fallback while `JoinWasal` is on the pending screen — guarantees approval resolves even if realtime is off. | `src/features/community/pages/JoinWasal.tsx` |
| 2 | Idempotent migration adding `wasal_memberships` and (re-asserting) `wasal_join_requests` to `supabase_realtime`. | `db/0010_realtime_memberships.sql` |
| 3 | Cleanup script to delete the 5 seed demo accounts when shipping to production. ON DELETE CASCADE removes their profiles + memberships. | `db/cleanup_demo_members.sql` |
| 4 | This diagnostics document. | `docs/WASAL_JOIN_FLOW_DIAGNOSTICS.md` |

No frontend logic changed beyond the polling tick. `/home` access guard, admin approval write path, and member directory query were already correct.

## Diagnostic SQL

```sql
-- A) Orphan profiles (FK enforces 0)
SELECT p.id, p.display_name FROM public.profiles p
LEFT JOIN auth.users u ON u.id = p.id WHERE u.id IS NULL;

-- B) Orphan memberships (FK enforces 0)
SELECT m.id, m.wasal_id, m.user_id FROM public.wasal_memberships m
LEFT JOIN auth.users u ON u.id = m.user_id WHERE u.id IS NULL;

-- C) Pending requests vs membership rows
SELECT r.id AS request_id, r.wasal_id, r.user_id,
       r.status AS request_status, r.created_at, r.reviewed_at,
       m.status AS membership_status, m.joined_at
FROM public.wasal_join_requests r
LEFT JOIN public.wasal_memberships m
  ON m.wasal_id = r.wasal_id AND m.user_id = r.user_id
ORDER BY r.created_at DESC;

-- D) Drift: approved request without approved membership (trigger failure)
SELECT r.id, r.wasal_id, r.user_id, r.status req_status, m.status mem_status
FROM public.wasal_join_requests r
LEFT JOIN public.wasal_memberships m
  ON m.wasal_id = r.wasal_id AND m.user_id = r.user_id
WHERE r.status = 'approved'
  AND (m.status IS NULL OR m.status <> 'approved');

-- E) The 5 seed/demo accounts (real auth.users, login disabled)
SELECT u.id, u.email, p.display_name
FROM auth.users u JOIN public.profiles p ON p.id = u.id
WHERE u.email LIKE '%@wasal.test';

-- F) Realtime publication — both tables MUST appear
SELECT schemaname, tablename FROM pg_publication_tables
WHERE pubname = 'supabase_realtime' ORDER BY tablename;
```

## End-to-end verification

1. Run `db/0010_realtime_memberships.sql` in Supabase SQL Editor.
2. Confirm via diagnostic **F** that both `wasal_join_requests` and `wasal_memberships` are listed.
3. As a new user, request to join an `approval`-policy Wasal.
4. As an admin in another session, approve the request.
5. The requester's pending screen flips to **"You're approved 🎉"** within 1 s (realtime) or at most 5 s (polling fallback).
6. The requester taps **Go to Home** → lands on `/home` with feed access.
7. Run diagnostic **D** — should return 0 rows.
8. (Production) Run `db/cleanup_demo_members.sql` to remove seed users.

## Confirmation

- Approvals resolve **immediately via realtime, with a guaranteed 5 s polling fallback**.
- Only **`auth.users`-backed identities** can be members — enforced by FKs at the DB level. The "ghost users" were the intentional seed accounts; they are real `auth.users` rows with login disabled.
- Member directory (`MembersPage`) reads from `wasal_memberships WHERE status = 'approved'` joined with `profiles`, so it stays consistent with the access guard.

## Limitations

- The polling tick fires every 5 s only on the pending screen — negligible cost, but if you want truly instant resolution everywhere, ensure the Supabase project has Realtime enabled at the project level (not just the publication).
- `cleanup_demo_members.sql` is destructive and irreversible — run only when you're sure the demo data isn't needed.
