# Local development

Local development runs without a cloud account. Cloudflare staging uses the
existing Emigo D1 database and private R2 bucket.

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
| `MEDIA_DRIVER` | no | `local` for Node development. Workers always use the private R2 binding. |
| `MEDIA_S3_*` | only for S3 | Bucket, region, endpoint, credentials — see `.env.example`. |
| `GROK_AUTH_*` | platform | Injected by the hosting platform for Google/X sign-in. |

Never commit a real `.env`. `.env.example` documents the shape only.

## 2. Two-user testing without Android

The fastest way to prove real multi-user behaviour is the API test:

```bash
npm run dev &
npm run test:api
```

It creates throwaway accounts through the real sign-up endpoint and exercises
pairing, photo sharing, media authorization, messaging, blocking and revocation.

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

- **Staging:** the default is `https://emigo-staging.sabithsalim22.workers.dev`.
- **Emulator:** enter `http://10.0.2.2:8080` in **Server address** on the sign-in
  screen in a debug build to use the local Node server.
- **Other deployments:** enter the HTTPS origin in **Server address**. Changing
  the origin clears the previous session.

Sign in with an account you created in the web app — it is the same account and
the same data.

## 4. Cloudflare staging

The Worker build uses the existing `wrangler.jsonc`. It binds D1 as `DB` and
R2 as `MEDIA`. The bucket has no public URL. Cloudflare staging uses email and
password sign-in. Password reset and email verification are unavailable there.

Build and test using locally simulated D1 and R2:

```bash
npm ci
npm run typecheck
npm run build:cloudflare
npx wrangler d1 migrations apply emigo-staging --local --config wrangler.jsonc
```

For the local Worker only, save a random `BETTER_AUTH_SECRET` of at least 32
characters and `BETTER_AUTH_URL=http://127.0.0.1:8787` in the ignored
`dist/server/.dev.vars` file after each build. Then start the built Worker and
run acceptance tests in a second terminal:

```bash
npx wrangler dev --config dist/server/wrangler.json --persist-to .wrangler/state
npm run test:api -- http://127.0.0.1:8787
```

For an authorized staging deployment, confirm that Wrangler is signed into the
account named in `wrangler.jsonc`, run `npx wrangler d1 migrations apply
emigo-staging --remote --config wrangler.jsonc`, and deploy with
`npm run deploy:cloudflare`. For the first deployment pass
`-- --secrets-file <path-to-private-json>` to that script. Keep the staging
`BETTER_AUTH_SECRET` stable across deployments and out of source control.
Run the API suite against the HTTPS origin after deployment.

## 5. External credentials

| Credential | Needed for | Status |
| --- | --- | --- |
| Google / X OAuth client | Grok federated sign-in | platform-provided on Grok deployments |
| SMTP or transactional email key | verification, password reset | not configured; those flows are not built |
| Firebase project + `google-services.json` | push notifications, instant widget refresh | tables ready, client wiring not built |
| TURN server credentials | WebRTC calls behind strict NAT | calls not built |
| Signing keystore | Play Store release | not created (build uses the debug key) |

## 6. Useful commands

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
