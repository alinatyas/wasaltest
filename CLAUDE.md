# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Wasal** — mobile-shaped React PWA for neighborhood/community ("wasal") groups: discovery, membership, events, chat, marketplace, welfare check-ins, mosque schedules, and admin tooling. Originally a Lovable prototype, now backed by a real Supabase backend (auth, Postgres + RLS, storage, realtime).

Package manager is **bun** (see `bun.lockb`); npm lock is also present but bun is canonical.

## Commands

```bash
bun install            # install deps
bun run dev            # vite dev server on http://localhost:8080
bun run build          # production build
bun run build:dev      # dev-mode build (keeps lovable-tagger)
bun run preview        # serve built dist
bun run lint           # eslint .
bun run test           # vitest run (one-shot)
bun run test:watch     # vitest watch
bunx vitest run path/to/file.test.ts          # single test file
bunx vitest run -t "test name"                 # single test by name
bunx playwright test                           # e2e (config via lovable-agent-playwright-config)
```

Vitest uses jsdom + `src/test/setup.ts`; tests live alongside code as `*.test.ts(x)` under `src/`.

## Environment

`.env` (gitignored) must define:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

`.mcp.json` (gitignored) holds a **read-only** Supabase MCP server token for the project `swzlkwiaulbkqeqyvhqy`. Use the `mcp__supabase__*` tools to inspect schema, run read-only SQL, list migrations, fetch logs, and generate TS types — but it cannot write. For schema changes, write a SQL migration file and have the user apply it.

## Architecture

### Composition root (`src/app/`)
- `AppProviders.tsx` — QueryClient, Tooltip, Toaster, BrowserRouter.
- `AppRoutes.tsx` — **single source of truth** for the route table. Every route is wrapped in `<AppErrorBoundary>` via the `page()` helper. Auth-gated routes use `guarded()` (= `<RequireAuth>`); admin pages use `adminOnly()` / `mainAdminOnly()` which add `<RequireWasalRole level="admin"|"main_admin">`.
- `App.tsx` mounts `<PhoneFrame>` (the 375×812 device shell) around `<AppRoutes />`.

### Feature-first layout (`src/features/<domain>/`)
One folder per domain (`onboarding`, `community`, `home`, `members`, `events`, `chat`, `services`, `media`, `welfare`, `marketplace`, `mosque`, `polls`, `admin`, `profile`, `auth`). Each typically has `pages/` (route components) and `components/` (feature-local UI). Don't promote a component to `shared/` until it has a second consumer.

### Shared layer (`src/shared/`)
- `components/layout/` — `PhoneFrame`, `AppHeader`, `BottomNav`.
- `constants/routes.ts` — the `ROUTES` object and URL helpers (`toJoinWasal(id)`, `toMemberProfile(id)`, `toChatThread(id)`, etc.). **Always import from here**; never concatenate route strings.
- `constants/app.ts` — brand strings.
- `types/` — domain entity types and the generated `database.ts` for Supabase rows.

### Service layer (`src/services/`)
One module per domain (`wasals.ts`, `memberships.ts`, `events.ts`, `messages.ts`, `feed.ts`, `media.ts`, `marketplace.ts`, `mosque.ts`, `polls.ts`, `welfare.ts`, `roles.ts`, `audit.ts`, `moderation.ts`, `profiles.ts`, `servicePosts.ts`, `skills.ts`, `groupChat.ts`). Service functions return typed promises and are consumed by pages via `@tanstack/react-query` (`useQuery` / `useMutation`). `src/services/schemas/supabaseSchemas.ts` holds zod schemas used at the service boundary.

### Supabase client (`src/lib/supabase.ts`)
**One** shared `supabase` client — never call `createClient()` in feature code. The client is intentionally untyped at construction; types are applied at the service boundary using `shared/types/database.ts`. Sessions persist to `localStorage` with auto-refresh.

### Auth & roles
- `features/auth/RequireAuth.tsx` gates on a logged-in Supabase user.
- `features/auth/RequireWasalRole.tsx` gates on the current user's role in the active wasal (`admin` or `main_admin`). UI gates exist on top of server-side RLS / RPC checks — both are required; never weaken one assuming the other covers it.

### Database migrations
Two locations exist for historical reasons — keep both consistent:
- `db/` — `0001_init.sql` … `0022_*.sql` plus seed/cleanup scripts. The original migration history.
- `supabase/migrations/` — `0030_*.sql` and up. New migrations go here using the Supabase CLI naming convention.

When changing schema: write a new numbered file in `supabase/migrations/`, ensure it includes RLS policies for any new tables, and ask the user to apply it (the MCP server is read-only). The `docs/WASAL_*_SUMMARY.md` files document the intent and RLS design of each major migration set — read the relevant summary before modifying a domain's tables.

### Design system
- HSL design tokens in `src/index.css`; Tailwind aliases in `tailwind.config.ts`.
- **Always** use semantic Tailwind utilities (`bg-primary`, `text-foreground`, `border-border`, `--wasal-*` aliases). Avoid raw hex or palette colors (`bg-blue-500`) in feature code — the only intentional exception is the "you-are-here" blue dot in `InteractiveMap`.
- shadcn/ui primitives live at `@/components/ui/*` (configured in `components.json`); do not move them.

### Path alias
`@/` → `src/` (configured in both `vite.config.ts` and `vitest.config.ts`).

## Conventions worth following

- Route table changes go in `src/app/AppRoutes.tsx`; route strings go in `src/shared/constants/routes.ts`. Adding a new screen means touching both.
- Wrap any new auth-required page with `guarded()`; admin-only pages with `adminOnly()` / `mainAdminOnly()` and a human-readable `title` for the gate's fallback UI.
- Forms: `react-hook-form` + `zod` — schemas next to or in `services/schemas/`.
- Server state: React Query. Local UI state: `useState`. There is no global store; don't add one without a clear need.
- `docs/CODEBASE_OVERVIEW.md` reflects the original mock-data prototype and is partially out of date (the app now has a real backend, auth guards, more features). The per-domain `docs/WASAL_*_SUMMARY.md` files are accurate for their respective migrations.
