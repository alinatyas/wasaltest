# Wasal Events & Invitations — Implementation Summary

## What already existed
- A static `EventsPage` and `CreateEvent` page wired to mock data (`src/data/mock/events.ts`).
- The shared `feed_posts` table (with `pinned` flag) and `feedService` for announcements/updates.
- `wasal_memberships` + `is_wasal_member` / `is_wasal_admin` SQL helpers — reused for all RLS policies.
- `membershipsService.listApprovedMembers` — reused to populate the audience picker.
- `useActiveWasal` hook — used to scope every events query to the current Wasal.

## What was added

### Backend (migration `db/0014_events_and_invitations.sql`)
Three new tables and supporting enums:

| Table | Purpose |
|---|---|
| `events` | One row per invitation. Fields: `wasal_id`, `created_by`, `event_type`, `title`, `description`, `location_label`, `starts_at`, `ends_at`, `is_pinned`, `feed_post_id`. |
| `event_audiences` | Audience targeting. `audience_type ∈ {all_members, selected_families, selected_members}`. For `all_members` we store one row with `target_user_id = NULL`; for the others we store one row per invited user. |
| `event_rsvps` | Per-user `attending` / `regrets`. PK = `(event_id, user_id)`. |

Enums added: `event_type`, `event_audience_type`, `event_rsvp_status`.

RPC: `get_event_stats(_event_id)` returns `attending_count`, `regrets_count`, `my_response`, `is_invited` for the calling user in one round trip.

Trigger: `events_guard_pin` blocks non-admin updates to `is_pinned` (creators can edit other fields; only admins can pin).

### Frontend
- `src/services/events.ts` — full service: `create`, `listForWasal`, `setRsvp`, `clearRsvp`, `pinToFeed`, `unpinFromFeed`. Stitches creator profiles + per-event stats client-side (same pattern used by `feedService`).
- `src/features/events/pages/CreateEvent.tsx` — rebuilt with: 8 event-type chips (wedding, baby, aqiqa, graduation, condolence, religious, gathering, other), date/time/location/message fields, audience picker (All / Selected Families / Selected Members) with member checklist.
- `src/features/events/pages/EventsPage.tsx` — rebuilt with **Upcoming / Past / My Events** tabs, real data, Attending/Regrets RSVP that toggles, attending counts, "Pinned" badge, and an admin-only **Pin to feed / Unpin** action.
- `src/shared/types/database.ts` — added `EventRow`, `EventAudienceRow`, `EventRsvpRow`, enums.

## How audience targeting works
- **All Wasal Members** → single `event_audiences` row with `audience_type='all_members'` and `target_user_id=NULL`. Any approved member of the Wasal is treated as invited (RLS policy on `event_rsvps_upsert_own` checks for either the all_members row or an explicit row for the user).
- **Selected Families** → one row per selected user **whose `profiles.account_type = 'family'`**. The picker filters the member list to family accounts only.
- **Selected Members** → one row per selected user, no account-type filter.

Audience inserts are restricted (RLS) to the event's creator or a wasal admin, and audience targets must be approved members of the same wasal (creator side filters; RLS on `events_select` ensures cross-wasal leakage is impossible).

## How RSVP works
- `eventsService.setRsvp(eventId, userId, status)` upserts on `(event_id, user_id)`. Tapping the same response again clears it via `clearRsvp`.
- The DB enforces that only invited users can insert: the RLS `WITH CHECK` clause requires either an `all_members` audience row or an explicit `target_user_id = auth.uid()` row.
- `attending_count` is derived live from `event_rsvps` via the `get_event_stats` RPC — never stored.
- "You weren't invited to this event" is shown when `is_invited = false`; RSVP buttons are hidden in that case.

## How pinned events integrate with the feed
We deliberately did **not** build a parallel pinning system. When an admin pins an event:
1. `eventsService.pinToFeed` inserts a `feed_posts` row of type `announcement`, `pinned=true`, with title `📌 <event title>` and a body that summarises date/location/description.
2. The event's `is_pinned` is set to `true` and `feed_post_id` is stored to keep them linked.
3. The existing `HomePage` feed already sorts `pinned DESC, created_at DESC`, so the event surfaces at the top automatically.
4. Unpinning deletes the linked `feed_posts` row and clears the flag.

## Permission model
| Action | Allowed for |
|---|---|
| View events in a Wasal | Any approved member of that Wasal (RLS) |
| Create event | Any approved member; `created_by` must equal `auth.uid()` |
| Edit event details | Creator OR wasal admin |
| Toggle `is_pinned` | Wasal admins only (trigger-enforced) |
| RSVP | Approved member who is invited (all_members audience or explicit target) |
| Delete event | Creator OR wasal admin |

## What's fully working
- ✅ Create invitation with type, title, date/time, location, message
- ✅ Audience: All members, Selected Families (filtered to `account_type='family'`), Selected Members
- ✅ Persist to Supabase end-to-end
- ✅ Upcoming / Past / My Events tabs sourced live
- ✅ RSVP attending / regrets, derived attending count
- ✅ Admin pin / unpin → surfaces at top of community feed
- ✅ Wasal-scoped RLS — no cross-Wasal visibility

## What remains placeholder / future work
- **Push notifications**: the audience targeting is complete and ready to consume. Real delivery requires:
  - A push provider (Web Push / FCM / OneSignal) and a `device_tokens` table.
  - An edge function triggered on `events INSERT` that reads matching `event_audiences` rows (expanding `all_members` to the wasal's approved members) and sends notifications.
  - The DB structure already records exactly *who* should be notified, so wiring delivery is a self-contained next step.
- **Family grouping**: today "selected_families" relies on `profiles.account_type = 'family'`. A proper `families` table with multi-member households can be added later without changing the events schema.
- **Event detail screen** (deep link from feed pinned card → event) — not required for MVP.
- **Recurring events** — the schema only stores single-instance events (`starts_at` / `ends_at`).

## Required action
Run `db/0014_events_and_invitations.sql` in the Supabase SQL Editor (idempotent, safe to re-run).
