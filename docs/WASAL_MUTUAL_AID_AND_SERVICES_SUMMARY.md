# Wasal — Neighborhood Services & Mutual Aid Summary

A privacy-respecting, **single-Wasal-scoped** module that lets approved
members ask for help, give things away, and lend or borrow items. All
responses happen via the **existing 1:1 DM stack** — no public comment
threads were introduced.

## What was reused (no rebuilds)

| Reused asset | Used for |
|---|---|
| `useActiveWasal()` hook | Scoping every read/write to the current Wasal |
| `useAuth()` / `AuthProvider` | Identifying the poster + responder |
| `is_wasal_member()` SQL helper | Gating SELECT/INSERT in RLS |
| `is_wasal_admin()` SQL helper | Allowing moderation (delete/update of any post) |
| `messagesService.openConversation()` (`get_or_create_dm` RPC) | "Respond" button → 1:1 DM |
| `messagesService.send()` | Pre-filling the first message with `Re: <post title>` |
| `profilesService.listByIds()` | Stitching authors onto post rows (same pattern as feed/memberships) |
| `AppHeader`, `BottomNav`, `Button`, `Input`, `Textarea` | UI — no new primitives |
| `ROUTES.services`, `ROUTES.createService`, `toChatThread()` | Navigation, no new routes |

## Schema (migration `db/0016_mutual_aid_services.sql`)

A single flexible table per the brief — splitting prematurely was avoided.

```sql
service_post_type    enum  ('help_request' | 'giveaway' | 'lend' | 'borrow')
service_post_status  enum  ('open' | 'fulfilled' | 'closed')

service_posts (
  id uuid pk,
  wasal_id uuid → wasals(id) on delete cascade,
  created_by uuid → profiles(id) on delete cascade,
  type service_post_type not null,
  category text,                    -- 'ride','tool','furniture',...
  title text not null,
  description text,
  urgency text,                     -- 'low'|'normal'|'urgent' (help only)
  location_note text,
  status service_post_status default 'open',
  fulfilled_by_user_id uuid,
  created_at, updated_at
)
```

Indexes: `(wasal_id, status, created_at desc)`, `(wasal_id, type, created_at desc)`, `(created_by, created_at desc)`.

### RLS contract

| Op | Who |
|---|---|
| `SELECT` | approved members of `wasal_id` (`is_wasal_member`) |
| `INSERT` | approved member, `created_by = auth.uid()` |
| `UPDATE` | post owner **OR** wasal admin |
| `DELETE` | post owner **OR** wasal admin |

Cross-wasal isolation is enforced **at the database**, not in client filters.

## How the four post types are handled

One table, one create flow, one feed — differentiated by `type`:

| Type | Label | Extra surfaced fields | Status flow |
|---|---|---|---|
| `help_request` | "Help Request" | category, **urgency** | open → fulfilled / closed |
| `giveaway`     | "Giveaway"     | category               | open → fulfilled (claimed) |
| `lend`         | "Available to Lend" | category          | open → fulfilled (borrowed) |
| `borrow`       | "Looking to Borrow" | category          | open → fulfilled |

The Services page exposes filter chips: **All / Help / Giveaways / Lend / Borrow**.

## How "Respond" works (DM, not comments)

1. Member taps **Respond** on a post they didn't author.
2. Frontend calls `messagesService.openConversation(wasalId, post.author.id)`,
   which delegates to the existing `get_or_create_dm` RPC.
3. A best-effort first message is sent: `Re: <post title>\n\nHi! I'm reaching out about your post.`
4. The user is navigated to `/chat/:id` — the existing chat thread screen.

Posts are **never** rendered with a public comment list. The DM transport
provides the response trail.

## Service layer

`src/services/servicePosts.ts` — `list`, `getById`, `create`, `setStatus`, `remove`.
All scoped by `wasal_id` and gated by RLS.

## Frontend changes

- **`ServicesPage.tsx`** — replaced mock-backed list with real data: type filters, loading / empty / error states, **Respond** (non-owners), **Mark fulfilled** + **Delete** (owners), urgency + status badges, friendly relative dates.
- **`CreateService.tsx`** — type selector covering all four post types, conditional urgency selector for help requests, optional category & location note, real Supabase insert with toast feedback.
- **No new routes**. Reuses `/services` and `/services/create`.

## What is fully working end-to-end

- ✅ Approved members create help / giveaway / lend / borrow posts
- ✅ Posts list filtered by type, scoped to the active Wasal
- ✅ Post owner can mark as fulfilled or delete
- ✅ Wasal admin can delete any post (moderation, RLS-enforced)
- ✅ "Respond" opens an existing or new 1:1 DM with pre-filled context
- ✅ Loading / empty / error states handled
- ✅ Cross-Wasal isolation enforced at the database
- ✅ Reused member directory (`MembersPage`) already filters by skill/specialty (no change needed in this step)

## What remains future work

- Image attachments on posts (needs storage bucket + uploader)
- Linking a DM back to its source post (`direct_conversations.service_post_id`)
- "X people responded" badge / response analytics
- Saved / bookmarked posts
- Auto-close stale posts after N days
- Push notifications for nearby help requests (no notification transport in app yet)

## Deliberate non-goals

- ❌ Public comment threads (DMs only — keeps responses private)
- ❌ Inventory / lifecycle tracking on borrow-lend (over-engineering for MVP)
- ❌ Marketplace features (paid listings, ratings)
- ❌ Cross-Wasal visibility
