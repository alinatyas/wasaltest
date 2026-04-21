# Wasal Media System Summary

Wasal-scoped, moderated photo & video album. Replaces the prior mock
gallery (`src/data/mock/media.ts`) with a real Supabase Storage + DB
implementation. UI grid was preserved; only data + flows changed.

## Reused systems

- **Wasal membership helpers** — `is_wasal_member`, `is_wasal_admin`
  (already used by feed, services, welfare). All RLS reuses these.
- **Active wasal hook** — `useActiveWasal()` provides the scope.
- **Auth** — `useAuth()` for the current user id.
- **Admin panel** — pre-approval toggle and "Moderate Media" link added
  inline; no new admin shell.
- **Profiles service** — `profilesService.listByIds` hydrates uploader
  display names (same pattern as `feed`, `servicePosts`).

## Schema (migration `db/0017_media_album.sql`)

```
wasals
  + media_preapproval_enabled  boolean not null default false

enum media_kind   = ('image','video')
enum media_status = ('pending','approved','rejected')

media_items
  id              uuid pk
  wasal_id        uuid → wasals(id)         on delete cascade
  uploaded_by     uuid → profiles(id)       on delete cascade
  storage_path    text                       -- key in `wasal-media` bucket
  file_type       media_kind
  mime_type       text
  size_bytes      bigint
  caption         text
  status          media_status default 'approved'
  reviewed_by     uuid → profiles(id)
  reviewed_at     timestamptz
  created_at      timestamptz default now()
  updated_at      timestamptz default now()

indexes
  (wasal_id, status, created_at desc)
  (uploaded_by, created_at desc)
  (wasal_id, uploaded_by, created_at desc)   -- quota lookups
```

## Storage

- Private bucket: **`wasal-media`**.
- Path layout: **`{wasal_id}/{user_id}/{uuid}.{ext}`**.
- Storage RLS reuses `is_wasal_member` / `is_wasal_admin` against the
  first path segment, and pins the second segment to `auth.uid()` for
  uploads.
- Reads use **time-limited signed URLs** (1h TTL) — files are never public.

## Pre-approval flow

- Per-wasal switch lives on `wasals.media_preapproval_enabled`.
- Toggled by admins from the Admin Panel ("Media moderation" section).
- Enforced server-side by the `media_items_before_insert` trigger:
  - `enabled = true`  → new row forced to `status = 'pending'`
  - `enabled = false` → new row forced to `status = 'approved'`
- Clients cannot bypass it: even if they POST `status='approved'` it is
  overwritten by the trigger.

## Moderation logic

- The `media_items_before_update` trigger:
  - Stamps `updated_at` on every update.
  - On any `status` change, checks `is_wasal_admin(...)`. Non-admin
    status changes are silently reverted (status stays as it was).
  - Admin status changes set `reviewed_by = auth.uid()` and
    `reviewed_at = now()`.
- Owners can still edit their caption (status remains untouched).
- Owners and admins can delete; storage object removal is best-effort
  before the row delete.

## Visibility rules

| Viewer                         | Approved | Pending (own) | Pending (others) | Rejected |
| ------------------------------ | -------- | ------------- | ---------------- | -------- |
| Approved member                | ✅       | ✅            | ❌               | ❌       |
| Owner (any role)               | ✅       | ✅            | n/a              | ✅       |
| Wasal admin                    | ✅       | ✅            | ✅               | ✅       |
| Non-member                     | ❌       | ❌            | ❌               | ❌       |

Enforced by the single `media_items_select` policy on `media_items` plus
storage policies on `wasal-media`.

## Quota

- **10 uploads per (wasal, user) per rolling 24h.**
- Enforced by `media_items_before_insert` (raises with hint
  `media_quota_exceeded`).
- Service layer translates the error into a friendly toast:
  *"Upload limit reached: max 10 uploads per 24h."*
- Client-side validation also blocks unsupported types and oversize
  files (10 MB images / 50 MB videos).

## Files

| File                                                | Purpose                                     |
| --------------------------------------------------- | ------------------------------------------- |
| `db/0017_media_album.sql`                           | Schema, RLS, triggers, storage bucket.       |
| `src/services/media.ts`                             | Upload, list, moderate, signed URLs, quota. |
| `src/features/media/pages/MediaPage.tsx`            | Album grid with real data + upload.         |
| `src/features/media/pages/MediaModeration.tsx`      | Admin approve/reject queue.                 |
| `src/features/admin/pages/AdminPage.tsx`            | Adds "Media moderation" + pre-approval toggle. |
| `src/shared/types/database.ts`                      | Added `MediaItem`, `MediaKind`, `MediaStatus`, `media_preapproval_enabled`. |
| `src/shared/constants/routes.ts`                    | New `mediaModerate` route.                  |

## Status

**Complete**

- Real upload to private Supabase Storage with path-scoped RLS.
- Approved-only album with signed URLs.
- Pre-approval per Wasal (DB-enforced).
- Admin approve / reject / delete queue.
- Per-user 24h upload quota (DB-enforced).
- Owner-only visibility into their own pending uploads.

**Future work (intentionally out of scope for MVP)**

- Likes / comments on media (constraint asks us not to build).
- Server-side image transcoding / thumbnails (currently the original
  asset is served via signed URL; thumbnails could land in a `thumbs/`
  prefix later).
- Video previews / posters before upload.
- Bulk moderation actions.
- Per-user *total* storage quota (currently only daily count is
  enforced).
- Notifications when an upload is approved/rejected (the existing
  notifications stack can plug in here later).
