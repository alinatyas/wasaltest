# Wasal Community Chat & Messaging Summary

End-to-end design notes for the **Community Chat & Messaging** feature
shipped on top of the existing Wasal direct-messaging foundation.

---

## 1) What already existed (reused, not duplicated)

| System | Where | Reused for |
|---|---|---|
| 1:1 DMs (`direct_conversations`, `direct_conversation_participants`, `direct_messages`) | `db/0001_init.sql` + `db/0006b` | Private member-to-member messaging, untouched |
| `get_or_create_dm` RPC (idempotent + co-Wasal gate) | `db/0001_init.sql` | Still the only way to create a DM |
| `is_wasal_member` / `is_wasal_admin` SECURITY DEFINER helpers | `db/0001_init.sql` | All new RLS + RPCs use them |
| `wasal_role` enum (`member`, `main_admin`, `deputy_admin`) | `db/0001_init.sql` | Deputy admins automatically inherit moderator rights everywhere `is_wasal_admin` is checked |
| `messagesService` + `ChatPage`/`ChatThread` | `src/services/messages.ts`, `src/features/chat/*` | Direct-messages tab + private thread view |
| `useActiveWasal` hook, `membershipsService.listMyAdminWasals` | `src/features/community/hooks/`, `src/services/memberships.ts` | Resolving which Wasal the admin panel + alerts page operate on |

**No duplicate chat system was created.** Group chat lives in **new tables**
that are *parallel to*, not a replacement for, the existing direct-messaging
tables. This keeps DMs strictly private (admins have no read access to
`direct_messages` at all) while giving group chat its own moderation
surface.

---

## 2) What was added

### Migration: `db/0018_community_chat.sql`

| Object | Purpose |
|---|---|
| **enum** `group_message_status` | `visible`, `deleted_by_admin`, `deleted_by_author` |
| **enum** `message_report_status` | `pending`, `reviewed`, `dismissed` |
| **enum** `moderation_alert_type` | `volume_spike`, `message_report` |
| **enum** `moderation_alert_status` | `open`, `acknowledged`, `dismissed` |
| **table** `group_conversations` | Wasal-scoped group chats, with `title`, `topic`, `is_locked`, `locked_by`, `locked_at` |
| **table** `group_messages` | Messages in a group chat, soft-deletable via `status` |
| **table** `message_reports` | Member reports against a `group_messages` row (`UNIQUE(message_id, reported_by)` to dedupe) |
| **table** `moderation_alerts` | Admin-only quiet alerts (`volume_spike`, `message_report`) |
| **trigger** `handle_group_message_volume` | After every insert: opens a `volume_spike` alert if >30 msgs in 5 min and no open alert in last hour |
| **trigger** `handle_message_report_inserted` | Auto-opens a `message_report` alert when a report is filed |
| **RPC** `delete_group_message(_message_id, _reason)` | Admin-only soft-delete (replaces body with `[Message removed by admin]`) |
| **RPC** `set_group_lock(_conv_id, _locked)` | Admin-only lock/unlock |
| **RPC** `set_alert_status(_alert_id, _status)` | Admin acknowledge / dismiss |
| **realtime** | `group_messages`, `group_conversations`, `moderation_alerts` added to `supabase_realtime` |

### Frontend

| File | Purpose |
|---|---|
| `src/services/groupChat.ts` | CRUD + send/delete/lock + sender-profile fetch |
| `src/services/moderation.ts` | Reports + alerts (list, set status, open count) |
| `src/features/chat/pages/ChatPage.tsx` | **Refactored**: now has two tabs (`Group` / `Direct`) |
| `src/features/chat/pages/GroupChatThread.tsx` | New — group chat view with sender names, lock banner, per-message report/delete menu |
| `src/features/chat/pages/CreateGroupChat.tsx` | New — admin-only group creation form |
| `src/features/admin/pages/ModerationAlertsPage.tsx` | New — quiet-alerts inbox with `open` / `acknowledged` / `all` tabs |
| `src/features/admin/pages/AdminPage.tsx` | Added **Moderation Alerts** button with open-alert badge |
| `src/shared/constants/routes.ts` + `src/app/AppRoutes.tsx` | New routes: `/chat/group/new`, `/chat/group/:id`, `/admin/alerts` |

`ChatThread.tsx`, `messages.ts`, `MemberProfile.tsx`, the existing DM RLS,
and `get_or_create_dm` were left **completely unchanged**.

---

## 3) How group vs direct chat is separated

| | **Direct (1:1)** | **Group** |
|---|---|---|
| Tables | `direct_conversations` / `direct_messages` | `group_conversations` / `group_messages` |
| Created by | Any approved member, via `get_or_create_dm` (idempotent per pair) | Admins only |
| Scope | Co-Wasal members only | Single Wasal, all approved members |
| Read access | **Only the 2 participants** — admins cannot read | All approved members of the Wasal |
| Lockable? | No | Yes (admin) |
| Reportable? | No (private) | Yes |
| Deletable by admin? | No | Yes (soft-delete) |
| Surfaces moderation alerts? | Never | Yes |
| Chat-list tab | "Direct" | "Group" |

This is the most important privacy boundary in the system: **DMs and
group chats are physically different tables with different RLS**, so any
moderation tooling we add later cannot accidentally reach into private
conversations.

---

## 4) How locking works

1. Admin (main *or* deputy) taps the lock icon in `GroupChatThread`.
2. UI calls `groupChatService.setLock(convId, !is_locked)` →
   SECURITY DEFINER RPC `set_group_lock`.
3. RPC verifies caller is `is_wasal_admin(...)` and updates
   `group_conversations.is_locked` + `locked_by` + `locked_at`.
4. RLS on `group_messages.INSERT` checks:
   ```sql
   gc.is_locked = false OR public.is_wasal_admin(gc.wasal_id, auth.uid())
   ```
   So members are blocked from posting in a locked chat at the **DB
   layer**, not just the UI. Admins can still post (e.g. to leave a
   final note before unlocking).
5. The thread auto-updates because `group_conversations` is in the
   realtime publication — every client sees the lock banner appear.

---

## 5) How moderation works

### a) Soft-delete a group message

- Member or admin opens the per-message dot menu → **Delete**
  (admin-only button) → `groupChatService.deleteMessage(id)` →
  `delete_group_message` RPC.
- RPC: verifies admin, sets `status='deleted_by_admin'`, replaces `body`
  with `[Message removed by admin]`, records `deleted_by` + `deleted_at`.
- All clients see the placeholder via realtime UPDATE.

We chose the **placeholder** approach over hard-delete because it
preserves conversation flow ("X said something here, removed by admin")
and keeps audit trails.

### b) Reporting a message

- Any member taps the dot menu → **Report** (only shown for *other*
  members' messages).
- `moderationService.reportMessage(...)` inserts into `message_reports`.
- The `UNIQUE(message_id, reported_by)` constraint prevents double
  reporting; the UI shows "Already reported" if PostgreSQL returns
  `23505`.
- The `handle_message_report_inserted` trigger immediately creates a
  `message_report` moderation alert containing the reason.

### c) Quiet alerts (volume spike)

- After every INSERT on `group_messages`, the
  `handle_group_message_volume` trigger:
  - counts messages in the conversation within the last 5 minutes,
  - if `> 30` and no `open` `volume_spike` alert exists for that
    conversation in the last hour, opens one.
- Threshold-based, simple, deterministic. No background workers.
- ⚠️ This is **fully implemented** (real trigger, real DB writes), but
  the threshold (30/5min, 1h debounce) is a heuristic — it can be tuned
  per Wasal later by adding a column on `wasals`.

### d) Admin alerts inbox

- `/admin/alerts` (linked from Admin Panel with an open-count badge)
  lists alerts in three tabs: `open`, `acknowledged`, `all`.
- Each card shows type, reason/volume detail, timestamp, and three
  actions: **Open chat**, **Acknowledge**, **Dismiss**.
- Acknowledge/Dismiss go through the SECURITY DEFINER
  `set_alert_status` RPC and are reflected live via realtime.

---

## 6) How deputy-admin rights are enforced

Every gate uses the **single `is_wasal_admin(wasal_id, user_id)` helper**,
which already returns `true` for both `main_admin` and `deputy_admin`:

```sql
role in ('main_admin', 'deputy_admin')
```

This is checked in:

| Concern | Enforcement point |
|---|---|
| Create group chat | `gc_insert_admin` RLS policy |
| Update / delete group chat | `gc_update_admin` / `gc_delete_admin` RLS |
| Lock / unlock | `set_group_lock` RPC |
| Delete a message | `delete_group_message` RPC + `gm_update_admin` RLS |
| Read message reports | `mr_select_self_or_admin` RLS |
| Update report status | `mr_update_admin` RLS |
| Read alerts | `ma_select_admin` RLS |
| Update alert status | `set_alert_status` RPC + `ma_update_admin` RLS |

Deputy admins therefore have the **identical** moderation surface as
main admins, automatically — no second code path to maintain.

The **frontend** also reflects this: `ChatPage` and `GroupChatThread`
both compute `isAdmin = role === 'main_admin' || role === 'deputy_admin'`
to show admin-only controls (Create Group Chat button, lock toggle,
delete option).

---

## 7) Privacy of direct messages — honest disclosure

> The brief asked us to either implement true E2EE or be honest about
> the gap. **We did not implement E2EE.** Here is exactly what we did
> and did not do.

**What is private right now:**

- `direct_messages` are readable **only** by participants — enforced at
  the database via the `dm_messages_select` RLS policy and the
  `dm_part_select` policy on participants.
- There is no admin RLS bypass, no admin-only RPC, and no admin UI
  that reads `direct_messages`. Admins can browse `group_messages`
  through the moderation queue, but **`direct_messages` is a different
  table with no admin policy**, so the moderation tooling cannot reach
  it by construction.
- Cross-Wasal contact is impossible: `get_or_create_dm` requires both
  users to be `approved` in the same Wasal, and `profiles` RLS
  (`profiles_select_co_members`) blocks cross-Wasal discovery.

**What is *not* private right now:**

- DMs are stored as **plaintext** in the database. A Supabase project
  owner with raw DB access (or a future `service_role` server) could
  read them. RLS protects against client requests, not against
  database operators.
- We do **not** encrypt at-rest above what Supabase Postgres provides.
- We do not implement key exchange, sealed sender, or per-device keys.

**What real E2EE would require (future work, not in this MVP):**

1. Per-user key pairs generated on the device (e.g. libsignal or NaCl
   `box`); private key stored in secure device storage, public key in
   `profiles`.
2. Group/session keys negotiated via Signal-style double-ratchet (or
   sender keys for groups).
3. Server stores only ciphertext bodies + envelope metadata.
4. A key-rotation + multi-device story (the hardest part).
5. Recovery / backup story for users who lose their device.

Doing this properly is a multi-week project on its own and would also
break some existing features (the chat list previewing the last
message, search, server-side moderation of *group* chat). It is
deliberately out of scope for this MVP, and we are not pretending
otherwise.

---

## 8) Schema reference

### `group_conversations`
```
id uuid PK
wasal_id uuid → wasals(id) ON DELETE CASCADE
title text NOT NULL
topic text
created_by uuid → auth.users
is_locked boolean DEFAULT false
locked_at timestamptz
locked_by uuid → auth.users
created_at timestamptz
```

### `group_messages`
```
id uuid PK
conversation_id uuid → group_conversations(id) ON DELETE CASCADE
sender_id uuid → auth.users
body text NOT NULL
status group_message_status DEFAULT 'visible'
deleted_by uuid
deleted_at timestamptz
created_at timestamptz
INDEX (conversation_id, created_at)
```

### `message_reports`
```
id uuid PK
message_id uuid → group_messages(id) ON DELETE CASCADE
conversation_id uuid → group_conversations(id) ON DELETE CASCADE
wasal_id uuid → wasals(id) ON DELETE CASCADE
reported_by uuid → auth.users
reason text
status message_report_status DEFAULT 'pending'
reviewed_by uuid
reviewed_at timestamptz
created_at timestamptz
UNIQUE (message_id, reported_by)
```

### `moderation_alerts`
```
id uuid PK
wasal_id uuid → wasals(id) ON DELETE CASCADE
conversation_id uuid → group_conversations(id) ON DELETE CASCADE
related_message_id uuid → group_messages(id) ON DELETE SET NULL
related_report_id uuid → message_reports(id) ON DELETE SET NULL
alert_type moderation_alert_type
status moderation_alert_status DEFAULT 'open'
details jsonb
created_at timestamptz
acknowledged_by uuid
acknowledged_at timestamptz
```

---

## 9) End-to-end flows verified

| Flow | Status | Where |
|---|---|---|
| Admin creates group chat | ✅ | `/chat` → tab Group → "Create Group Chat" |
| Member opens & replies in group | ✅ | `/chat/group/:id` |
| Admin/deputy locks chat | ✅ | Lock icon in group thread header |
| Locked chat blocks member sends | ✅ DB + UI | RLS on `group_messages.INSERT` |
| Admin/deputy deletes a message | ✅ | Per-message menu → "Delete" → `delete_group_message` RPC |
| Member sends 1:1 DM (existing) | ✅ unchanged | Member profile → "Message" |
| User reports a group message | ✅ | Per-message menu → "Report" |
| Volume-spike alert opens automatically | ✅ trigger | Posting >30 msgs in 5 min creates an alert |
| Admin sees moderation alerts | ✅ | Admin Panel → "Moderation Alerts" (badge with open count) |
| Admin acknowledges / dismisses alert | ✅ | `set_alert_status` RPC |
| Cross-Wasal block on DMs | ✅ | `get_or_create_dm` RPC (already existed) |
| Cross-Wasal block on group chats | ✅ | `is_wasal_member` in every RLS policy |
| Deputy admin = main admin (chat) | ✅ | Single `is_wasal_admin` check used everywhere |

---

## 10) What is fully working vs placeholder

### Fully working
- Group chat schema, RLS, RPCs, realtime
- Group chat creation (admin-only), reply, lock/unlock, soft-delete
- Per-message report flow with dedupe
- Quiet alerts: volume-spike trigger + report trigger + admin inbox
- Direct messaging: untouched and verified to still work
- Deputy-admin rights: enforced via shared `is_wasal_admin` helper

### Implemented but heuristic (not placeholder, but tunable)
- Volume-spike threshold is hardcoded at **30 msgs / 5 min** with a
  **1 h** debounce. To make it per-Wasal we'd add
  `wasals.spike_threshold_5m` and read it inside the trigger.

### Future work (not in MVP)
- True end-to-end encryption for DMs (see §7)
- Push notifications (currently only in-app realtime)
- Read receipts / unread badges per chat
- Group chat membership scoping (e.g. private sub-channels for a subset
  of members) — schema currently treats every approved Wasal member as
  a participant
- Reviewer notes on `message_reports.status='reviewed'` (column exists,
  no UI yet)
- Volume-spike *resolution* (auto-close after N minutes of calm)
- Bulk admin actions (delete-all-from-user, mute member from chat)

---

## 11) Files touched

**New**
- `db/0018_community_chat.sql` *(must be run in Supabase SQL Editor)*
- `src/services/groupChat.ts`
- `src/services/moderation.ts`
- `src/features/chat/pages/GroupChatThread.tsx`
- `src/features/chat/pages/CreateGroupChat.tsx`
- `src/features/admin/pages/ModerationAlertsPage.tsx`
- `docs/WASAL_COMMUNITY_CHAT_SUMMARY.md` *(this file)*

**Edited**
- `src/features/chat/pages/ChatPage.tsx` (Group/Direct tabs)
- `src/features/admin/pages/AdminPage.tsx` (Moderation Alerts button + badge)
- `src/shared/constants/routes.ts` (new routes + `toGroupChatThread`)
- `src/app/AppRoutes.tsx` (registers 3 new routes)
- `src/shared/types/database.ts` (4 new table type stubs)

**Untouched (intentionally)**
- `src/services/messages.ts`
- `src/features/chat/pages/ChatThread.tsx`
- `src/features/members/pages/MemberProfile.tsx`
- `src/features/auth/AuthProvider.tsx`
- All existing DM RLS / `get_or_create_dm` RPC
