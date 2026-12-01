# Emigo feature matrix

Status vocabulary, used strictly:

| Status | Meaning |
| --- | --- |
| **Implemented** | Code exists and is exercised |
| **Integrated** | Both clients and the backend agree on it |
| **Locally tested** | Verified in this environment against a running server |
| **Compiled** | Builds, but was never executed |
| **Emulator tested** | Run on an Android emulator |
| **Physical-device tested** | Run on real hardware |
| **Awaiting credentials** | Blocked on an external account |
| **Not built** | No working implementation |

Reality of this environment: no Android emulator or device was available, and no
KVM. Everything Android below is therefore at best **Compiled**. The APK was
produced by `gradle :app:assembleDebug`.

## Platform

| Area | Status | Notes |
| --- | --- | --- |
| Web app (React + TanStack Start) | Locally tested | Builds; renders desktop + mobile with a clean console |
| Production web build | Locally tested | `npm run build` incl. migration check |
| PostgreSQL schema + migrations | Locally tested | 5 migrations, applied on boot against PGlite |
| PGlite development database | Locally tested | Default when `DATABASE_URL` is unset |
| Native Android app (Compose) | Compiled | APK builds; never launched |
| Android → shared backend | Compiled | OkHttp client, bearer session, `/api/v1/sync` |
| Keystore-backed session storage | Compiled | `EncryptedSharedPreferences` with fallback |
| Versioned REST API | Locally tested | 63/63 end-to-end checks |
| OpenAPI document | Locally tested | Served at `/api/v1/openapi.json` |
| Media store abstraction (local) | Locally tested | Bytes on disk, metadata in Postgres |
| Media store (S3) | Not built | Interface + clear config error only |
| Docker Compose (Postgres) | Not tested | Provided, never started here |
| GitHub Actions | Not built | No workflow added |

## Accounts and identity

| Feature | Status | Notes |
| --- | --- | --- |
| Email + password registration | Locally tested | Better Auth |
| Email + password login | Locally tested | Returns session token for native |
| Session across web + Android | Integrated | Same Better Auth session table |
| Google / X sign-in | Awaiting credentials | Wired to the platform auth broker; no credentials here |
| Email verification | Awaiting credentials | No mail transport configured |
| Password reset | Not built | Needs a mail adapter |
| Sign out | Compiled (Android) / tested (web) | Clears token + cache |
| Sign out of all devices | Not built | Device rows can be revoked individually |
| Account deletion | Not built | Only the request is audited |
| Data export | Compiled (Android) | Local JSON export; server export not built |
| Biometric lock / PIN | Not built | |

## Connections and sharing

| Feature | Status | Notes |
| --- | --- | --- |
| Friend request by code/username | Locally tested | Mutual consent required |
| Accept / decline | Locally tested | Creates friendship both directions |
| Unfriend | Locally tested | Removes both directions |
| Block / unblock | Locally tested | Revokes messaging, feed and media |
| Search / discovery | Partially | Username/invite lookup; no directory browsing |
| 1:1 messaging | Locally tested (API) / Compiled (Android) | Idempotent sends |
| Read receipts | Locally tested | Optional at the notification level |
| Typing indicators | Not built | Table exists, no API/UI |
| Group messaging | Not built | Schema is 1:1 |
| Photo sharing to chosen people | Locally tested | Recipient list enforced at read time |
| Private media authorization | Locally tested | Stranger → 403; block → 403 |
| One-time / expiring media | Not built | |
| Voice / video messages | Not built | |
| Message edit / delete / pin / forward | Not built | |
| Reactions to moments | Locally tested (API) | |
| Reaction UI in Android | Compiled | Local optimistic toggle only |

## Emotional features

| Feature | Status | Notes |
| --- | --- | --- |
| Moods (set, expire, clear) | Locally tested (API) | Private history recorded |
| Mood visible to friends only | Locally tested | Stranger → 403 |
| Mood UI (Android) | Compiled | `Screen.Mood`: 12 moods, optional note, 1h/8h/1d expiry, clear, friends' current moods |
| Mood shortcut on Home | Compiled | Mood strip in the header opens the mood screen |
| Partner presence on Home | Compiled | Partner card: name they chose, days together, shared mood |
| Pulses (hug, tap, heartbeat, …) | Locally tested (API) | 10 kinds, 60/hour per pair |
| Pulse UI (Android) | Compiled | `Screen.Pulses`: friend picker, 10 kinds, note, received list |
| Pulse haptics on Android | Not built | |
| Love notes / scheduled letters | Not built | Tables exist, no scheduler |
| Countdowns | Not built | Table exists |
| Pairing code (single use, 7 days) | Locally tested | Server-generated, hashed in transit only |
| Mutual partner acceptance | Locally tested | Redeeming a code creates a *pending* request; only the recipient can accept |
| One partner per account | Locally tested | `pair_members.user_id` primary key enforces it in the database |
| Third participant rejected | Locally tested | Third account gets 409/404; pairing never forms |
| Concurrent pairing safety | Locally tested (API) | Atomic `pair_members` insert; the losing accept rolls back and gets 409 |
| Partner nicknames / relationship name | Locally tested | Per-side nickname, shared name, custom start date |
| Voluntary disconnection | Locally tested | Frees both accounts, clears shared details, revokes media (403) |
| Pairing UI (Android) | Compiled | `Screen.Pair`: invite, code entry, accept/decline, rename, disconnect |
| Pairing UI (web) | Locally tested (SSR) | `/pair` view via Settings → Connection and the home card |
| Shared drawing / games | Not built | Web P2P helper library exists, unused here |

## Android specifics

| Feature | Status | Notes |
| --- | --- | --- |
| Compose UI (home, moments, memories, chat, settings) | Compiled | Pre-existing screens |
| Camera capture + gallery import | Compiled | EXIF-corrected, downscaled |
| Notification channels + deep links | Compiled | |
| Home-screen photo widget | Compiled | AppWidget + RemoteViews |
| Widget fed by synced photos | Compiled | Downloads authorized media to app storage |
| Additional widgets (mood, countdown, battery, clock, combined) | Not built | Only the photo widget exists |
| Widget configuration screen | Compiled | Friend selection, fit, labels |
| Offline cache | Compiled | JSON snapshot + media files |
| Offline send + retry | Compiled | Client id = idempotency key |
| Room database | Not built | JSON cache used instead |
| WorkManager background sync | Not built | Foreground 20-second poll instead |
| Firebase Cloud Messaging | Awaiting credentials | Device/token tables ready; no FCM wiring |
| WebRTC calls | Not built | Needs TURN for production |

## Product polish

| Area | Status |
| --- | --- |
| Visual redesign / new design system | Not built (preserved existing identity) |
| Ambient themes (Ember, Moonlight, …) | Not built (existing light/dark only) |
| Internationalisation (en/ml/ta/hi) | Not built |
| Accessibility pass | Not built |
| Reduced motion | Not built |

## Acceptance scenarios

| Scenario | Result |
| --- | --- |
| Two users register | ✅ local test |
| Both authenticate against the same backend | ✅ local test |
| A sends a friend request, B accepts | ✅ local test |
| A captures and sends a photo; B receives it | ✅ API; Android path compiled |
| B's native widget shows the photo | ⛔ compiled only — no device |
| Both exchange messages | ✅ API |
| Both exchange voice messages | ⛔ not built |
| Mutually accepted partner connection | ✅ local test (API) |
| Third participant cannot join a pairing | ✅ local test |
| Disconnection revokes shared media | ✅ local test |
| Shared countdown displayed | ⛔ not built |
| Mood synchronises between clients | ✅ API; Android screen compiled, not executed |
| Virtual interaction reaches recipient | ✅ API; Android pulse screen compiled, not executed |
| Shared drawing | ⛔ not built |
| Multiplayer game | ⛔ not built |
| Scheduled letter becomes available | ⛔ not built |
| Offline message syncs after reconnect | ⛔ client logic compiled, not executed |
| Backend restart keeps data | ✅ PGlite in-process; Postgres persists |
| Unauthorized user cannot fetch private media | ✅ local test |
| Blocking prevents messaging and media | ✅ local test |
| Widget cache safe after revocation | ⛔ compiled only |
| Account recovery via dev email adapter | ⛔ not built |
| Account deletion follows retention policy | ⛔ not built |
| Android and web show consistent data | ✅ same tables; Android mapping compiled |
| Android app builds | ✅ APK produced |
| Web app builds | ✅ |
| Backend builds | ✅ |

## What to do next, in order

1. Run the APK on an emulator/device; fix whatever only appears at runtime. The
   pairing screen and the home partner card are compiled but never executed, so
   they have not been visually reviewed.
2. Replace the JSON cache with Room + WorkManager so background sync survives
   process death.
3. Run the mood and pulse screens on a device against the shared backend — they
   are compiled but never executed, so runtime layout and network behaviour are
   unverified.
4. Add countdowns and the scheduled-letter worker.
5. Wire FCM (needs a Firebase project) for widget refresh without polling.
6. Add TURN credentials before shipping WebRTC calls.
7. Mail adapter for verification and password reset.
