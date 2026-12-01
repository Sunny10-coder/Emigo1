# Emigo 3.0 — Consolidate Emigo 2.0 and Twofold

## Goal and users
Emigo is a private app for exactly two people (couples, long-distance partners). This run
creates `emigo-3.0` from the latest `emigo-2.0` commit and ports the Twofold dashboard
(presence, check-ins, countdown, occasions, shared tasks, daily question, memories) onto
Emigo 2.0's own pairing, PostgreSQL and REST API — on web and native Android.
"Working" means: a signed-in paired user can check in, add tasks, set dates and answer the
daily question on web and Android; the rows land in PostgreSQL keyed by the verified pair;
an unpaired user, a third user and a former partner are refused by the API and by the DB.

## Scope
In: schema for dashboard signals; server module shared by web server functions and `/api/v1`;
REST endpoints; web dashboard UI; native Kotlin/Compose dashboard; pairing transaction
hardening; tests (unit, API e2e, Android unit/assemble); feature matrix update.
Out for this run: calling/audio/video, group chat, public social graph, multi-partner,
Supabase/Replit, production hosting, paid services. Later phases (listed below) cover
Room/WorkManager offline cache, push, rich widgets, drawing, scheduled letters, games.

## Architecture
- Web: TanStack Start (existing) + PostgreSQL via `src/lib/db.ts` (PGlite in dev, pg in prod).
- Android: Kotlin + Jetpack Compose against the same `/api/v1` (existing pattern).
- Auth: Better Auth sessions (existing); native app uses the same bearer token flow.
- Data model (migration `0006_emigo_together.sql`, all `link_id`-scoped):
  `together_checkins`, `together_tasks`, `together_answers`, plus meeting/occasion columns
  on `partner_links`. A DB trigger rejects writes whose `link_id` is not `status='active'`
  or whose author is not a `pair_members` row for that link — former partners and third
  participants are blocked at storage, not only in the API.
- Single source of truth: `src/lib/emigo/together.server.ts` resolves the caller's active
  pair (membership + active status) and every query is scoped by that `link_id`.
  Web server functions (`src/lib/emigo/together.ts`) and `/api/v1/together/*` both call it;
  the Android client calls the HTTP layer only.
- Rules: relationship/pairing consent stays in `pairing.server.ts` (mutual accept, one
  active pair per account, atomic claim) — Twofold's `pairWithFriend` is discarded.

## Risks and assumptions
- No production database is provisioned; verification runs against PGlite (real Postgres
  engine) with the real migrations.
- Android build uses the bundled SDK 35 and a locally downloaded Gradle 8.9; no emulator,
  so instrumented UI tests cannot run here. JVM unit tests + `assembleDebug` are the proof.
- Push notifications need FCM credentials (not provided): the send path is built and
  gated, delivery is not verified.
- Assumption: `authorize`/day boundaries use UTC dates, matching the existing check-in code.

## Phase 1: Dashboard signals vertical slice (web)
Goal: real table → real API → real UI for check-ins, tasks, dates, question.
- [ ] `migrations/0006_emigo_together.sql` with integrity triggers
- [ ] `src/lib/emigo/together.server.ts` scoped by the verified active pair
- [ ] `/api/v1/together` endpoints (GET state, POST check-in, tasks, dates, answer)
- [ ] `src/components/emigo/together-panel.tsx` + Twofold tokens in `src/styles.css`
- [ ] Pairing accept made atomic (single transaction/CTE) and membership-verified

Acceptance: a paired user sees the dashboard on Home, checks in and adds a task; a reload
shows both from the database; a third account and a former partner get 403 on the same API.

## Phase 2: Native Android dashboard
Goal: the same dashboard in Kotlin/Compose over `/api/v1/together`.
- [ ] Models + API client methods with typed errors
- [ ] Dashboard section on Home: presence, check-in, countdown, occasion, tasks, question, memories
- [ ] Haptic feedback on check-in/task completion; loading/empty/error states
- [ ] `assembleDebug` produces the debug APK; unit tests for date/countdown logic

Acceptance: `app-debug.apk` builds from the consolidated tree and the dashboard compiles
against the shared API contract used by the web app.

## Phase 3: Offline and background (next run)
Room cache for dashboard state, WorkManager daily check-in reminder, FCM push wiring.

## Phase 4: Shared creative features (later)
Drawing/handwritten notes, scheduled love letters, shared countdowns, mini-games.

## Phase 5: Widgets, themes, localization, hardening
Glance widgets for presence/next date, light/dark parity, translated strings, rate limits,
security review and expanded test matrix.
