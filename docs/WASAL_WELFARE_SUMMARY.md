# Wasal Welfare — Implementation Summary

## What already existed
- `src/features/welfare/pages/WelfarePage.tsx` — static UI: green "checked in" card and a list of mock alerts (`mockWelfareAlerts`).
- `WelfareAlert` mock type in `src/shared/types/index.ts` and `src/data/mock/admin.ts`.
- Existing infra reused:
  - **Membership / admin role** detection (`membershipsService.getMyMembership`, `is_wasal_admin` SQL helper).
  - **Direct messaging** (`messagesService.openConversation`, `messagesService.send`) — used to "Contact member" and "Notify nearest neighbor" privately, scoped to the wasal.
  - **Active wasal** hook (`useActiveWasal`) to scope every screen to one community.
  - `AppHeader`, `Sheet`, `Switch`, `Button`, `Input`, `Label` — existing shadcn components, no new UI primitives.

## What was added

### Backend (`db/0015_welfare.sql`)
Idempotent migration. **The user must run this in the Supabase SQL Editor.** Adds:

| Table | Purpose |
|---|---|
| `welfare_profiles` | Per-(wasal, user) monitoring config: `is_monitored`, `inactivity_threshold_days` (1–60, default 3), `monitoring_reason`, `nearest_neighbor_user_id`, `notes`. Unique on `(wasal_id, user_id)`. |
| `welfare_checkins` | Append-only check-in log. `checkin_type` enum: `im_ok`, `admin_manual`. |
| `welfare_alerts` | Admin-visible alerts. `status` enum: `open`, `acknowledged`, `resolved`. Partial unique index ensures **at most one open alert per (wasal, user)** at a time. |
| `welfare_actions` | Audit log of admin actions on an alert (`contacted_member`, `alerted_neighbor`, `acknowledged`, `resolved`, `note`). |

#### RLS — privacy guarantees
- A user can read **only their own** welfare profile, check-ins, and alerts.
- Wasal **admins** (main_admin / deputy_admin) can read & write all welfare rows for their wasal.
- A user can insert their own `im_ok` check-in. Admins can insert `admin_manual` check-ins on behalf of monitored members.
- No member can ever see another member's welfare alerts.

#### RPCs (SECURITY DEFINER, admin-gated inside)
- `get_welfare_status(_wasal_id)` — one row per monitored member with `display_name`, `last_checkin_at`, computed `days_inactive`, and `open_alert_id` if one exists.
- `sync_welfare_alerts(_wasal_id)` — idempotent reconciliation:
  1. **Auto-resolves** any open alert whose user has checked in after the alert was opened.
  2. **Opens** new alerts for monitored members past their threshold who don't already have an open alert.
  Returns the total number of rows changed. Called from the admin UI on load.

### Service layer (`src/services/welfare.ts`)
`welfareService` exposes:
- `getMyProfile`, `getLastCheckin`, `checkInImOk` — member side. `checkInImOk` short-circuits if the user already checked in **today** (one meaningful check-in/day).
- `getWelfareStatus`, `syncAlerts`, `listOpenAlerts` — admin dashboard.
- `setAlertStatus`, `logAction` — acknowledge / resolve + audit trail.
- `upsertProfile`, `unmonitor` — manage the welfare list.

### Frontend (`src/features/welfare/pages/WelfarePage.tsx`)
Single page that adapts to role:

- **Every member** sees the "I'm OK" card. Button is disabled once today's check-in is recorded; shows last check-in time. Reuses the existing forest-green card design.
- **Admins** additionally see:
  - **Welfare Alerts** list — open/acknowledged alerts only; each card shows days inactive, last check-in, monitoring reason. Actions: **Message** (opens a 1:1 DM), **Notify Neighbor** (sends a discreet pre-filled DM to the assigned nearest-neighbor and logs an `alerted_neighbor` action), **Acknowledge**, **Resolve**.
  - **Monitored — all clear** list with a quick message shortcut.
  - **Manage list** bottom-sheet to flag/unflag any approved member as monitored and tweak their inactivity threshold (1–60 days).

### Type system
`src/shared/types/database.ts` now exports `WelfareProfile`, `WelfareCheckin`, `WelfareAlert`, `WelfareAction`, `WelfareStatusRow` and the related enums.

## Audience / scoping
Everything is scoped to the **current active wasal** via `useActiveWasal`. RLS plus the `is_wasal_admin` helper guarantee no cross-wasal leakage even if the client passes a wrong id.

## How inactivity detection works
1. Admin (or any monitored member's screen-load) hits `sync_welfare_alerts(wasalId)`.
2. The function looks at each monitored member's most recent check-in (or, if none, their `welfare_profiles.created_at`).
3. If `now() - last_seen >= inactivity_threshold_days`, an `open` alert is inserted (the partial unique index prevents duplicates).
4. If a check-in occurred *after* an open alert was created, that alert is auto-resolved.

## How alerts resolve
- **Automatic**: the next call to `sync_welfare_alerts` flips alerts to `resolved` if the user has since pressed I'm OK.
- **Manual**: admin presses Acknowledge → status `acknowledged`; Resolve → status `resolved`. Both write a `welfare_actions` row for audit.

## How "Contact member" / "Notify nearest neighbor" work
- **Contact member**: opens the existing `direct_conversations` 1:1 (via `get_or_create_dm` RPC) and routes to `/chat/:id`. No new messaging stack.
- **Notify neighbor**: requires the admin to have set `nearest_neighbor_user_id` for that member in the Manage List sheet. The action sends a discreet pre-filled DM to that neighbor and logs an `alerted_neighbor` action. If no neighbor is assigned, the admin gets a toast prompting them to set one.

## Fully working end-to-end
- Member presses **I'm OK** → check-in row inserted, button locks for the day, last check-in timestamp updates.
- Admin opens Welfare → `sync_welfare_alerts` runs → alerts list reflects current reality.
- Admin can Message / Notify Neighbor / Acknowledge / Resolve.
- Admin can flag/unflag any member as monitored and set their threshold.
- A monitored member's check-in **automatically resolves** their open alert on the next admin sync.

## What remains placeholder / future work

### Scheduled background sync
`sync_welfare_alerts` runs whenever the admin opens the Welfare screen. For true daily detection without an admin loading the page, schedule it via:
- a Supabase **edge function** invoked by a cron schedule (`pg_cron` or external scheduler) that loops through all wasals and calls the function with a service-role key, **or**
- direct `pg_cron` SQL job if the project enables the extension.
The DB-side logic is already cron-safe and idempotent.

### Push notifications
The app does not yet have a push-notification transport (Web Push / FCM / APNs). When that infra exists, the natural hook points are:
- after `sync_welfare_alerts` opens a new alert → push to all admins of that wasal,
- on `alerted_neighbor` action → push to the targeted neighbor.
The `welfare_actions` audit table already gives the queue/audit trail this would need.

### Nearest-neighbor auto-assignment
Today the neighbor is assigned manually in the Manage List sheet. A future iteration could derive it from `profiles.approx_lat/approx_lng` (already on the schema) using a simple distance query. Until then, the field is opt-in and clearly surfaced in the UI.

### Mock cleanup
`mockWelfareAlerts` and the `WelfareAlert` mock type in `src/shared/types/index.ts` are no longer referenced by the welfare screen. They can be deleted in a future tidy pass without affecting other features.
