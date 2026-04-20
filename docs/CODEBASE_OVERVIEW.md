# Codebase Overview and Refactor Summary

> **Project:** Wasal — clickable mobile prototype for a neighborhood community app
> **Stack:** React 18 · Vite · TypeScript · Tailwind CSS · React Router · shadcn/ui · TanStack Query
> **Status:** Client-side prototype, no backend, all data is mocked.

---

## 1. Project Structure

```
src/
├── app/                          # App composition root
│   ├── AppProviders.tsx          # QueryClient, Tooltip, Toaster, Router
│   └── AppRoutes.tsx             # Single source of truth for the route table
│
├── features/                     # Feature-first modules (one folder per domain)
│   ├── onboarding/
│   │   └── pages/                # Welcome, PhoneEntry, OTPVerify, OnboardingSuccess
│   ├── community/                # Find/Join/Create Wasal + Geo discovery
│   │   ├── components/           # InteractiveMap, WasalListItem
│   │   └── pages/
│   ├── home/pages/               # HomePage (community hub)
│   ├── members/pages/            # MembersPage, MemberProfile
│   ├── events/pages/             # EventsPage, CreateEvent
│   ├── chat/pages/               # ChatPage, ChatThread
│   ├── services/pages/           # ServicesPage, CreateService
│   ├── media/pages/              # MediaPage
│   ├── welfare/pages/            # WelfarePage
│   ├── admin/pages/              # AdminPage, AdminAnnounce, AdminPoll
│   └── profile/pages/            # ProfilePage
│
├── shared/                       # Cross-feature, reusable code
│   ├── components/layout/        # PhoneFrame, AppHeader, BottomNav (+ barrel)
│   ├── constants/                # routes.ts, app.ts
│   └── types/                    # Domain entity types (Member, Wasal, …)
│
├── data/mock/                    # Mock data, split per domain
│   ├── members.ts  announcements.ts  events.ts  prayerTimes.ts
│   ├── services.ts chats.ts  media.ts  wasals.ts  admin.ts
│   └── index.ts                  # Barrel export
│
├── components/ui/                # shadcn/ui primitives (kept at @/components/ui by convention)
├── pages/                        # Route shells: Index (redirect), NotFound
├── hooks/  lib/  test/           # Existing utilities — unchanged
├── App.tsx · main.tsx · index.css
```

### Folder Responsibilities

| Folder | Owns |
|---|---|
| `app/` | Provider wiring + route table. No business logic. |
| `features/<name>/pages/` | Top-level screen components for that feature. |
| `features/<name>/components/` | Components used **only** within that feature. |
| `shared/components/layout/` | Layout shells (`PhoneFrame`, `AppHeader`, `BottomNav`) used across features. |
| `shared/constants/` | `ROUTES` (route paths + URL helpers) and `app.ts` (brand strings, dial code). |
| `shared/types/` | Single source of truth for domain shapes. |
| `data/mock/` | Mock data layer — swap each file's exports for real services later. |
| `components/ui/` | shadcn/ui primitives. Keep imports at `@/components/ui/...`. |
| `pages/` | Generic route entries (Index redirect, NotFound). |

---

## 2. Key Features and How They Are Implemented

| Feature | Entry route | Key files |
|---|---|---|
| **Onboarding** | `/welcome` | `features/onboarding/pages/*` — Welcome → PhoneEntry → OTPVerify → OnboardingSuccess |
| **Community discovery** | `/find-wasal`, `/geo-discovery` | `features/community/` with `InteractiveMap` (pannable/zoomable) and `WasalListItem` |
| **Join / Create Wasal** | `/join-wasal/:id`, `/create-wasal` | Multi-step forms with local `useState`-driven progress |
| **Home hub** | `/home` | Welfare check, prayer times, quick actions, announcements feed |
| **Members** | `/members`, `/members/:id` | Searchable directory + profile with skills, contact, message CTAs |
| **Events** | `/events`, `/events/create` | Feed with per-event RSVP toggle (local state) |
| **Chat** | `/chat`, `/chat/:id` | Group list + thread view with optimistic message append |
| **Services** | `/services`, `/services/create` | Help / Giveaway / Exchange posts, filterable |
| **Media** | `/media` | Photo grid (placeholder tiles) |
| **Welfare** | `/welfare` | "I'm OK" check-in confirmation + admin alerts |
| **Admin** | `/admin`, `/admin/announce`, `/admin/poll` | Stats dashboard + announcement / poll composers |
| **Profile** | `/profile` | User card + privacy/notification/leave settings |

---

## 3. Important Components and Shared Logic

- **`PhoneFrame`** (`shared/components/layout`) — 375×812 device shell with status bar and home indicator. Wraps the whole app in `App.tsx`.
- **`AppHeader`** — sticky top bar with optional back button and `rightAction` slot. Use on every screen.
- **`BottomNav`** — 5-tab bottom navigation, driven by `ROUTES` constants and `useLocation` for active state.
- **`InteractiveMap`** (`features/community/components`) — internally split into `MapBackground`, `MapPin`, `ZoomControls`, `ScaleBar`, `YouAreHereMarker`, `CompassBadge`. Hand-positioned pins (not real geo). Replace with Mapbox/MapLibre when integrating real coordinates.
- **`WasalListItem`** — shared list row used by both `FindWasal` and `GeoDiscovery`.

---

## 4. Routing & Navigation

- All paths live in `src/shared/constants/routes.ts` as the `ROUTES` object.
- Dynamic-param routes have helper functions: `toJoinWasal(id)`, `toMemberProfile(id)`, `toChatThread(id)`. Always use these instead of string concatenation.
- The full route table is declared in `src/app/AppRoutes.tsx`.

```ts
import { ROUTES, toMemberProfile } from "@/shared/constants/routes";
navigate(ROUTES.events);              // ✅
navigate(toMemberProfile(member.id)); // ✅
navigate("/members/" + member.id);    // ❌ avoid
```

---

## 5. State Management

- **Local UI state**: `useState` in each page (forms, filters, RSVPs, OTP digits…).
- **Server cache**: `@tanstack/react-query` is already installed and the `QueryClient` is provisioned in `AppProviders`. No queries are wired yet — it's ready for the first API integration.
- **Global state**: none — intentionally avoided until a real need appears (auth user, current Wasal, etc.).

---

## 6. Service / Data Layer

The current data layer is fully mocked:

```ts
import { mockMembers, mockEvents } from "@/data/mock";
```

When wiring a backend (Lovable Cloud / Supabase / REST), the recommended path is:

1. Add a `src/services/<domain>.ts` module per entity (e.g. `members.ts`) exposing async functions: `fetchMembers()`, `createEvent()`.
2. Wrap consumers with React Query: `useQuery({ queryKey: ["members"], queryFn: fetchMembers })`.
3. Keep the mock files as fallback/test fixtures (or delete once real APIs land).

Types in `shared/types` are already designed to match what an API would return.

---

## 7. Design System

- HSL design tokens in `src/index.css` and Tailwind aliases in `tailwind.config.ts`.
- Brand tokens: `--primary` (forest green), `--accent` (warm gold), `--background` (cream), plus `--wasal-*` aliases.
- **Always** use semantic Tailwind utilities (`bg-primary`, `text-foreground`, `border-border`). Avoid raw hex/Tailwind palette colors in components.
- Animations: custom `animate-fade-in` and shadcn/Radix `accordion-*`.

---

## 8. Reusable Patterns

- **Filter chip rows** — used in Members, Services, GeoDiscovery. Same shape: pill button with `bg-primary/text-primary-foreground` when active vs `bg-secondary` when idle.
- **Multi-step wizards** — `CreateWasal` and `JoinWasal` follow `useState<Step>` + early-return success screen.
- **Sticky header + scrollable body + optional bottom nav** — every main page uses `flex flex-col h-full bg-background` with `overflow-y-auto scrollbar-hide` content.
- **Sub-component decomposition** — large pages (e.g. `HomePage`, `InteractiveMap`, `ProfilePage`, `AdminPage`) are split into small, file-local presentational components.

---

## 9. What Was Improved in This Refactor

### Restructured
- Replaced flat `src/pages/*` (22 files) with **feature-based folders** under `src/features/*`.
- Replaced monolithic `src/data/mockData.ts` (82 lines, 11 exports) with **9 typed mock files** + a barrel export.
- Moved `PhoneFrame`, `AppHeader`, `BottomNav` to `src/shared/components/layout/` with a barrel export.
- Moved `InteractiveMap` into the `community` feature (its only consumer area) and split it into 6 named sub-components.
- Removed unused `src/components/NavLink.tsx`.

### Centralized
- Created `src/shared/constants/routes.ts` — every route string lives here. URL helpers (`toJoinWasal`, `toMemberProfile`, `toChatThread`) replace ad-hoc string concatenation.
- Created `src/shared/constants/app.ts` for brand strings (app name, tagline, dial code, default community).
- Created `src/shared/types/` — typed `Member`, `Wasal`, `CommunityEvent`, `ChatMessage`, etc., and propagated them through mock data and pages.

### App composition
- Split `App.tsx` (74 lines, all imports + JSX) into:
  - `app/AppProviders.tsx` — QueryClient, Tooltip, Toasters, Router
  - `app/AppRoutes.tsx` — declarative route table consuming `ROUTES`
  - `App.tsx` — 12 lines, just composes the two

### Code quality
- Renamed inconsistent locals (`typeIcons` → `TYPE_ICONS`, `types` → `COMMUNITY_TYPES`, `filters` → `SKILL_FILTERS`, etc.) using `SCREAMING_SNAKE_CASE` for static config.
- Magic numbers extracted to named constants (`OTP_LENGTH`, `MIN_PHONE_LENGTH`, `ZOOM_MIN/MAX/STEP`, `TOTAL_STEPS`, `MIN_OPTIONS`/`MAX_OPTIONS`).
- Added `aria-label` to icon-only buttons (back, zoom, locate, send, notifications, etc.) for basic a11y.
- Extracted repeating subviews into named components (e.g. `PendingApproval`, `CreatedSuccess`, `ProgressBar`, `WelfareCheckCard`, `PrayerTimesCard`, `AnnouncementsList`, `MessageBubble`, `Stat`, `PinToggle`, `FilterChip`, `ViewToggleButton`, `CommunityStatsCard`).
- Replaced an in-place state-mutation array (`updated[i] = val`) with an immutable map in `AdminPoll`.

---

## 10. Recommended Next Steps for Developers

1. **Wire a real backend** (Lovable Cloud) — start with auth (phone/OTP) and a `wasals` table. Replace `mockWasals` with `useQuery`.
2. **Introduce a `services/` layer** — one file per domain, returning typed promises that match `shared/types`.
3. **Add an auth guard / layout route** — a `<ProtectedRoute>` wrapper around `/home`, `/members`, `/events`, etc.
4. **Replace the placeholder `InteractiveMap`** with Mapbox GL or MapLibre once you have real coordinates. The `Wasal` type already exposes `lat` / `lng`.
5. **Persist UI state** that should survive refresh: current wasal, RSVPs, welfare check-in. A small Zustand store under `src/shared/stores/` is the lightest path; React Query + backend persistence is the cleanest.
6. **Forms**: introduce `react-hook-form` + `zod` schemas for `CreateWasal`, `CreateEvent`, `CreateService`, `AdminAnnounce`, `AdminPoll`. Validation is currently boolean-disabled buttons only.
7. **i18n / RTL**: Arabic is a first-class audience. Add `react-i18next` and a direction toggle on `<html dir>`. Move all user-facing strings out of components into translation files.
8. **Testing**: Vitest is already configured. Add tests for routing constants, the `InteractiveMap` zoom/pan reducer logic, and form validation rules.
9. **Accessibility pass**: keyboard navigation, focus rings on the custom toggle in `AdminAnnounce`, and screen-reader labels on the tabbed bottom nav.
10. **Theme**: dark mode tokens already exist in `index.css` but no toggle is exposed. Add a settings switch in `ProfilePage`.

---

## 11. Known Limitations

- All data is in-memory mock data; nothing persists across reloads.
- The map is a stylized illustration — pins use hand-tuned coordinates, not lat/lng.
- No authentication; OTP screen accepts any 4 digits.
- No notification, file upload, or media-approval logic — UI shells only.
- A few "blue location dot" colors in `InteractiveMap` use raw Tailwind blues (intentional — universal map convention for "you are here").
