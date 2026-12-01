# Emigo

**Stay close, wherever you are.**

A private social app for the few people who matter — partners, friends and family.
One account works in the web app and the native Android app, against one backend.

---

## What changed in this build

The Android app used to keep everything in a local JSON file: fake contacts,
locally generated replies, and no way for two people to reach each other. It now
talks to the same backend as the web app:

- **One backend, one database.** Profile, friendships, messages, photos, moods
  and pulses live in PostgreSQL (PGlite locally). Both clients read the same rows.
- **One account.** Better Auth sessions, with the bearer plugin enabled so the
  native app authenticates with a session token stored in the Android Keystore.
- **A real REST API** at `/api/v1` (documented, versioned, OpenAPI at
  `/api/v1/openapi.json`), sharing the web app's permission helpers instead of
  re-implementing them.
- **Private media outside Postgres.** Uploads go through a media store
  abstraction (`local` now, S3-ready), and every fetch re-checks that you are
  still a friend, still a recipient, and not blocked.
- **Simulated behaviour removed** from production paths: no fake circles, no
  invented replies, no auto-answered polls.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the design and
[`docs/FEATURE-MATRIX.md`](docs/FEATURE-MATRIX.md) for exactly what is built,
tested, and still missing.

## Run it locally

Requirements: Node 22+, npm.

```bash
npm ci
npm run dev          # http://localhost:8080
```

No configuration is needed: with no `DATABASE_URL` the server runs PGlite
(embedded Postgres) and applies every migration in `migrations/` on boot.

To use a real Postgres instead (Docker Compose included):

```bash
docker compose up -d postgres
export DATABASE_URL=postgres://emigo:emigo@localhost:5432/emigo
export BETTER_AUTH_SECRET="$(openssl rand -hex 32)"
npm run build && npm run dev
```

See [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) for the full local setup,
including how to reach the server from the Android emulator and a physical phone.

## Try it with two people

1. Create two accounts (two browsers, or one private window).
2. Copy an invite code from **Friends → Add** and send a request. Accept it on
   the other account.
3. On account A, share a photo from the camera to account B.
4. Account B sees it on Home, on the Moments card, and in the widget preview.
5. Unfriend or block, and B immediately loses access — including already-cached
   widget photos.

## Android

The app is native Kotlin + Jetpack Compose (not a WebView). It signs in to the
server, caches what it is allowed to see, and drives a real `AppWidget` from the
synced photos.

```bash
cd android
./gradlew :app:assembleDebug     # after generating the wrapper, see below
# or, with a local Gradle install:
gradle :app:assembleDebug
```

A JDK 17 and the Android SDK (platform 35, build-tools 35) are required. Point
`ANDROID_HOME` at your SDK — `local.properties` is deliberately not committed.

The debug APK lands in `android/app/build/outputs/apk/debug/app-debug.apk`.

The default server is [Emigo staging](https://emigo-staging.sabithsalim22.workers.dev).
Use **Server address** on the sign-in screen to select another HTTPS deployment.
For local development from an emulator, enter `http://10.0.2.2:8080` in a debug
build.

See [the development guide](docs/DEVELOPMENT.md#4-cloudflare-staging) for the
Cloudflare build, local D1 and R2 testing, and staging deployment.

## Tests

```bash
npm run typecheck        # TypeScript, strict
npm run build            # production build + migration check
npm test                 # unit tests (privacy rules, naming, auth invariants, …)
npm run test:api         # end-to-end multi-user API test (server must be running)
```

`npm run test:api` creates two throwaway accounts and walks the real acceptance
flow: register → friend request → accept → upload photo → share → recipient feed
→ widget feed → private-media authorization → messaging with idempotent retry →
moods → pulses → block revokes access → device registration → sync payload.

Android verification happened through `gradle :app:assembleDebug` (compiles and
packages an APK). No emulator or physical device was available in this
environment — see the feature matrix for what that leaves unverified.

## Repository layout

```
src/routes/api/v1/$.ts      REST API entry point
src/lib/api/v1/             router, auth/rate-limit/idempotency, OpenAPI
src/lib/emigo/              domain logic shared by web + API
src/lib/media/              media store abstraction (local / S3)
migrations/                 PostgreSQL schema, applied in order
android/                    native Kotlin app
docs/                       architecture, API, development, feature matrix
```

## Privacy posture

Profiles are not discoverable unless the account opts in. Moods, availability and
widget sharing are opt-in, visible to the person sharing them, and revocable.
Blocking removes friendship, stops delivery, and invalidates cached media access.
The app never asks for contacts, location, or background device access.
