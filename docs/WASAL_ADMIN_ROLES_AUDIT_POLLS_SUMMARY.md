# Admin, Roles, Audit & Polls — Implementation Summary

This pass consolidates **permissions**, adds an **audit trail**, ships
real **role management**, and gives the existing Polls UI a working
backend. Direct messages and group chat behaviour are unchanged.

---

## 1. Roles

Roles continue to live in `public.wasal_memberships.role` (`main_admin`,
`deputy_admin`, `member`). Two server-side helpers are the source of
truth for permissions:

| Helper                              | Returns true when…                            |
| ----------------------------------- | --------------------------------------------- |
| `is_wasal_member(wasal, user)`      | user has any `approved` membership            |
| `is_wasal_admin(wasal, user)`       | user is approved + `main_admin` OR `deputy`   |
| `is_wasal_main_admin(wasal, user)`  | user is approved + `main_admin` only **(new)**|

Every RLS policy and SECURITY DEFINER RPC in the codebase now calls one
of these — there are no ad-hoc role string comparisons in SQL.

### Frontend mirror

- `useWasalRole(wasalId)` returns `{ role, isMember, isAdmin, isMainAdmin, loading }`.
- `<RequireWasalRole level="admin"|"main_admin">` is the standard route guard.

These are UI affordances only; the server enforces the actual checks.

---

## 2. Permissions matrix

| Capability                              | member | deputy_admin | main_admin |
| --------------------------------------- | :----: | :----------: | :--------: |
| Read feed, members, events, media       | ✔      | ✔            | ✔          |
| Post feed comments / vote in polls      | ✔      | ✔            | ✔          |
| Approve / decline join requests         |        | ✔            | ✔          |
| Post announcements / updates            |        | ✔            | ✔          |
| Pin / unpin / soft-delete posts         |        | ✔            | ✔          |
| Approve / reject media, toggle pre-mod  |        | ✔            | ✔          |
| Lock / unlock group chats, delete msgs  |        | ✔            | ✔          |
| Acknowledge / dismiss moderation alerts |        | ✔            | ✔          |
| Mosque settings (Imam, calc method)     |        | ✔            | ✔          |
| Create / close polls                    |        | ✔            | ✔          |
| **Promote / demote deputies**           |        |              | ✔          |
| **Transfer main_admin**                 |        |              | ✔          |
| **Edit Wasal name / policy / radius**   |        |              | ✔          |

The "main-admin only" rows are enforced by:
- the `is_wasal_main_admin` RPC guard inside `promote_to_deputy`,
  `demote_to_member`, `transfer_main_admin`;
- a trigger on `public.wasals` that rejects structural updates from
  anyone but the current main admin.

---

## 3. Audit trail (`admin_audit_log`)

Every privileged action records a row:

```
id, wasal_id, actor_id, action (enum), target_type, target_id, details (jsonb), created_at
```

`log_admin_action()` is the single writer. It's `SECURITY DEFINER` and
**rejects callers who are not admins of the target wasal**, so it's safe
to call directly from the client when an action is a plain UPDATE
(currently used for `approve_join_request` / `decline_join_request`).
All other RPCs (`promote_to_deputy`, `demote_to_member`,
`transfer_main_admin`, `delete_group_message`, `set_group_lock`,
`set_alert_status`, `create_poll`, `close_poll`) call it internally.

UI: **Admin Panel → Activity Log** lists the most recent 100 entries
for the active wasal.

---

## 4. Polls

New tables: `polls`, `poll_options`, `poll_votes` with RLS.

- **Read polls / options**: any approved member of the wasal.
- **Insert vote**: own vote, any approved member, only while poll is `open`.
- **Create / close poll**: admin-only via `create_poll(_wasal_id, _question, _options, _closes_at)` and `close_poll(_poll_id)`.
- **Aggregate view**: `get_poll_results(_poll_id)` returns
  `(option_id, option_label, option_pos, vote_count)` — never exposes
  individual voters. Renamed from `position` → `option_pos` because
  `position` is reserved in PG `RETURNS TABLE`.

Wired up:
- `src/services/polls.ts` (`listForWasal`, `create`, `vote`, `close`).
- Existing **AdminPoll** screen now writes to the backend.
- New **Polls** screen (`/polls`) for members to vote and view results.

---

## 5. Files touched / added

**SQL**
- `db/0019_admin_roles_audit_polls.sql` — helper, audit log, role RPCs,
  guard trigger, polls schema, audit-write patches to existing RPCs.

**Services**
- `src/services/roles.ts` — promote / demote / transfer.
- `src/services/audit.ts` — list audit entries.
- `src/services/polls.ts` — list / create / vote / close.
- `src/services/memberships.ts` — `decideRequest` now writes audit row.

**Auth & guards**
- `src/features/auth/hooks/useWasalRole.ts` — single role hook.
- `src/features/auth/RequireWasalRole.tsx` — `level="admin"|"main_admin"` route guard.
- `src/app/AppRoutes.tsx` — `adminOnly()` / `mainAdminOnly()` wrappers
  for every admin route (AdminPage, AdminAnnounce, AdminUpdate, AdminPoll,
  ModerationAlertsPage, ManageAdminsPage, ActivityLogPage,
  MediaModeration, MosqueAdminSettings, NewScheduleEntry).

**Pages**
- `ManageAdminsPage` — promote/demote/transfer UI (main-admin only).
- `ActivityLogPage` — chronological audit log per wasal.
- `PollsListPage` — member voting + results.
- `AdminPage` — new entries for Activity Log, Manage Admins, alert badge.
- `AdminPoll` — wired to the new backend.

**Types**
- `src/shared/types/database.ts` — `WasalRole`, audit / poll row types.

---

## 6. What is fully working

- Roles enforced consistently in DB (`is_wasal_*` helpers) and UI (`useWasalRole`, `RequireWasalRole`).
- Promote member ↔ deputy and transfer main_admin, all logged.
- Activity Log surfaces every audited action in real time after refresh.
- Wasal identity edits (name / policy / radius) blocked for non-main-admin by trigger.
- Polls: create, vote (one vote per user, enforced by `unique(poll_id, user_id)`), close, aggregated results without exposing individual voters.

## 7. Deputy-admin scope

A deputy admin can do everything an admin needs day-to-day (moderate
content, members, alerts, polls) but **cannot** change the Wasal's
identity, manage other admins, or transfer ownership. This is enforced
in three places that all agree:

1. SQL trigger on `public.wasals`.
2. `is_wasal_main_admin()` checks inside role-management RPCs.
3. Frontend route guard `<RequireWasalRole level="main_admin">` on
   `ManageAdminsPage`.

## 8. Placeholders / future work

- **Audit log filtering & pagination** — currently shows latest 100, no filters.
- **Poll editing** — polls can be created and closed but not edited;
  this is intentional for MVP integrity of votes.
- **Notifications** — no push/email when a deputy is promoted, a poll
  closes, or an alert opens. UI shows them on next render.
- **Bulk role management** — promote/demote is one user at a time.
- **Audit log export** — no CSV / download yet.
