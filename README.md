# Coy — Discover Tab

A production-quality, mobile-first Next.js implementation of the **Discover** tab for **Coy** (a privacy-first, double-blind crush/dating app).

Coy's core promise is enforced at every layer of the stack: **incoming likes are never revealed to the user unless there is a mutual match.**

---

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

On first boot, the app automatically initializes SQLite (`data/coy.db`) and seeds **35 realistic profiles** along with **9 pre-seeded incoming likes** so mutual matches occur naturally during a demo.

### Verification Commands

```bash
npm test          # Run Vitest backend, privacy, and API integration suite
npm run lint      # Run ESLint (next/core-web-vitals + next/typescript)
npx tsc --noEmit  # Run strict TypeScript type-checking
npm run build     # Verify production Next.js build
```

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, strict TypeScript)
- **Styling:** Tailwind CSS v4 (mobile-first shell, `max-w-md` centered desktop frame)
- **Gestures & Motion:** Framer Motion (`useMotionValue`, `useTransform`, spring drag physics, directional exit animations)
- **Database:** SQLite via `better-sqlite3` (WAL mode, `IMMEDIATE` transactions, automatic idempotent seeding)
- **Validation:** Zod for strict request/response DTO boundaries
- **Testing:** Vitest

---

## Architecture & Folder Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── feed/route.ts      # GET /api/feed (and /feed rewrite)
│   │   ├── swipe/route.ts     # POST /api/swipe (and /swipe rewrite)
│   │   ├── matches/route.ts   # GET /api/matches (and /matches rewrite)
│   │   └── reset/route.ts     # POST /api/reset (and /reset rewrite)
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx               # SSR initial hydration of feed & matches
├── components/
│   ├── AppShell.tsx           # Mobile-first shell + Home/Discover bottom tabs
│   ├── DiscoverView.tsx       # Segmented Swipe/Matches toggle, keyboard shortcuts, optimistic sync
│   ├── EmptyFeedState.tsx     # End-of-deck state with Reset Demo & View Matches CTAs
│   ├── HomePlaceholder.tsx    # Minimal placeholder for Coy's Home tab
│   ├── MatchModal.tsx         # Celebratory "It's a match!" overlay
│   ├── MatchesList.tsx        # Mutual matches ordered most recent first
│   ├── ProfileAvatar.tsx      # Image component with deterministic gradient/initials fallback
│   ├── ProfileCard.tsx        # Draggable card with LIKE / PASS visual stamps
│   └── SwipeDeck.tsx          # Active card + peeking next card + accessible buttons
├── lib/
│   ├── api-utils.ts           # Shared HTTP error mapping
│   ├── db.ts                  # SQLite connection, schema initialization, test DB factory
│   ├── seed.ts                # 35 mock profiles + 9 incoming likes
│   └── types.ts               # Zod schemas & DTO types
└── services/
    └── discover.ts            # Pure transactional business logic (getFeed, recordSwipe, getMatches, resetDemoState)
tests/
└── discover.test.ts           # Privacy, idempotency, persistence, & route handler tests
```

---

## Key Engineering Decisions

### 1. Double-Blind Privacy & Zero DTO Leakage (`/api/feed`)
- **Normalized swipe storage over profile flags:** Instead of adding a `has_liked_me` column to `profiles`, incoming likes are stored as standard directional rows in `swipes` (`swiper_id = <profile>, target_id = 'user_self', action = 'like'`). That makes incoming likes structurally identical to any other swipe in the system.
- **Query isolation + Zod DTO stripping:** `getFeed()` in `src/services/discover.ts` selects only public columns (`id`, `name`, `age`, `photo_url`, `bio`, `location`, `interests`) using `NOT EXISTS (SELECT 1 FROM swipes WHERE swiper_id = ? AND target_id = p.id)`. It never joins on `target_id = viewerId`, so incoming-like status is never even fetched into application memory during feed generation. Every profile is then parsed through `PublicProfileSchema` (Zod strips any extra properties by default), providing defense-in-depth against accidental field leakage in both API JSON and SSR props (`src/app/page.tsx`).
- **No side-channel leaks:** Feed ordering (`seed_order ASC, id ASC`) does not prioritize incoming likers, and neither the API nor the UI exposes incoming-like counts (the badge count reflects mutual matches only).

### 2. Transactional Integrity & Database-Level Idempotency (`POST /api/swipe`)
- **Why `IMMEDIATE` transactions:** Without an atomic write lock, two rapid taps or concurrent requests (or simultaneous mutual swipes in a multi-user setup) can race between checking swipe/match state and inserting rows. `recordSwipe()` wraps the entire read-check-insert flow inside `db.transaction(...).immediate()`, acquiring SQLite's write lock up front so concurrent swipes serialize cleanly.
- **Why `UNIQUE(swiper_id, target_id)` + `ON CONFLICT DO NOTHING`:** Swipe uniqueness is enforced at the database constraint level rather than relying on an application-level `SELECT` before `INSERT`. Checking `result.changes === 0` handles network retries idempotently (returning the original outcome for an identical retry without inserting duplicate match rows), while rejecting conflicting action changes (`pass` → `like` or `like` → `pass`) with `409 Conflict` (`ALREADY_SWIPED`). This guarantees a profile can never be re-swiped or probed after a `pass`.
- **Canonical match keys:** Mutual matches store sorted pair IDs (`user_a_id < user_b_id`) protected by `UNIQUE(user_a_id, user_b_id)` and `ON CONFLICT DO NOTHING`, making duplicate match rows between two users structurally impossible.

### 3. Pass-on-Incoming-Like Isolation
- When `action === "pass"`, `recordSwipe()` inserts the pass and returns `{ matched: false }` immediately—it never queries incoming likes or reveals that the other person had liked the current user.

### 4. Testable Service Layer (`db` Dependency Injection)
- `src/services/discover.ts` accepts `db: Database.Database` rather than hardcoding a global connection. This lets the Vitest suite in `tests/discover.test.ts` run real SQL queries, `IMMEDIATE` transactions, constraint checks, and restart-persistence tests against isolated `:memory:` and temporary file-backed SQLite databases with zero mocks.

### 5. Optimistic 60fps UI with Safe Rollback
- Swipes animate out immediately using Framer Motion (`useMotionValue` + `useTransform` rotation and `LIKE` / `PASS` opacity stamps) while syncing asynchronously with `POST /api/swipe`. If a request fails (network or 5xx error), `DiscoverView.tsx` restores the card to the deck and surfaces a dismissible error alert.
- `POST /api/reset` clears only the current user's outgoing swipes (`WHERE swiper_id = ?`) and matches while preserving all 35 seeded profiles and their 9 pre-seeded incoming likes.

---

## Database Schema

- **`profiles`**: `id`, `name`, `age`, `photo_url`, `bio`, `location`, `interests` (JSON array), `is_self`, `seed_order`, `created_at`.
- **`swipes`**: `id`, `swiper_id`, `target_id`, `action` (`'like' | 'pass'`), `created_at`, `UNIQUE(swiper_id, target_id)`.
- **`matches`**: `id`, `user_a_id`, `user_b_id`, `matched_at` (ISO-8601 UTC), `UNIQUE(user_a_id, user_b_id)`.

---

## API Endpoints

Next.js rewrites in `next.config.ts` map `/feed`, `/swipe`, `/matches`, and `/reset` directly to their `/api/*` route handlers so both paths work seamlessly.

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/feed` (`/feed`) | `GET` | Returns unswiped profiles (public DTOs only) and current user summary. |
| `/api/swipe` (`/swipe`) | `POST` | Validates `{ targetProfileId, action }`, persists swipe transactionally, returns `{ matched, match? }`. |
| `/api/matches` (`/matches`) | `GET` | Returns mutual matches ordered by most recent first. |
| `/api/reset` (`/reset`) | `POST` | Resets current user swipes/matches back to initial seeded state. |
