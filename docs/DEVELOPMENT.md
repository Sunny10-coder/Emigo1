# Local development

Everything here runs without cloud accounts. Nothing in this repository needs a
paid service, and no production hosting is provisioned.

## 1. Web + backend

```bash
npm ci
npm run dev                 # http://localhost:8080
```

With no `DATABASE_URL`, the server starts PGlite (Postgres compiled to WASM) in
process and applies every file in `migrations/` on first query. Data is lost when
the process restarts; that is intentional for preview work.

To use a real Postgres (survives restarts):

```bash
docker compose up -d postgres
export DATABASE_URL="postgres://emigo:emigo@localhost:5432/emigo"
export BETTER_AUTH_SECRET="$(openssl rand -hex 32)"
npm run build          # includes db:migrate
npm run dev
```

`npm run db:migrate` runs the same migrations against `DATABASE_URL`. Migrations
are separate from compilation and are applied in filename order, each in its own
transaction, tracked in `_migrations`.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | no | Postgres connection. Unset → PGlite. |
| `BETTER_AUTH_SECRET` | production | Session signing key. Preview generates an ephemeral one. |
| `BETTER_AUTH_URL` | production | Public origin for auth callbacks. |
| `MEDIA_DRIVER` | no | `local` (default) or `s3`. |
| `MEDIA_S3_*` | only for S3 | Bucket, region, endpoint, credentials — see `.env.example`. |
| `GROK_AUTH_*` | platform | Injected by the hosting platform for Google/X sign-in. |

Never commit a real `.env`. `.env.example` documents the shape only.

## 2. Two-user testing without Android

The fastest way to prove real multi-user behaviour is the API test:

```bash
npm run dev &
npm run test:api
```

It creates two throwaway accounts through the real sign-up endpoint and exercises
requests, accept, photo share, media authorization, messaging, moods, pulses,
blocking and sync. 36 assertions, all against your running server.

To try it by hand: open two browser profiles, register two accounts, exchange
invite codes from **Friends**, and share a photo.

## 3. Android

Requirements: JDK 17, Android SDK platform 35 + build-tools 35.

```bash
cd android
gradle :app:assembleDebug     # or ./gradlew once a wrapper is generated
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

`local.properties` is git-ignored; export `ANDROID_HOME` or create the file:

```properties
sdk.dir=/path/to/Android/Sdk
```

### Pointing the app at your server

- **Emulator:** the default `http://10.0.2.2:8080` already targets your machine.
- **Physical phone:** put the phone on the same Wi-Fi and enter
  `http://<your-lan-ip>:8080` in the **Server address** field on the sign-in
  screen. Also add that IP to
  `android/app/src/main/res/xml/network_security_config.xml`, because cleartext
  HTTP is refused for unknown hosts by design.

Sign in with an account you created in the web app — it is the same account and
the same data.

## 4. What still needs external credentials (not required today)

| Credential | Needed for | Status |
| --- | --- | --- |
| Google / X OAuth client | federated sign-in | platform-provided; local email+password works without it |
| SMTP or transactional email key | verification, password reset | not configured; those flows are not built |
| Firebase project + `google-services.json` | push notifications, instant widget refresh | tables ready, client wiring not built |
| TURN server credentials | WebRTC calls behind strict NAT | calls not built |
| S3 bucket + keys | production media storage | interface ready, driver intentionally explicit-fail |
| Signing keystore | Play Store release | not created (build uses the debug key) |

## 5. Useful commands

```bash
npm run typecheck     # strict TS
npm test              # unit tests
npm run test:api      # end-to-end API (server must be running)
npm run build         # production build + migration dry run
npm run lint
```

Android:

```bash
cd android && gradle :app:assembleDebug     # debug APK
cd android && gradle :app:bundleRelease     # AAB (needs a real signing config)
```

The release build currently reuses the debug signing key. Replace
`signingConfig` in `android/app/build.gradle.kts` with your own keystore before
publishing anywhere.
