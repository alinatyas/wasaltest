# Wasal Announcements & Feed Summary

End-to-end overview of the Announcements & Feed Activity feature for the Wasal app.

---

## 1. Schema

### `feed_post_type` enum
```
'announcement' | 'welcome' | 'system' | 'question' | 'update'
```
- `announcement` — admin-only, official notices
- `welcome` — system-generated when a join request is approved
- `question` — public community questions (any approved member)
- `update` — admin gathering-point / scheduling updates
- `system` — reserved for future automated posts

### `feed_posts` (existed since `0001_init.sql`, extended in `0008b`)
| column | type | notes |
|---|---|---|
| `id` | uuid PK |  |
| `wasal_id` | uuid FK → `wasals.id` | scoping key |
| `author_id` | uuid FK → `auth.users.id` (and `profiles.id`) | post author; for system posts this is the reviewer or, as a fallback, the new member |
| `type` | `feed_post_type` |  |
| `title` | text nullable |  |
| `body` | text not null |  |
| `pinned` | boolean default `false` |  |
| `pinned_until` | timestamptz nullable | optional auto-expiry (added 0008b; not yet enforced — read by the UI but the cleanup job is future work) |
| `created_at` | timestamptz |  |

Indexes: `(wasal_id, created_at desc)`, `(wasal_id, pinned desc, created_at desc)` for the feed sort.

### `feed_comments` (NEW — `0008b`)
| column | type | notes |
|---|---|---|
| `id` | uuid PK |  |
| `post_id` | uuid FK → `feed_posts.id` ON DELETE CASCADE |  |
| `author_id` | uuid FK → `auth.users.id` (and `profiles.id`) |  |
| `body` | text 1–2000 chars |  |
| `created_at` | timestamptz |  |

Index: `(post_id, created_at)`.

---

## 2. RLS / Wasal scoping

All policies funnel through two `SECURITY DEFINER` helpers from `0001_init.sql`:
- `is_wasal_member(wasal_id, user_id)` — approved member check
- `is_wasal_admin(wasal_id, user_id)` — main_admin or deputy_admin

### `feed_posts`
- **SELECT** — `is_wasal_member(wasal_id, auth.uid())`
  → users only see posts from Wasals they are an approved member of. No cross-Wasal visibility.
- **INSERT** (`feed_insert`, rewritten in `0008b`) —
  ```
  author_id = auth.uid()
  AND is_wasal_member(wasal_id, auth.uid())
  AND (
    is_wasal_admin(wasal_id, auth.uid())   -- admins: any type
    OR type = 'question'                    -- members: questions only
  )
  ```
  Welcome posts come in via a `SECURITY DEFINER` trigger and bypass this policy.
- **UPDATE / DELETE** — admin only (delete also allowed for the question's own author).

### `feed_comments`
- **SELECT** — exists a `feed_post` whose `wasal_id` the viewer is an approved member of.
- **INSERT** — same membership check + `author_id = auth.uid()`.
- **DELETE** — comment author OR Wasal admin.

Result: a member can only read/write feed content for the Wasal they belong to. Admins of Wasal A cannot moderate posts in Wasal B.

---

## 3. Pinned logic

- Admins toggle `pinned` on/off from the post detail screen (or set it at creation time on the announcement / update form).
- The feed query orders by `pinned DESC, created_at DESC`, so pinned posts always render at the top.
- `pinned_until` column exists for future expiry support but is not yet enforced (a daily job or a `pinned_until > now()` filter would complete it).
- No hard cap on pin count today; the spec mentions 1–3, which can be enforced later in `setPinned` by checking the current count.

---

## 4. Welcome posts

Generated automatically by the `handle_join_request_decision` trigger on
`wasal_join_requests` (defined in `0001_init.sql`, enriched in `0008b`).

Trigger flow:
1. A pending join request transitions to `status = 'approved'`.
2. The trigger upserts an approved row in `wasal_memberships`.
3. It composes a body like:
   `"Aisha Khan just joined the community 👋 · Family account · Al Noor District"`
   using `display_name`, `account_type`, and `zone_label` from `profiles`.
4. It inserts a `type = 'welcome'` row into `feed_posts` for that Wasal.

Because the trigger is `SECURITY DEFINER`, the insert bypasses `feed_insert` RLS — admins do not need to explicitly post welcomes.

---

## 5. Comments / replies (MVP)

Flat (non-threaded) comments. Any approved Wasal member can reply on any post in their Wasal — including welcomes (used as greetings), announcements, updates, and questions. Comment authors and Wasal admins can delete comments.

The post-detail page (`/feed/:id`) subscribes to `feed_comments` realtime so new replies appear instantly without reload.

---

## 6. Gathering-point updates

Reuses the same table with `type = 'update'`. Admin-only (enforced by the same `feed_insert` policy, since `update ≠ 'question'`). UI lives at `/admin/update` and entries on Home + Admin Panel.

---

## 7. Realtime

Tables in `supabase_realtime` publication:
- `feed_posts` — `0001_init.sql`
- `feed_comments` — `0008b`

The Home feed listens to `event: '*'` so pin/unpin/delete are reflected live. The post-detail page listens to `INSERT` and `DELETE` on `feed_comments`.

---

## 8. Frontend surfaces

| Path | File | Role |
|---|---|---|
| `/home` | `src/features/home/pages/HomePage.tsx` | Feed list, type-coloured cards, pinned + comment-count badges, admin shortcuts |
| `/feed/:id` | `src/features/home/pages/FeedPostDetail.tsx` | Post detail + comments composer + admin pin/delete |
| `/admin/announce` | `src/features/admin/pages/AdminAnnounce.tsx` | Create announcement |
| `/admin/update` | `src/features/admin/pages/AdminUpdate.tsx` | Create gathering-point update |
| `/ask` | `src/features/community/pages/AskQuestion.tsx` | Create public question (or DM an expert) |

All data flows through `src/services/feed.ts` (`feedService`).

Empty / loading / error states are handled in each page; no mock data remains in the feed path.

---

## 9. Working vs placeholder

**Working today**
- ✅ Admin-only announcements (RLS-enforced)
- ✅ Member questions in the feed
- ✅ Admin gathering-point updates
- ✅ Auto-generated welcome posts on join approval (with account type + zone)
- ✅ Pinning + unpinning, pinned-first sort
- ✅ Comments + realtime updates
- ✅ Wasal scoping at every read and write
- ✅ Loading / empty / error states
- ✅ Visual differentiation between announcement / update / welcome / question

**Placeholder / future work**
- ⏳ `pinned_until` is stored but not yet auto-expired (needs a cron / cleanup function)
- ⏳ Hard cap on number of pinned posts (currently soft — admins decide)
- ⏳ Likes / reactions (intentionally out of scope)
- ⏳ Threaded comment replies (flat is the MVP)
- ⏳ Notifications when someone replies (out of scope here)
- ⏳ Edit-post UI (delete works; edit is a future iteration)

---

## 10. Migrations to run (in order)

1. `db/0001_init.sql` … `db/0007_dedupe_dm_per_user_pair.sql` (existing)
2. **`db/0008a_add_update_enum.sql`** — adds `'update'` to `feed_post_type`. Must be committed before 0008b.
3. **`db/0008b_feed_comments_and_pinning.sql`** — `feed_comments`, `pinned_until`, richer welcome trigger, refreshed insert policy, realtime publication.
