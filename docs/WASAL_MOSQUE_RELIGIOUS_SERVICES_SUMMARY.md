# Wasal Mosque Religious Services Summary

## Goal

Add a Religious Services module that is **only visible / usable when the
active wasal's `gathering_point_type = 'mosque'`**. All other wasal types
(majlis / social_center / residential) keep their existing behaviour.

## What was already present

Re-used from the existing app — no duplication:

| Capability                | Existing system                                        | How we used it |
|---------------------------|--------------------------------------------------------|----------------|
| Auth + active wasal       | `AuthProvider`, `useActiveWasal`                       | Wasal id, type, coords come from here |
| Membership / role gating  | `wasal_memberships`, `is_wasal_member`, `is_wasal_admin` | Re-used in all new RLS policies |
| Approved-member guard     | `useActiveWasal` already drops stale wasals            | Mosque pages also re-check via `getMyMembership` |
| Direct messaging          | `direct_conversations` + `get_or_create_dm` RPC        | "Ask the Imam" wraps `get_or_create_dm` |
| Feed & announcements      | `feed_posts` (`announcement`, `update`, `question`)    | Mosque-wide announcements continue to use the regular feed (gating is by wasal type, not by post type) |
| Admin panel               | `AdminPage`                                            | Added a single "Mosque Settings" CTA when wasal is mosque |
| Expert/imam capability    | `wasal_memberships.is_expert` + `expert_title`         | Imam pointer is stored separately so it's a single source of truth per mosque |

## What was added

### 1. Database — `db/0013_mosque_religious_services.sql`

New tables (all RLS-locked):

- **`mosque_settings`** — one row per mosque-type wasal.
  Fields: `imam_user_id`, `calc_method` (MWL/ISNA/Egypt/Makkah/…),
  `asr_method` (Standard/Hanafi), `timezone`.
  RLS: members can read; admins can upsert/update.

- **`mosque_schedules`** — calendar entries by category.
  Fields: `category` (`daily_prayer | ramadan_special | class | event | iftar`),
  `title`, `description`, `start_at`, `end_at`, optional `day_time` +
  `weekday_mask` for repeating entries, `location`.
  RLS: members read; admins insert/update/delete.

- **`prayer_notification_prefs`** — per-(user, mosque) toggles.
  Master toggle (`prayer_reminders_enabled`) plus per-prayer toggles
  (Fajr / Dhuhr / Asr / Maghrib / Isha).
  RLS: each user reads/writes their own row only; insert requires the
  user to actually be a member of the wasal.

- **`iftar_signups`** — lightweight RSVP on iftar entries.
  Response enum: `attending | interested | volunteering`.
  RLS: members of the schedule's wasal can read; users can only
  insert/update/delete **their own** signup.

New RPC:

- **`ask_imam(_wasal_id uuid) returns uuid`** — SECURITY DEFINER.
  Validates the wasal is type=mosque, the caller is an approved member,
  and an Imam is configured, then defers to `get_or_create_dm`. Returns
  the conversation id.

### 2. Frontend (all under `src/features/mosque/`)

| File | Purpose |
|------|---------|
| `utils/prayerTimes.ts` | Prayer-time computation (uses [`adhan` 4.4.3](https://www.npmjs.com/package/adhan)) + helpers |
| `hooks/usePrayerTimes.ts` | Resolves coords (mosque → device → Makkah fallback) and ticks the countdown |
| `hooks/useIsMosqueWasal.ts` | Single source of truth for "should mosque-only UI render?" |
| `components/PrayerCard.tsx` | Home widget: 5 prayers + next-up + countdown + entry points |
| `pages/MosqueSchedule.tsx` | Tabbed schedule list (All / Classes / Events / Ramadan / Iftar) |
| `pages/NewScheduleEntry.tsx` | Admin form to add a schedule entry |
| `pages/PrayerNotificationsPage.tsx` | User toggles for prayer reminders |
| `pages/MosqueAdminSettings.tsx` | Admin selects Imam + calculation methods |

New service:

- `src/services/mosque.ts` — typed wrappers for settings, schedules,
  prefs, iftar signups, and the `ask_imam` RPC.

New routes:

```
/mosque/schedule           (members)
/mosque/schedule/new       (admins)
/mosque/notifications      (members)
/mosque/admin              (admins)
```

HomePage was modified in exactly two places, both gated on
`wasal.gathering_point_type === 'mosque'`:

1. `<PrayerCard wasal={wasal} />` rendered above the admin/community
   action rows.
2. `<MosqueQuickRow>` — two buttons: **Ask the Imam** (calls
   `mosqueService.askImam` and routes to the resulting chat thread) and
   **Mosque Schedule**.

`AdminPage` was modified in one place: a single "Mosque Settings" button
appears only when `adminWasal.gathering_point_type === 'mosque'`.

## How mosque-only gating works

There is no role-based feature flag — gating is purely by wasal type.

**Frontend:** every mosque-only render path checks
`wasal.gathering_point_type === 'mosque'` and either skips rendering
(HomePage, AdminPage) or redirects (the `/mosque/*` pages themselves
also redirect if the active wasal isn't a mosque, in case a user
deep-links).

**Backend:** the only mosque-type-checking enforcement is in the
`ask_imam` RPC (raises if the wasal isn't a mosque). The other tables
intentionally allow rows for any wasal so an admin can pre-configure a
mosque before officially flipping its type — but RLS still requires
admin/member status, so nothing leaks across communities.

## Schema/tables used

- New: `mosque_settings`, `mosque_schedules`, `prayer_notification_prefs`,
  `iftar_signups`
- New enums: `mosque_schedule_category`, `iftar_response`
- New RPC: `ask_imam`
- Re-used: `wasals`, `wasal_memberships`, `direct_conversations`,
  `direct_conversation_participants`, `direct_messages`, `profiles`,
  `is_wasal_member`, `is_wasal_admin`, `get_or_create_dm`

## How prayer times are sourced

Precedence (in the hook):

1. **Mosque coordinates** (`wasals.center_lat / center_lng`) — preferred
   so all members of a mosque see the same times.
2. **Device GPS** — used if the mosque has no coordinates yet.
3. **Makkah fallback** (`21.3891, 39.8579`) — last-resort so the UI
   never breaks.

Calculation method comes from `mosque_settings.calc_method` (default
MWL); Asr method is Standard or Hanafi. Both are admin-editable from
the Mosque Settings screen. Times are computed locally with `adhan`
and re-tick every 30 seconds for the next-prayer countdown.

The prayer card surfaces the source ("mosque location" / "your
location" / "default (Makkah)") so users know which set of times they
are seeing.

## How "Ask the Imam" works

1. Admin opens **Admin Panel → Mosque Settings** and selects an
   approved member as the Imam (saved into `mosque_settings.imam_user_id`).
2. Any approved mosque member taps **Ask the Imam** on the Home screen.
3. Frontend calls `mosqueService.askImam(wasalId)`.
4. The `ask_imam` RPC validates type=mosque + membership + Imam exists,
   then re-uses the existing `get_or_create_dm` RPC.
5. Frontend navigates to `/chat/:id` — exactly the same chat surface as
   member-to-member DMs. Only the two participants can see the thread
   (existing direct-messages RLS).

If the admin hasn't configured an Imam yet, the RPC raises
`No Imam has been configured for this mosque yet` and the UI surfaces
the message via toast.

## How announcements / schedules are structured

- **Mosque-wide announcements / lessons / Friday-sermon notices /
  Ramadan event posts** continue to use the existing `feed_posts`
  table. No duplication: when a mosque admin posts an announcement,
  it shows on the same feed members already use. Since the wasal IS
  the mosque, all feed_posts are implicitly mosque-scoped.
- **Time-bound entries** (class timetables, event schedules,
  Ramadan-special programmes, Iftar coordination) live in
  `mosque_schedules` with a `category` discriminator. The
  `MosqueSchedule` page exposes them with category-tabs so members can
  jump to "Classes" / "Ramadan" / "Iftar" instantly.
- Iftar entries can additionally collect lightweight RSVPs via
  `iftar_signups` (frontend RSVP UI is wired at the data layer; the
  signup chip can be added to the schedule item card without any DB
  change — see "Remaining work").

## What is fully working

- ✅ Mosque-only gating end-to-end (UI hides + pages redirect)
- ✅ Daily prayer times with next-prayer highlight + countdown
- ✅ Mosque coordinates → device GPS → Makkah fallback chain
- ✅ Admin-configurable calc method (MWL/ISNA/Egypt/Makkah/…)
- ✅ Per-user prayer notification preferences (master + per-prayer toggles)
- ✅ Admin-managed schedule entries (create / list / delete) across
     `class | event | ramadan_special | iftar | daily_prayer` categories
- ✅ "Ask the Imam" — private DM via dedicated RPC, reusing chat surface
- ✅ Admin "Mosque Settings" page (Imam, calc method, asr method)
- ✅ All new tables RLS-locked: members read, admins write
- ✅ TypeScript build: clean

## Remaining placeholder / future work

1. **Push delivery for prayer reminders.** Preferences are persisted
   and the 10-minutes-before semantics is documented, but actual push
   delivery requires the mobile app build + a scheduled worker. The
   `prayer_notification_prefs` schema is the only DB shape needed; a
   future Edge Function can read it and dispatch.
2. **Iftar RSVP UI on the schedule card.** Backend (`iftar_signups`,
   service methods, RLS) is complete. A small "Attending / Interested
   / Volunteering" chip on `iftar`-category cards can be wired in
   without further DB work.
3. **Editing schedule entries.** Today the admin UI supports add +
   delete; in-place edit can reuse the same form.
4. **Schedule edit/recurrence UI.** The DB supports `day_time` +
   `weekday_mask` for repeating entries; the admin form currently only
   exposes one-off `start_at`. Recurrence editor is straightforward
   future work.
5. **Realtime updates on the schedule page.** Today it loads on mount.
   A `supabase.channel('mosque_sched:wasalId')` subscription would be
   a one-screen addition (mirroring the pattern in HomePage).
6. **Multiple Imams / co-leaders.** `mosque_settings.imam_user_id` is a
   single pointer for MVP. If multiple religious leaders need to share
   the inbox, a future `mosque_leaders` table can replace it without
   touching the public API of `ask_imam` (we'd just round-robin or
   route to a shared conversation).

## Action required after merge

Run `db/0013_mosque_religious_services.sql` in the Supabase SQL editor
once. The migration is idempotent and safe to re-run. After it lands:

1. Open the active mosque wasal as an admin → **Admin Panel → Mosque
   Settings** → select an Imam.
2. Tap **Mosque Schedule → +** to add a class / event / Ramadan / iftar
   entry.
3. From any member account in the same mosque, **Ask the Imam** opens a
   private chat with the configured Imam.
