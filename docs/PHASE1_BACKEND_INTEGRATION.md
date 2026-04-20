# Wasal MVP Phase 1 — Backend Integration Summary

## ⚠️ Required manual setup (do this first!)

1. **Create the schema** — Open the Supabase dashboard → **SQL Editor** → paste & run the entire contents of `db/0001_init.sql`. This creates all tables, enums, RLS policies, triggers, helper functions, and enables realtime.

2. **Configure Auth (Email OTP)** — In Supabase dashboard:
   - **Authentication → Providers → Email** → enable **Email OTP** (disable "Confirm email" / magic links if you only want OTP).
   - **Authentication → URL Configuration** → set **Site URL** to your dev preview URL (e.g. `https://id-preview--…lovable.app`) and add it to **Redirect URLs**.
   - (Optional) Customize the OTP email template under **Authentication → Email Templates → Magic Link**.

3. **Restart the dev server** so `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) is picked up.

You're done. The app is now fully wired.

---

## What was analyzed

The prototype was a clean, well-structured client-only React app using mock data in `src/data/mock/*`. It had 8 feature modules (`onboarding`, `community`, `home`, `members`, `chat`, `admin`, `profile`, etc.), shared layout components, a centralized `ROUTES` constant, and feature-based folders. We preserved this structure and added the backend without disrupting it.

## What was created

### Database (`db/0001_init.sql`)

Tables: `profiles`, `wasals`, `wasal_memberships`, `wasal_join_requests`, `feed_posts`, `direct_conversations`, `direct_conversation_participants`, `direct_messages`.

Enums: `account_type`, `gathering_point_type`, `membership_policy` (`open`/`approval`/`invite_only`), `wasal_role` (`member`/`main_admin`/`deputy_admin` — deputy reserved for phase 2), `membership_status`, `feed_post_type`.

Helper functions (`SECURITY DEFINER`, avoid RLS recursion):
- `is_wasal_member(wasal_id, user_id)` / `is_wasal_admin(...)` — used in policies.
- `get_or_create_dm(wasal_id, other_user)` — opens or creates a 1:1 DM.

Triggers:
- `handle_new_wasal` → creator auto-becomes `main_admin`.
- `handle_join_request_decision` → approving a request creates the membership AND posts a "X just joined 👋" welcome post.
- `touch_updated_at` on profiles & wasals.

RLS: Strict — profiles visible to self + co-members; wasals are public-discoverable; memberships/feed/DMs scoped to approved members; admin-only writes for feed and join-request decisions.

Realtime: `direct_messages`, `feed_posts`, `wasal_join_requests` are added to the `supabase_realtime` publication.

### Frontend integration layer

```
src/lib/supabase.ts                    — single shared client
src/shared/types/database.ts           — entity types matching the schema
src/features/auth/AuthProvider.tsx     — session context (subscribes BEFORE getSession)
src/features/auth/RequireAuth.tsx      — route guard
src/features/auth/hooks/useProfile.ts  — current user's profile
src/features/community/hooks/useActiveWasal.ts — currently-selected wasal (localStorage)
src/features/community/utils/wasalAdapter.ts   — DB row → legacy card type
src/services/profiles.ts               — profile CRUD
src/services/wasals.ts                 — list/get/create wasals + my wasals
src/services/memberships.ts            — join requests + admin decisions
src/services/feed.ts                   — announcements
src/services/messages.ts               — DM open/list/send + my conversations
```

### Screens connected to live data

| Screen | What's live |
|---|---|
| **EmailEntry** (was PhoneEntry) | Sends OTP via `signInWithOtp` |
| **OTPVerify** | Verifies token, branches to `OnboardingSuccess` (no profile) or `Home` |
| **OnboardingSuccess** | Profile creation form → writes to `profiles` |
| **Index** | Routes user based on session + profile presence |
| **FindWasal / GeoDiscovery** | Lists real wasals from DB |
| **CreateWasal** | Inserts wasal; trigger makes you main_admin; sets it active |
| **JoinWasal** | Reads wasal + your membership/request; submits request (or auto-joins if `open`) |
| **HomePage** | Feed posts (with realtime), admin shortcuts when applicable |
| **MembersPage** | Approved members of the active wasal |
| **MemberProfile** | Real profile + opens 1:1 DM via `get_or_create_dm` |
| **ChatPage** | Lists your conversations |
| **ChatThread** | Realtime DMs (insert subscription) |
| **AdminPage** | Pending requests with approve/decline + member count |
| **AdminAnnounce** | Inserts a `feed_posts` row |
| **ProfilePage** | View + edit current profile, sign out |

## Flows that are now end-to-end

1. **Signup/Signin**: Email → OTP → profile setup → home.
2. **Create a Wasal**: 3-step wizard → DB insert → creator becomes main_admin.
3. **Join a Wasal**: Browse → submit request → status (pending/approved/declined) → admin approval triggers welcome post + membership.
4. **Admin moderation**: Review queue, approve/decline.
5. **Announcements**: Admin posts → appears in member feed in realtime.
6. **DM**: From a member's profile → opens conversation → realtime messages.

## Assumptions made

- **Email OTP** instead of phone OTP (per your choice). To switch later: enable an SMS provider in Supabase Auth, then change `signInWithOtp({ email })` → `{ phone }` and `verifyOtp({ type: 'email' })` → `{ type: 'sms' }` in `EmailEntry.tsx` and `OTPVerify.tsx`. The `profiles.phone` column is already there.
- **One profile per auth user** — enforced by `profiles.id` being a PK that references `auth.users(id)`.
- **"One account per phone number"** is naturally enforced once you switch to phone OTP (Supabase enforces uniqueness on phone).
- **Active Wasal** is tracked in `localStorage` for Phase 1 (key: `wasal:active_wasal_id`). Replace with a server-side preference if you need multi-device sync.

## Still placeholder / not production-ready

- **Map polygons / geofencing**: `wasals.boundary_geojson` (jsonb) is reserved. Switch to PostGIS `geography(POLYGON, 4326)` and add overlap detection for phase 2.
- **Member-count on wasal cards**: Adapter sets `members: 0` — add a SQL view or a per-card count query if needed.
- **Mock-data screens still live**: `Events`, `Services`, `Media`, `Welfare`, `AdminPoll` — intentionally untouched (out of Phase 1 scope).
- **Avatar upload**: `profiles.avatar_url` is a column but no upload UI yet — add Supabase Storage when needed.
- **Group chats**: schema supports >2 participants per `direct_conversations`, but the UI only opens 1:1 today.
- **Notifications / email digests**: not implemented.

## Recommended next steps for Phase 2

1. **Phone OTP** — wire Twilio/MessageBird in Supabase Auth, swap email→phone in the two onboarding files.
2. **PostGIS** — convert `boundary_geojson` to a `geography` column, enforce one-wasal-per-zone, and add "find wasals containing my location" via `ST_Contains`.
3. **Member counts & feed unread badges** — create a `wasal_stats` view.
4. **Avatar uploads** — Supabase Storage bucket `avatars` with RLS like `auth.uid() = (storage.foldername(name))[1]::uuid`.
5. **Group conversations** — already structurally supported; add a "create group" UI.
6. **Push notifications** — Supabase Edge Functions + Web Push / FCM for new DMs and announcements.
7. **Admin: deputy admins, member removal, edit wasal settings UI** — schema is ready.
8. **Generated DB types** — replace `src/shared/types/database.ts` with `npx supabase gen types typescript --project-id swzlkwiaulbkqeqyvhqy > src/shared/types/database.ts` for full type-safety on inserts.
