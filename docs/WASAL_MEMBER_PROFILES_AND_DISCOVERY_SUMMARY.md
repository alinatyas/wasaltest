# Wasal — Member Profiles & Community Discovery Summary

## Frontend pieces found
- `src/features/profile/pages/ProfilePage.tsx` — own profile (view + edit), already wired to `profilesService.upsert`. Skill list was hardcoded.
- `src/features/members/pages/MembersPage.tsx` — Wasal member directory; only had a name search.
- `src/features/members/pages/MemberProfile.tsx` — other-member detail; already wired to `profilesService.getById` + DM open.
- `src/features/auth/hooks/useProfile.ts` — current-user profile loader (kept as-is).
- `src/services/profiles.ts`, `src/services/memberships.ts`, `src/lib/supabase.ts` — existing data layer reused.
- `src/features/community/hooks/useGeolocation.ts` — reused for "Use current location" in profile editor.

## Backend changes (migration `db/0004_profiles_discovery.sql`)
**Run this SQL in the Supabase SQL editor before testing.**

### `profiles` — added columns
| Column | Type | Notes |
|---|---|---|
| `bio` | text | Optional "What I Can Offer" / short description (max 280 chars enforced client-side). |
| `approx_lat` | double precision | Stored only when the user opts in. Client rounds to ~3dp (~110 m) before sending. |
| `approx_lng` | double precision | Same as above. |
| `is_location_visible` | boolean (default `false`) | Master switch — when `false`, UI hides location entirely. |

No new RLS policies were needed: the existing `profiles_select_co_members` policy already restricts profile reads to the user themselves OR an approved co-member of any shared Wasal. Privacy of `approx_lat/lng` is enforced by the client respecting `is_location_visible`, plus the row-level guarantee that only co-members can see the row at all.

### `skills_catalog` — new curated table
```
id uuid pk, name text unique, category text, created_at timestamptz
```
- Seeded with 22 common community skills across 5 categories (Trades / Health / Professional / Education / Community).
- RLS: read-only for all authenticated users. No insert/update policy (curated server-side).
- Used by:
  - `ProfilePage` — grouped chip picker.
  - `MembersPage` — filter chip row (only shows skills that ≥1 member has).

### `wasal_memberships`
No schema changes — the existing `listApprovedMembers` query was extended to embed the new profile columns (`bio`, `street_label`, `zone_label`, `is_location_visible`).

## Queries / relationships used
- **Own profile load:** `profiles.select(*).eq(id, auth.uid())` via `profilesService.getById` + `useProfile` hook.
- **Own profile save:** `profiles.upsert({ id, …fields }, { onConflict: 'id' })`.
- **Member directory:** `wasal_memberships.select('*, profile:profiles!wasal_memberships_user_id_fkey(…)') .eq(wasal_id, X) .eq(status, 'approved')` — uses the FK added by migration `0002`.
- **Skills catalog:** `skills_catalog.select(*).order(category).order(name)`.
- **Other member view:** `profiles.select(*).eq(id, :id)` — the `profiles_select_co_members` RLS policy ensures only co-Wasal members can read the row.

## Flows that now work end-to-end
1. **View own profile** — `/profile` shows display name, account type, bio, street/zone, skills, and location-sharing state.
2. **Edit own profile** — name, account type, bio (with character counter), street/zone, multi-select skills (grouped by category from catalog), location visibility toggle, and "Use current location" button (rounds to ~110 m). Saved to Supabase via `profilesService.upsert`.
3. **Browse approved members** — `/members` lists co-members of the active Wasal. Each row shows name, admin badge, top 3 skills, "What I Can Offer" preview, and (if shared) location label.
4. **Filter by skill** — multi-select chip row above the list. AND semantics: a member must have ALL selected skills. "Reset" clears filters; the chip row only shows skills that at least one member actually has.
5. **Open another member's profile** — `/members/:id` shows display name, account type, bio, skills, and approximate location only when `is_location_visible = true`. "Message" button opens a Wasal-scoped DM (kept from previous implementation).

## Privacy / access rules implemented
| Rule | Where it's enforced |
|---|---|
| Only authenticated users can use this feature | `RequireAuth` route guards |
| Profile reads restricted to self + co-Wasal members | `profiles_select_co_members` RLS (migration 0001) |
| Member directory only lists approved members of one Wasal | `listApprovedMembers` filters `status='approved'` + `wasal_id`; RLS double-enforces |
| Approximate location only shown when shared | Client checks `is_location_visible` in `MembersPage` and `MemberProfile`; `ProfilePage` saves `null` for the coords whenever the toggle is off |
| Coordinates are stored coarse | Client rounds to 3dp (~110 m) before upsert |
| Skills filter uses real DB data | Sourced from `skills_catalog` + per-member `profiles.skills` |
| Cross-Wasal data not exposed | `listApprovedMembers` is always called with the active Wasal id from `useActiveWasal` |

## Assumptions
- The product wanted "approximate" location, so coordinates are rounded to ~110 m client-side rather than introducing PostGIS.
- Skills are stored as a `text[]` on `profiles.skills` (existing column). The `skills_catalog` is a curated picker source rather than a normalized join table — this matches Phase-1 simplicity and the existing array column without a data migration.
- Multi-select skill filter uses AND (member must match all selected skills).
- "What I Can Offer" maps to the new `bio` field; capped at 280 chars to keep cards compact.
- Avatar upload UI was not implemented (still avatar-by-initials) — the `avatar_url` column already exists and can be wired later.

## Remaining placeholders / follow-ups
- **Avatar upload** — `avatar_url` column exists on `profiles`; needs a Supabase Storage bucket + upload UI in `ProfilePage`.
- **Map pin in editor** — currently a "Use current location" button. A map-based picker (similar to `CreateWasal`) could be added later.
- **Filter UX on long skill lists** — current chip row is fine for ~20 skills; switch to a popover with search if the catalog grows.
- **Per-skill descriptions / "custom labels"** — the original spec mentioned a `profile_skills` join table with `description` and `is_public` per skill. We deferred this to keep the MVP aligned with the existing `skills text[]` column. When/if richer per-skill data is needed, add `profile_skills` and treat `profiles.skills` as a denormalized cache.
- **Realtime updates to the directory** — currently a one-shot fetch on mount; can subscribe to `wasal_memberships` changes if needed.
