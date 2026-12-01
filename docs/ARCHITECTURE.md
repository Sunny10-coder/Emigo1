# Emigo architecture

Emigo is one product with two clients — a web app and a native Android app — talking
to **one backend** and **one database**. That is the central correction in this
work: before it, the Android app kept its own JSON state on the phone, so two
"users" could never actually reach each other and every incoming message or reply
was simulated locally.

```
┌──────────────────────┐        ┌──────────────────────┐
│  Web (React/TS)      │        │  Android (Kotlin)    │
│  TanStack Start      │        │  Jetpack Compose     │
│  cookie session      │        │  OkHttp + Keystore   │
└──────────┬───────────┘        └──────────┬───────────┘
           │ createServerFn (RPC)          │ REST /api/v1
           │ cookies                       │ Bearer session token
           └───────────────┬───────────────┘
                           ▼
              ┌────────────────────────────┐
              │ Better Auth  /api/auth/*   │  sessions, email+password,
              │ (bearer plugin enabled)    │  Google/X federation
              └────────────┬───────────────┘
                           ▼
              ┌────────────────────────────┐
              │ Shared access layer        │  src/lib/emigo/shared.server.ts
              │ friendship / block checks  │
              └────────────┬───────────────┘
                           ▼
              ┌────────────────────────────┐
              │ PostgreSQL (or PGlite)     │  migrations/*.sql
              │ media metadata only        │
              └────────────┬───────────────┘
                           ▼
              ┌────────────────────────────┐
              │ Media store abstraction    │  local disk (dev) / S3 (prod)
              └────────────────────────────┘
```

## Why two transports, one implementation

The web client already used TanStack Start *server functions* — an RPC encoding
that a native HTTP client cannot speak. Adding a REST surface was unavoidable,
but duplicating the business rules was not. Both transports now call the same
helpers in `src/lib/emigo/shared.server.ts`:

- `relation()` — friendship + block state for a pair of users
- `assertFriends()` — the single gate for anything shared
- `ensureProfile()` — lazily create a profile row on first touch
- `notify()` — notification fan-out that respects `user_settings.notifications`

## Authentication on native

Better Auth is configured with its `bearer()` plugin, so the same session table
serves both clients:

1. Android `POST /api/auth/sign-up/email` or `/sign-in/email`.
2. The response's `token` is written to `EncryptedSharedPreferences` (Android
   Keystore master key) by `Session`, never to plain prefs unless the Keystore is
   unavailable.
3. Every API call sends `Authorization: Bearer <token>`.
4. `resolveUser()` verifies it with `auth.api.getSession` on the server. A client
   can never name its own user id — a request body id is only ever a *target*,
   and every target is re-checked against friendship/block rules.

Because Better Auth's CSRF guard requires an `Origin` on credential requests, the
native client sends its own base URL as `Origin`. That value is derived from the
configured server address, not hard-coded.

## Data flow for a photo

1. Camera/gallery produces a JPEG on the device.
2. `POST /api/v1/media` uploads raw bytes. The server sniffs the magic number
   (JPEG/PNG only), writes the file through the media store, and records
   metadata in `media_objects`. **Bytes never enter Postgres.**
3. `POST /api/v1/moments` links that media id to chosen recipients.
4. Each recipient's `GET /api/v1/widgets/feed` returns only moments where they
   are a recipient, still a friend, and not blocked — the same rule the web app
   applies via `canSeeSharedMoment()`.
5. The widget photo is cached to app-private storage so the home-screen widget
   can render without network; it is deleted on sign-out, unfriend or block.

## Offline behaviour (as built)

The Android store keeps a JSON snapshot (`filesDir/emigo/state.json`) of the last
synced profile, friends, moments and recent messages, plus the downloaded photos.
Launching offline shows that snapshot. Sending a message writes it locally first
with a client-generated id, then posts it with that id as the idempotency key, so
a retry cannot create a duplicate. Foreground sync runs every 20 seconds.

This is an offline *cache*, not a full Room-backed offline store — see the
feature matrix for the gap.

## Threat model notes

- Every API route resolves the caller from the verified session.
- Media fetches re-verify friendship *and* that no block exists, at read time.
- Rate limiting is process-local (per user + route). Multi-instance deployments
  need a shared limiter — documented as a deployment task.
- `security_events` records actions (share, block, denied media access) with no
  message contents.
- Private responses are `no-store`; media is `private, max-age=300`.
