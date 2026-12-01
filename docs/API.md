# Emigo API v1

Base URL: `/api/v1` · Machine-readable spec: `GET /api/v1/openapi.json`

The web app uses TanStack server functions; native clients use this REST surface.
Both run the same permission helpers, so they cannot disagree about access.

## Authentication

Emigo runs its own Better Auth instance. Native clients use the bearer plugin:

```http
POST /api/auth/sign-up/email
Content-Type: application/json
Origin: https://your-emigo-host

{"name":"Alice","email":"alice@example.com","password":"at-least-8-chars"}
```

Response:

```json
{ "token": "…session token…", "user": { "id": "…", "email": "…" } }
```

Use that token on every request:

```http
GET /api/v1/me
Authorization: Bearer …session token…
Origin: https://your-emigo-host
```

The `Origin` header is required by Better Auth's CSRF guard on credential
requests; the Android client sends its configured base URL. Store the token in the
platform keystore — never in plain preferences or logs.

`POST /api/auth/sign-out` ends the session. Sessions are shared with the web app,
so signing out on one device does not silently keep the other alive forever —
`DELETE /api/v1/devices/{id}` revokes a device record explicitly.

## Conventions

| Concern | Rule |
| --- | --- |
| Errors | `{"error":{"code":"…","message":"…"}}` with 400/401/403/404/409/413/415/429/500 |
| Pagination | `?limit=` (1–100, default 30) and `?before=<cursor>`; responses return `nextBefore` |
| Idempotency | Send `Idempotency-Key` on `POST` writes; retrying with the same key returns the first result |
| Caching | All JSON is `no-store`; media is `private, max-age=300` |
| Rate limiting | Per user per resource group, 240 requests/minute, plus 60 pulses/hour per pair |
| Timestamps | ISO-8601 UTC strings |

## Endpoints

### Identity

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness (no auth) |
| `GET` | `/me` | Profile, settings, unread counts, incoming requests |
| `PATCH` | `/profile` | Update display name, username, bio |
| `GET`/`PATCH` | `/settings` | Notification preferences |

### Connections

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/friends` | Accepted friends |
| `GET` | `/friends/requests` | Incoming and outgoing requests |
| `POST` | `/friends/requests` | `{code}` or `{username}` |
| `POST` | `/friends/requests/{id}/accept` | Accept |
| `POST` | `/friends/requests/{id}/decline` | Decline |
| `DELETE` | `/friends/{id}` | Remove friendship (both directions) |
| `GET`/`POST` | `/blocks` | List / add a block (removes friendship) |
| `DELETE` | `/blocks/{userId}` | Unblock |

### The two-person connection

One account can be paired with exactly one other account, and both sides have
to agree. Locked by the database (`pair_members` primary key) as well as by these
routes, so two concurrent accepts cannot produce a three-way pairing.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/pair` | `{link, invite, policy}` — active link, waiting request, live code |
| `POST` | `/pair/invite` | Mint a single-use code valid for 7 days |
| `POST` | `/pair/requests` | `{code}` → pending request the *other* person must accept |
| `POST` | `/pair/{id}/accept` | Recipient accepts (creates the pairing + the friendship both clients need) |
| `POST` | `/pair/{id}/decline` | Recipient declines |
| `POST` | `/pair/{id}/cancel` | Requester withdraws a request |
| `PATCH` | `/pair` | `{nickname?, relationshipName?, startedOn?}` |
| `DELETE` | `/pair` | Disconnect; the response repeats the data-retention policy |

`GET /pair` returns:

```json
{
  "link": {
    "id": 4,
    "direction": "active",
    "since": "2024-02-14",
    "daysTogether": 1021,
    "relationshipName": "Our little world",
    "partner": {
      "userId": "…", "displayName": "Sam", "username": "sam",
      "nickname": "Sunshine", "nicknameForMe": "Bug",
      "mood": "missing_you", "moodNote": "Two more weeks"
    },
    "createdAt": "2026-11-30T18:02:11.000Z"
  },
  "invite": null,
  "policy": "Disconnecting frees both of you to pair with someone else. …"
}
```

`direction` is `active`, `incoming` (they asked you), or `outgoing` (waiting).
`link` is `null` when there is no pairing and no request. Redeeming a code does
not connect anyone by itself; the request has to be accepted by its recipient.

Disconnecting frees both accounts, clears the relationship name and nicknames,
sets `policy` in the response, and removes the friendship — so private media,
moods and moments the ex-partner could see stop resolving (403). Each person's
own data stays theirs.

### Conversations

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/conversations` | Threads with last message + unread count |
| `GET` | `/conversations/{id}/messages` | Page of messages |
| `POST` | `/conversations/{id}/messages` | Send `{body, mediaId?, clientId?, replyTo?}` |
| `POST` | `/conversations/{id}/read` | Mark the thread read |

### Moments and media

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/moments` | Feed the caller may see |
| `POST` | `/moments` | `{recipientIds, caption?, mediaId?, imageData?}` |
| `GET` | `/moments/{id}` | One moment (authorization enforced) |
| `DELETE` | `/moments/{id}` | Delete your own moment |
| `POST` | `/moments/{id}/reactions` | React |
| `POST` | `/media` | Upload JPEG/PNG bytes (`Content-Type: image/jpeg`) |
| `GET` | `/media/{id}` | Fetch bytes you are authorized to see |

`POST /media` returns `{id, url, mime, byteSize}`. Prefer it over inline
`imageData`: uploads are stored outside Postgres.

### Emotional features

| Method | Path | Purpose |
| --- | --- | --- |
| `PUT` | `/moods` | `{mood, note?, expiresInMinutes?, audience?}`; `mood:"clear"` removes it |
| `GET` | `/moods` | Your mood |
| `GET` | `/moods/{userId}` | A friend's shared mood |
| `POST` | `/pulses` | `{toUserId, kind, note?}` — `hug`, `kiss`, `heartbeat`, `tap`, `thinking_of_you`, `good_morning`, `good_night`, `missing_you`, `hold_hands`, `flower` |
| `GET` | `/pulses?since=` | Incoming interactions after a cursor |

### Devices and sync

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/devices` | Registered devices |
| `POST` | `/devices` | Register/refresh this device, optionally with a push token |
| `DELETE` | `/devices/{id}` | Revoke |
| `GET` | `/widgets/feed?friendId=&limit=` | Latest authorized photos for home-screen widgets |
| `GET` | `/sync?since=` | One-call bootstrap: me, friends, threads, moments, pulses, pair, widget feed |

`/sync` is what the Android app calls on launch and every 20 seconds: one round
trip instead of six, and the response is already filtered by permission.

## Example: share a photo from a script

```bash
BASE=http://localhost:8080
TOKEN=$(curl -s -X POST "$BASE/api/auth/sign-in/email" \
  -H "content-type: application/json" -H "origin: $BASE" \
  -d '{"email":"alice@example.com","password":"at-least-8-chars"}' | jq -r .token)

MEDIA=$(curl -s -X POST "$BASE/api/v1/media" \
  -H "authorization: Bearer $TOKEN" -H "content-type: image/jpeg" \
  --data-binary @photo.jpg | jq -r .id)

curl -s -X POST "$BASE/api/v1/moments" \
  -H "authorization: Bearer $TOKEN" -H "content-type: application/json" \
  -d "{\"recipientIds\":[\"<friend-user-id>\"],\"caption\":\"Cafe light\",\"mediaId\":\"$MEDIA\"}"
```

## Error codes

`unauthorized`, `forbidden`, `not_found`, `invalid`, `invalid_json`, `too_large`,
`unsupported`, `already_friends`, `already_handled`, `username_taken`,
`already_paired`, `incoming_exists`, `pending_exists`, `expired`, `rate_limited`,
`internal`.
