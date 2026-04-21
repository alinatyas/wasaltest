# Wasal Marketplace System Summary

Phase: Neighborhood Marketplace ("Yard Sale")
Migration: `db/0021_marketplace.sql`

## Scope & guarantees

- **Wasal-scoped**: every listing belongs to exactly one Wasal. There is no global feed and no cross-Wasal browse.
- **Members only**: only approved members of a Wasal can browse or create listings in that Wasal (enforced by RLS via `is_wasal_member`).
- **Trust-based, no commerce**: no payments, no escrow, no checkout, no shipping logic. Negotiation happens 1:1 in the existing private DM.
- **No public comments** on listings — all conversation is private DM, isolated from admin moderation tooling (same isolation as the privacy work in 0020).

## Reused systems (no duplication)

| Capability | Source | How marketplace uses it |
|---|---|---|
| "Approved member of Wasal X" check | `is_wasal_member()` (0001) | Single predicate in every listings/images/storage RLS policy. |
| Verified-neighbor identity + privacy | `profiles` + `resolveVisibleIdentity()` (0020) | Seller card and listing card respect name/avatar visibility flags. |
| 1:1 private DM | `messagesService.openConversation` → `get_or_create_dm` RPC | "Message seller" button = open/create conversation, navigate to existing chat thread. |
| Private storage bucket pattern | `wasal-media` bucket (0017) | Mirrored as `marketplace-media`: same path-segment-based RLS, same signed-URL flow. |
| Active wasal context | `useActiveWasal()` | Scopes browse + gates create. |
| Feed cross-post (optional) | `feed_posts` table + `feedService.createAnnouncement` | Opt-in checkbox creates an announcement pointer. Listing logic stays in marketplace tables. |

## Schema (migration 0021)

```sql
type marketplace_category = enum
  ('vehicles', 'real_estate', 'land', 'furniture', 'electronics', 'other');
type marketplace_status   = enum ('active', 'sold', 'deleted');

table marketplace_listings (
  id uuid pk,
  wasal_id uuid → wasals(id),
  seller_id uuid → profiles(id),
  title text (2..120),
  category marketplace_category,
  price_cents bigint (>= 0),       -- integer cents to avoid float drift
  currency text default 'AED'      -- 'AED' | 'USD' | 'EUR' | 'SAR'
                  check in (...),
  negotiable boolean default false,
  description text,
  location_text text,
  status marketplace_status default 'active',
  created_at, updated_at timestamptz
)

table marketplace_images (
  id uuid pk,
  listing_id uuid → marketplace_listings(id) on delete cascade,
  storage_path text,                -- key inside marketplace-media bucket
  ord int default 0                 -- display order (0 = cover)
)
-- Trigger marketplace_images_cap enforces max 5 images per listing.
```

Indexes:
- `(wasal_id, status, created_at desc)` — primary browse query.
- `(wasal_id, category, status, created_at desc)` — category filter.
- `(seller_id, created_at desc)` — "my listings".
- `(listing_id, ord)` — image lookup.

## Storage layout

Bucket: **`marketplace-media`** (private)
Path: **`{wasal_id}/{seller_id}/{listing_id}/{uuid}.{ext}`**

Storage RLS (mirrors `wasal-media`):
- `SELECT`: file owner OR approved member/admin of the wasal in segment 1.
- `INSERT`: must be the user in segment 2 AND a member of the wasal in segment 1.
- `DELETE` / `UPDATE`: owner OR wasal admin.

Listing pages render images via short-lived (1h) signed URLs.

## Access control matrix

| Action | Who can do it | Mechanism |
|---|---|---|
| Browse active listings in a Wasal | Approved members of that Wasal | `marketplace_listings_select` RLS |
| See own deleted/sold listings | The seller | `seller_id = auth.uid()` branch of SELECT |
| See all listings (any status) | Wasal admins | `is_wasal_admin` branch of SELECT |
| Create listing | Member of the Wasal, as themselves | `marketplace_listings_insert` (`seller_id = auth.uid() AND is_wasal_member(...)`) |
| Edit / mark sold / delete | Seller OR wasal admin | UPDATE/DELETE policies |
| Upload image | Seller of the parent listing | `marketplace_images_insert` (subquery on parent) + storage policy |
| View image | Anyone who can SELECT the parent listing | `marketplace_images_select` (subquery on parent) |
| Message seller | Any member of the Wasal | Reuses `get_or_create_dm` RPC |
| Cross-Wasal access | **Nobody** | All policies route through `wasal_id` of the listing |

## Frontend surfaces

| Route | Component | Purpose |
|---|---|---|
| `/marketplace` | `MarketplacePage` | Grid browse with category filter chips. |
| `/marketplace/new` | `ListingForm` (create mode) | Multi-image picker, form, opt-in feed cross-post. |
| `/marketplace/:id` | `ListingDetailPage` | Gallery, seller card (privacy-aware), Message Seller / owner actions. |
| `/marketplace/:id/edit` | `ListingForm` (edit mode) | Same form, prefilled, lets seller add/remove photos. |

Discovery: a Marketplace banner sits on `HomePage` between the mosque row (if applicable) and the "Ask a question" prompt.

## How DM integration works

`ListingDetailPage` → "Message seller" → `messagesService.openConversation(wasal_id, seller_id)` → existing `get_or_create_dm` RPC returns a conversation id → navigate to `toChatThread(id)`.

Important properties (inherited from migration 0001/0020 work):
- The DM lives in `direct_messages`, scoped to the two participants by `is_dm_participant()`.
- Wasal admins **cannot** read it. No moderation table joins to `direct_messages`.
- The conversation is reusable for future negotiations between the same pair within the same Wasal (the RPC dedupes per pair per Wasal).

## Status lifecycle

```
            create
              │
              ▼
        ┌─ active ─┐
mark    │          │  mark
sold    ▼          ▼  available
      sold      (no-op)
        │
        │  delete (seller or admin)
        ▼
     deleted   ← hidden from members; still visible to seller in their list
```

`status = 'deleted'` is a **soft-delete**. We keep the row so admin/audit queries stay valid; RLS hides it from non-owners.

## Validation

Client + server both enforce:
- Title 2..120 chars (DB check).
- Price ≥ 0 (DB check); stored as integer cents.
- Currency in `('AED','USD','EUR','SAR')` (DB check).
- Image type `image/jpeg|png|webp`, ≤ 10 MB each (client validation).
- Max 5 images per listing (BEFORE INSERT trigger raises `marketplace_image_cap_exceeded`).
- Membership and ownership invariants: enforced exclusively by RLS — services do not "trust" client input.

## What is complete vs future work

**Complete and wired to live data:**
- Schema, indexes, triggers, RLS, private storage bucket + storage policies (migration 0021).
- `marketplaceService` with list / getById / listMine / create / update / setStatus / softDelete / uploadImage / removeImage + signed-URL hydration.
- Browse with category filter + empty/loading states.
- Listing detail with gallery, sold overlay, privacy-aware seller card, Message Seller (reuses existing DM), owner actions (Edit, Mark sold/available, Delete).
- Create + Edit form: multi-image upload (max 5), price + currency, negotiable toggle, optional feed cross-post checkbox.
- Home tile entry point.
- TypeScript clean (`tsc --noEmit` passes).

**Intentional non-goals (per spec):**
- No payments / escrow / checkout / shipping.
- No public comments on listings.
- No cross-Wasal browse or "global marketplace" surface.
- No third-party ad slots — the codebase has no ad/tracking SDKs (audited in 0020 phase).

**Possible future work:**
- "My listings" tab inside the Marketplace screen (data layer ready via `listMine`).
- Search by title within a Wasal (would add a `pg_trgm` index on `title`).
- Realtime updates on the browse grid (subscribe to `marketplace_listings` changes per Wasal — same pattern HomePage uses for the feed).
- Pre-filled DM body referencing the listing title (small ergonomic win).
- Admin moderation queue for reported listings (would extend the existing `message_reports`/`moderation_alerts` pattern to listings).
- Cover-image picker (currently `ord=0` is the cover; UI to reorder is not yet exposed).

## Migration to run

`db/0021_marketplace.sql` — creates enums, both tables, RLS policies, the image-cap trigger, the `marketplace-media` bucket, and the storage RLS policies. Idempotent.
