# Wasal Privacy & Safety Controls Summary

> Phase: Privacy & Safety Controls — backend + frontend hardening on top of
> the existing profile, messaging, and membership stacks. **No redesign**;
> only additive schema columns, RPC update, and UI/service masking.

---

## 1. What already existed (reused — not rebuilt)

| Capability | Location | Notes |
|---|---|---|
| Profile model + edit page | `public.profiles`, `ProfilePage.tsx` | Already had `is_location_visible` + `bio` + `skills`. |
| Co-Wasal-only profile reads | RLS policy `profiles_select_co_members` (migration 0001) | Profiles are *only* readable by self or members of a Wasal you share. Non-co-members get nothing. |
| 1-to-1 direct messaging | `direct_conversations`, `direct_conversation_participants`, `direct_messages` (migration 0001) + `is_dm_participant` helper (0002) | DM SELECT/INSERT is restricted to participants. **Admins cannot read DMs.** |
| Group chat moderation (separate stack) | `group_messages`, `message_reports`, `moderation_alerts`, `admin_audit_log` (migrations 0018, 0019) | Lives in **different tables**; moderation queries never touch `direct_messages`. |
| Leave Wasal flow | `leave_wasal()` RPC (migration 0011) + `LeaveWasalSection.tsx` | Flips status to `removed`, blocks sole main_admin, posts an admin-visible system feed entry. |
| Active-Wasal eviction on removal | `useActiveWasal` hook | Already verifies the stored Wasal id still has `status='approved'` and clears it otherwise — no extra logic needed for post-leave revocation. |
| Member directory | `MembersPage.tsx`, `MemberProfile.tsx` | Already respected `is_location_visible`. |

---

## 2. What was added in this phase

### Schema (migration `db/0020_privacy_safety_controls.sql`)

```sql
-- profiles: per-user identity visibility flags (default TRUE = opt-out model)
alter table public.profiles
  add column if not exists is_name_visible    boolean not null default true,
  add column if not exists is_avatar_visible  boolean not null default true;

-- wasal_memberships: proper audit columns for self-leave
alter table public.wasal_memberships
  add column if not exists farewell_message  text,
  add column if not exists left_at           timestamptz;
```

### Updated RPC

`leave_wasal(_wasal_id, _farewell)` now writes both `left_at = now()` and
`farewell_message` onto the membership row in addition to flipping
`status → 'removed'`. The admin-visible system feed entry is preserved
(best-effort — never blocks the leave). Sole main_admin guard is unchanged.

### Frontend / service

| File | Change |
|---|---|
| `src/shared/types/database.ts` | Added `is_name_visible`, `is_avatar_visible` to `Profile`; added `left_at`, `farewell_message` to `WasalMembership`. |
| `src/features/members/utils/visibility.ts` (new) | `resolveVisibleIdentity(profile, viewerId)` — single source of truth for masking name/avatar. Self always sees self. |
| `src/features/profile/pages/ProfilePage.tsx` | New "Identity privacy" card in the editor with two switches; status row in view mode. |
| `src/features/members/pages/MembersPage.tsx` | Directory entries render via `resolveVisibleIdentity`. Search filters against the **visible** name only — never leaks hidden display names. |
| `src/features/members/pages/MemberProfile.tsx` | Avatar + name masked through helper; explicit "kept their identity private" notice when applicable. |
| `src/features/community/pages/AskQuestion.tsx` | "Ask an Expert" tab now shows a prominent **Lock** banner explaining the conversation is private (suitable for medical/religious topics) and that admins cannot read it. |
| `src/features/chat/pages/ChatThread.tsx` | DM thread shows a small Lock strip below the header reinforcing privacy. |
| `src/services/memberships.ts` | `MemberWithProfile` profile shape extended to include the new visibility flags. |

---

## 3. How profile visibility is enforced

The model is **defense-in-depth**:

1. **Backend access boundary (already in place):** RLS policy
   `profiles_select_co_members` restricts `profiles` reads to self OR
   co-Wasal members. Strangers cannot see *any* profile field.
2. **Display boundary (new):** within the co-member group, the new
   `is_name_visible` / `is_avatar_visible` flags are honored at the
   service / UI layer via `resolveVisibleIdentity`. Hidden values are
   replaced with:
   - name → `"Community Member"`
   - avatar → neutral muted placeholder, initials → `•`
3. **Search safety:** the directory's text search filters against the
   already-masked name, so typing a hidden member's real name will not
   surface them.
4. **Self-bypass:** the helper accepts `viewerId`; when `viewerId === profileId`
   the user always sees their own real identity in their own profile page.

> **Why a service-layer flag instead of column-level RLS?** Profile rows
> are read by many feature surfaces (members directory, member detail,
> feed authorship). A single helper guarantees a consistent fallback
> ("Community Member") and avoids fragile per-column policies. The
> backend access boundary (#1 above) still hard-blocks non-co-members.

---

## 4. How private sensitive messaging is protected

Sensitive medical / religious questions go through the existing
**1-to-1 direct messaging** stack — the same one used by the "Ask an
Expert" flow. The privacy guarantees:

| Guarantee | Mechanism |
|---|---|
| Only the two participants can read messages | RLS policy `dm_messages_select` on `public.direct_messages`, gated by `is_dm_participant(conversation_id, auth.uid())`. |
| Only participants can send | RLS policy `dm_messages_insert` requires `sender_id = auth.uid()` AND participant. |
| Admins cannot read DMs through moderation tools | The moderation tables (`message_reports`, `moderation_alerts`, `admin_audit_log` from migrations 0018/0019) reference `group_messages` only. **No FK, no view, no RPC connects DMs to admin moderation.** Verified by code search. |
| DMs never appear in the public feed | `feed_posts` is a separate table; nothing copies DM bodies into it. |
| DMs never appear in group chat | `group_messages` is a separate table with a separate insert policy gated by membership in a `group_conversation` — DMs don't have a `conversation_id` that matches. |

> ⚠️ **No end-to-end encryption is claimed or implemented.** Messages
> are stored in plaintext in the database. Privacy is enforced by
> Postgres RLS policies and the absence of any admin tooling that joins
> DMs into moderation views.

---

## 5. How "Leave Wasal" works

User flow:
1. Approved member opens Profile → "I have moved away" (in `LeaveWasalSection`).
2. Optional farewell message (≤200 chars) entered in the confirm dialog.
3. Frontend calls `membershipsService.leaveWasal(wasalId, farewell)` →
   `leave_wasal(_wasal_id, _farewell)` SECURITY DEFINER RPC.

RPC behavior:
- Verifies caller is `auth.uid()` and currently `status='approved'`.
- **Sole main_admin guard:** if the leaver is the only `main_admin`,
  the RPC raises and the leave is refused (member must promote a deputy
  via Manage Admins first — wired to migration 0019).
- Sets `status='removed'`, `left_at=now()`, `farewell_message=…` on
  `wasal_memberships`.
- Cancels any open join request.
- Inserts a `feed_posts` system row visible to admins:
  `"Alice left the community\n\n\"farewell text\""`.

Post-leave revocation:
- `useActiveWasal` re-resolves the stored active wasal on every load
  and only accepts `status='approved'`. Anything else clears the
  pointer and falls back to `findWasal`. RLS already blocks the
  removed member from reading wasal-scoped tables (memberships, feed,
  members, DMs scoped to that wasal), so no UI-side revocation is needed.

Re-join is supported: `submitJoinRequest` upserts back to `pending` if
the prior membership row is in a `removed` / `declined` state.

---

## 6. Ads & data-selling audit

Verified via repository-wide code search for the following identifiers
(case-insensitive, project-wide excluding `node_modules`):

```
googletag, adsense, adsbygoogle, doubleclick, facebook.net,
fbq(, gtag(, dataLayer, mixpanel, hotjar, amplitude,
segment.com, fullstory, sentry, "ad ", advertis, monetiz, tracking
```

**Result:** zero matches in product code. Specifically:

- `index.html` contains only the document title, viewport, OG meta and
  the favicon link — no third-party scripts, no tracking pixels, no
  `<noscript>` fallbacks for ad networks.
- No analytics SDK is initialized in `src/main.tsx` or `AppProviders.tsx`.
- No code path reads from a profile / membership / message and POSTs
  it to an external domain. The only external host called is the
  user's own Supabase project (via `VITE_SUPABASE_URL`).
- No "ad slot" UI components exist (`Banner`, `Ad*`, `Sponsored*` —
  none defined).

The codebase is currently free of advertising and third-party data
sharing. Going forward, this should be enforced by code review (e.g.
reject any PR introducing `gtag`, `fbq`, ad SDKs, or pixel `<img>`
tags).

---

## 7. Permissions matrix (final)

| Action | Allowed for |
|---|---|
| Update own privacy flags (`is_name_visible`, `is_avatar_visible`) | Profile owner only — enforced by `profiles_self_update` RLS policy (migration 0001). |
| Read another member's profile | Self + co-Wasal members only — `profiles_select_co_members`. |
| See another member's real name / avatar | Co-members AND target's `is_*_visible = true` (UI/service layer). |
| Read DM messages | Conversation participants only — `is_dm_participant` (RLS). |
| Read DMs through admin moderation | **Nobody.** No code path joins DMs into moderation tables. |
| Trigger `leave_wasal` for another user | **Nobody.** RPC uses `auth.uid()` internally — caller identity cannot be spoofed. |
| Read membership.farewell_message | Anyone with SELECT on `wasal_memberships` for that wasal — same scope as the existing membership row. Acceptable because the message is voluntarily provided as a public farewell. |

---

## 8. Status

### ✅ Fully working

- Female (and any) members can hide their **real name** and/or
  **profile photo** via Profile → "Identity privacy".
- Members directory and member detail pages render the masked identity
  for everyone except the user themselves.
- "Ask an Expert" sends sensitive medical/religious questions through
  the existing private DM channel; UI clearly states this is private
  and admins cannot read it.
- Direct messages are isolated from group-chat moderation at the
  schema level — admin moderation tools never query `direct_messages`.
- "I have moved away" leave flow persists `farewell_message` +
  `left_at`, posts an admin-visible system feed entry, blocks the sole
  main_admin from leaving, and revokes Wasal access immediately
  (handled by `useActiveWasal` + existing RLS).
- Codebase audited and confirmed free of ads, tracking pixels, and
  third-party analytics SDKs.

### 🟡 Future work / not in scope

- **End-to-end encryption** of DMs — currently NOT implemented and
  NOT claimed. Messages are stored in plaintext; privacy is enforced
  by RLS only.
- **Audit log of profile-flag changes** — flag flips are not currently
  written to `admin_audit_log` (that log is for admin actions). Could
  be added if compliance requires.
- **Push notifications** for "member left" — admins currently see the
  departure as a system feed post and can derive it from the membership
  row (`status='removed'`, `left_at`). No push wiring yet.
- **Per-Wasal privacy overrides** — flags are global per profile.
  A future iteration could allow opting out per Wasal.
- **Avatar upload UI** — `profiles.avatar_url` exists but there is no
  upload flow yet; the visibility flag is wired and ready.

---

## Migration order

Apply once, in order:

```
db/0020_privacy_safety_controls.sql
```

(Builds on every prior migration through 0019. Idempotent.)
