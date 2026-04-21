# Wasal Messaging & Expert Contact Summary

This document describes the **Private Messaging, Expert Contact & Public Questions**
feature shipped on top of the Phase-1 Wasal schema.

---

## 1) Schema

All tables already existed in `db/0001_init.sql`. Migration
`db/0006_messaging_questions_experts.sql` adds the missing pieces.

### Direct messaging (already in 0001)

```
direct_conversations
  id            uuid PK
  wasal_id      uuid → wasals(id)         -- conversation is scoped to ONE Wasal
  created_at    timestamptz

direct_conversation_participants
  conversation_id uuid → direct_conversations(id)
  user_id         uuid → auth.users(id)
  PRIMARY KEY (conversation_id, user_id)  -- prevents duplicate participants

direct_messages
  id              uuid PK
  conversation_id uuid → direct_conversations(id)
  sender_id       uuid → auth.users(id)
  body            text
  created_at      timestamptz
```

Conversations are 1-to-1 (`get_or_create_dm` only ever inserts two participants).
Group chat is intentionally out of scope.

### New in migration 0006

- `feed_post_type` enum gains `'question'` value.
- `wasal_memberships.is_expert  boolean default false`
- `wasal_memberships.expert_title text`        e.g. "Imam", "Pediatrician", "Elder"
- Partial index `memberships_expert_idx` for fast expert lookups.
- `dm_messages_sender_idx`, `dm_conv_wasal_idx` for messaging hot paths.
- New SECURITY DEFINER RPC `list_wasal_experts(_wasal_id)`.

---

## 2) How conversations are structured

1. User taps **Message** on a member profile (`MemberProfile.tsx`) or on an
   expert in the Ask page.
2. Frontend calls `messagesService.openConversation(wasalId, otherUserId)`
   → invokes the SECURITY DEFINER RPC **`get_or_create_dm`**.
3. The RPC:
   - confirms `auth.uid()` is approved in the Wasal
   - confirms the **other user** is approved in the **same Wasal**
   - looks up an existing 2-person conversation in that Wasal between those two users
   - creates one (and both participant rows) if none exists
   - returns the conversation id (idempotent — no duplicates per pair)
4. UI navigates to `/chat/:id` (`ChatThread.tsx`) which:
   - fetches messages via `messagesService.listMessages`
   - subscribes to `direct_messages` realtime INSERTs filtered by `conversation_id`
   - sends new messages with `messagesService.send`

The chat list page (`ChatPage.tsx`) calls
`messagesService.listMyConversations` which joins
`direct_conversation_participants` → `direct_conversations` → other participant
profile + last message.

---

## 3) How the same-Wasal restriction is enforced

Three layers of defence:

### a) RPC gate (`get_or_create_dm`)
```sql
if not is_wasal_member(_wasal_id, _me)
   or not is_wasal_member(_wasal_id, _other_user) then
  raise exception 'Both users must be approved members of the wasal';
end if;
```
A conversation can only be created when **both** users have status `approved`
in that Wasal.

### b) RLS on conversations / participants / messages

```sql
-- Read a conversation only if you are a participant
dm_conv_select : EXISTS (SELECT 1 FROM participants WHERE conv_id = id AND user_id = auth.uid())

-- Read messages only if you are a participant of the parent conversation
dm_messages_select : same EXISTS check on participants

-- Insert a message only if sender_id = auth.uid() AND you are a participant
dm_messages_insert : sender_id = auth.uid() AND EXISTS (...participants...)
```

There is **no INSERT policy** on `direct_conversations` or
`direct_conversation_participants` — they can only be written via the
SECURITY DEFINER `get_or_create_dm` RPC, which already enforces co-Wasal
membership. This makes cross-Wasal chats impossible by construction.

### c) Profile RLS already enforces co-Wasal visibility
Even browsing a member to start a chat is gated by
`profiles_select_co_members`, so users in foreign Wasals can never even
discover each other.

---

## 4) Expert handling

Experts are modelled as a flag on `wasal_memberships`:

| Column        | Purpose                                           |
|---------------|---------------------------------------------------|
| `is_expert`   | Boolean — admin marks any member as an expert     |
| `expert_title`| Free text — "Imam", "Pediatrician", "Coach", etc. |

The **admin role itself counts as an expert** (Main Admin / Deputy). The
RPC `list_wasal_experts(_wasal_id)` returns admins ∪ flagged experts in one
call, joined with profile basics.

Frontend usage:

- **`/ask` → "Ask an Expert" tab** — lists experts; tapping one opens (or
  reuses) a 1-to-1 DM via the same `get_or_create_dm` flow.
- **Members directory** — shows `Sparkles` "Expert" badge + optional
  expert title beneath the name. New **"Experts only"** filter chip.

Asking an expert privately is therefore exactly a same-Wasal direct
message — no separate "expert message" table or codepath. This keeps the
data model minimal and future-proof: marking a user as Imam, Pastor,
Lawyer, etc. is a single `UPDATE wasal_memberships SET is_expert = true,
expert_title = 'Imam'` away.

---

## 5) Public community questions

Public questions are **`feed_posts` rows with `type = 'question'`**, not a
separate table — exactly what the spec asked for ("reuse feed_posts").

### RLS update

The previous insert policy required admin role. Migration 0006 replaces it
with:

```sql
create policy feed_insert on public.feed_posts
  for insert to authenticated with check (
    author_id = auth.uid()
    and is_wasal_member(wasal_id, auth.uid())
    and (
      is_wasal_admin(wasal_id, auth.uid())   -- admins post anything
      or type = 'question'                   -- members can only post questions
    )
  );
```

Members can also delete their own questions; admins keep delete on every
type.

### Frontend

- New page `src/features/community/pages/AskQuestion.tsx` (route `/ask`)
  with a tabbed UI: **Public** (post to feed) | **Ask an Expert** (DM).
- Home shows a dashed "Ask the community a question" entry above the feed.
- Question posts render with a distinct accent-tinted card and a
  "Question" pill so they stand out from announcements/welcome posts.
- Realtime is unchanged — the existing feed subscription on
  `feed_posts` already pushes new questions into Home in real time.

---

## 6) Working flows

| Flow                             | Status | Where                             |
|----------------------------------|--------|-----------------------------------|
| Start chat with member           | ✅      | MemberProfile → "Message"         |
| Send / receive message live      | ✅      | ChatThread (realtime subscription)|
| View chat history                | ✅      | ChatThread initial load           |
| Conversation list with last-msg  | ✅      | ChatPage                          |
| Contact expert privately         | ✅      | /ask → "Ask an Expert" tab        |
| Post public question             | ✅      | /ask → "Public" tab               |
| Question rendered in feed        | ✅      | HomePage                          |
| Cross-Wasal block                | ✅      | RPC + RLS + profile RLS           |
| No duplicate convs per pair      | ✅      | `get_or_create_dm` SELECT-then-INS|

---

## 7) Simplified / future work

Intentionally out of scope for this MVP:

- **Group chats** — schema already supports >2 participants but UI/RPC
  do not. Adding a second RPC `create_group_dm` is a one-day task.
- **Read receipts / unread badges** — would require a `read_at` column
  on `direct_messages` (or a `dm_reads` table) plus a per-conversation
  cursor per user. Indexes (`dm_messages_conv_idx`) are already in place.
- **Push notifications** — Supabase Realtime gives us live in-app
  delivery only.
- **Threaded replies on questions** — currently questions appear in feed
  but answering uses the same feed (or DM the asker). A `feed_replies`
  table can be added later without breaking changes.
- **Admin UI to toggle `is_expert` / `expert_title`** — the columns and
  the discovery RPC exist; an admin form is the only missing piece.
- **Moderation / reporting** — no `reports` table yet.

---

## 8) Files touched

- `db/0006_messaging_questions_experts.sql` *(new — must be run in Supabase SQL Editor)*
- `src/shared/types/database.ts`
- `src/services/memberships.ts` *(adds `listExperts` + new fields)*
- `src/services/feed.ts` *(adds `askQuestion`)*
- `src/features/community/pages/AskQuestion.tsx` *(new)*
- `src/shared/constants/routes.ts` *(adds `askQuestion`)*
- `src/app/AppRoutes.tsx` *(registers `/ask`)*
- `src/features/home/pages/HomePage.tsx` *(Ask CTA + question rendering)*
- `src/features/members/pages/MembersPage.tsx` *(expert badge + filter)*

`ChatPage.tsx`, `ChatThread.tsx`, `MemberProfile.tsx`, `messages.ts` and
`AuthProvider` were left unchanged — they were already correctly wired to
Supabase and only depended on RLS + the RPC, both of which were already
in place.
