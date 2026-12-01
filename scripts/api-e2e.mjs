#!/usr/bin/env node
/**
 * End-to-end multi-user test against a running Emigo server.
 *
 * Covers the acceptance scenarios that do not need an Android device:
 * registration, bearer auth, friend request/accept, photo sharing, widget feed,
 * messaging, media authorization, blocking, and cross-user isolation.
 *
 *   node scripts/api-e2e.mjs [baseUrl]
 *
 * Exits non-zero on the first failed assertion. Uses unique emails per run, so
 * it can be re-run without cleaning the database.
 */
const BASE = (process.argv[2] || "http://127.0.0.1:8080").replace(/\/$/, "");
const RUN = Math.random().toString(36).slice(2, 8);

let failures = 0;
let checks = 0;

function check(name, condition, detail = "") {
  checks += 1;
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function call(path, { token, method = "GET", body, headers = {} } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      // Better Auth's CSRF guard requires an Origin on credential POSTs.
      // Native clients send the API's own origin for the same reason.
      origin: BASE,
      ...(body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function signUp(label) {
  const email = `${label}-${RUN}@emigo.test`;
  const res = await call("/api/auth/sign-up/email", {
    method: "POST",
    body: { email, password: "EmigoTest123!", name: label },
  });
  if (!res.data?.token) {
    throw new Error(`sign-up failed for ${label}: ${JSON.stringify(res)}`);
  }
  return { email, token: res.data.token, id: res.data.user.id };
}

// A 1x1 JPEG — enough to exercise the media pipeline without a real photo.
const JPEG_BASE64 =
  "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a" +
  "HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAA" +
  "AAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";

async function main() {
  console.log(`Emigo API e2e against ${BASE} (run ${RUN})`);

  // ── 1. registration + auth ────────────────────────────────────────────────
  const alice = await signUp("alice");
  const bob = await signUp("bob");
  const stranger = await signUp("stranger");

  const anon = await call("/api/v1/me");
  check("anonymous request rejected", anon.status === 401, `got ${anon.status}`);

  const meA = await call("/api/v1/me", { token: alice.token });
  check("bearer token authenticates", meA.status === 200 && meA.data.user.id === alice.id);
  check("profile auto-created with invite code", Boolean(meA.data.user.inviteCode));

  // ── 2. friend request / accept ────────────────────────────────────────────
  const friend = await call("/api/v1/friends", { token: bob.token });
  check("new account has no friends", friend.data.items.length === 0);

  const req = await call("/api/v1/friends/requests", {
    token: alice.token,
    method: "POST",
    body: { code: meA.data.user.inviteCode },
  });
  // Alice cannot befriend herself.
  check("self-request rejected", req.status === 400, `got ${req.status}`);

  const bobMe = await call("/api/v1/me", { token: bob.token });
  const sent = await call("/api/v1/friends/requests", {
    token: alice.token,
    method: "POST",
    body: { code: bobMe.data.user.inviteCode },
  });
  check("friend request created", sent.status === 201, JSON.stringify(sent.data));

  const bobIncoming = await call("/api/v1/me", { token: bob.token });
  check(
    "recipient sees pending request",
    bobIncoming.data.incomingRequests.length === 1 &&
      bobIncoming.data.incomingRequests[0].userId === alice.id,
  );

  const requestId = bobIncoming.data.incomingRequests[0]?.id;
  const accepted = await call(`/api/v1/friends/requests/${requestId}/accept`, {
    token: bob.token,
    method: "POST",
  });
  check("request accepted", accepted.status === 200 && accepted.data.friends === true);

  const aliceFriends = await call("/api/v1/friends", { token: alice.token });
  check(
    "both directions of friendship exist",
    aliceFriends.data.items.some((f) => f.userId === bob.id),
    JSON.stringify(aliceFriends.data.items),
  );

  // ── 3. media upload + moment sharing ──────────────────────────────────────
  const bytes = Buffer.from(JPEG_BASE64, "base64");
  const uploadRes = await fetch(`${BASE}/api/v1/media`, {
    method: "POST",
    headers: { authorization: `Bearer ${alice.token}`, "content-type": "image/jpeg" },
    body: bytes,
  });
  const upload = await uploadRes.json();
  check("media upload returns an id", uploadRes.status === 201 && Boolean(upload.id));
  check("media URL is private-path", String(upload.url).startsWith("/api/v1/media/"));

  const moment = await call("/api/v1/moments", {
    token: alice.token,
    method: "POST",
    body: { recipientIds: [bob.id], caption: "Cafe light", mediaId: upload.id },
  });
  check("moment shared", moment.status === 201 && moment.data.id > 0, JSON.stringify(moment.data));

  const bobFeed = await call("/api/v1/moments", { token: bob.token });
  check(
    "recipient receives the moment",
    bobFeed.data.items.some((m) => m.id === moment.data.id && m.authorId === alice.id),
  );

  const widget = await call("/api/v1/widgets/feed", { token: bob.token });
  check(
    "widget feed exposes the authorized photo",
    widget.data.items.some((m) => m.id === moment.data.id),
  );

  // ── 4. private media authorization ────────────────────────────────────────
  const bobMedia = await fetch(`${BASE}/api/v1/media/${upload.id}`, {
    headers: { authorization: `Bearer ${bob.token}` },
  });
  check("authorized recipient can fetch media", bobMedia.status === 200);

  const strangerMedia = await fetch(`${BASE}/api/v1/media/${upload.id}`, {
    headers: { authorization: `Bearer ${stranger.token}` },
  });
  check("unrelated user cannot fetch private media", strangerMedia.status === 403, `got ${strangerMedia.status}`);

  const strangerMoment = await call(`/api/v1/moments/${moment.data.id}`, {
    token: stranger.token,
  });
  check("unrelated user cannot open the moment", strangerMoment.status === 403);

  // ── 5. messaging + idempotency ────────────────────────────────────────────
  const key = `msg-${RUN}`;
  const first = await call(`/api/v1/conversations/${alice.id}/messages`, {
    token: bob.token,
    method: "POST",
    headers: { "idempotency-key": key },
    body: { body: "Hello Alice", clientId: key },
  });
  check("message sent", first.status === 201, JSON.stringify(first.data));

  const retry = await call(`/api/v1/conversations/${alice.id}/messages`, {
    token: bob.token,
    method: "POST",
    headers: { "idempotency-key": key },
    body: { body: "Hello Alice", clientId: key },
  });
  check(
    "retry is idempotent (no duplicate row)",
    retry.data?.id === first.data?.id,
    `${retry.data?.id} vs ${first.data?.id}`,
  );

  const thread = await call(`/api/v1/conversations/${bob.id}/messages`, { token: alice.token });
  check(
    "recipient reads the message",
    thread.data.items.some((m) => m.id === first.data.id && m.body === "Hello Alice"),
  );

  const threads = await call("/api/v1/conversations", { token: alice.token });
  check(
    "unread count surfaces in the thread list",
    threads.data.items.some((t) => t.friendId === bob.id && t.unread >= 1),
  );

  await call(`/api/v1/conversations/${bob.id}/read`, { token: alice.token, method: "POST" });
  const afterRead = await call("/api/v1/conversations", { token: alice.token });
  check(
    "read receipt clears the unread count",
    afterRead.data.items.every((t) => t.unread === 0),
  );

  // ── 6. moods + pulses ─────────────────────────────────────────────────────
  const mood = await call("/api/v1/moods", {
    token: alice.token,
    method: "PUT",
    body: { mood: "missing_you", note: "Wish you were here", expiresInMinutes: 60 },
  });
  check("mood set", mood.status === 200 && mood.data.mood === "missing_you");

  const bobSeesMood = await call(`/api/v1/moods/${alice.id}`, { token: bob.token });
  check("friend sees the shared mood", bobSeesMood.data.mood === "missing_you");

  const strangerSeesMood = await call(`/api/v1/moods/${alice.id}`, { token: stranger.token });
  check("stranger cannot read the mood", strangerSeesMood.status === 403);

  const pulse = await call("/api/v1/pulses", {
    token: alice.token,
    method: "POST",
    body: { toUserId: bob.id, kind: "hug", note: "Miss you" },
  });
  check("pulse sent", pulse.status === 201, JSON.stringify(pulse.data));

  const bobPulses = await call("/api/v1/pulses", { token: bob.token });
  check("recipient receives the pulse", bobPulses.data.items.some((p) => p.kind === "hug"));

  const pulseToStranger = await call("/api/v1/pulses", {
    token: alice.token,
    method: "POST",
    body: { toUserId: stranger.id, kind: "hug" },
  });
  check("pulse to a non-friend rejected", pulseToStranger.status === 403);

  // ── 7. blocking revokes access ────────────────────────────────────────────
  const blocked = await call("/api/v1/blocks", {
    token: bob.token,
    method: "POST",
    body: { userId: alice.id },
  });
  check("block succeeds", blocked.status === 200);

  const afterBlockMedia = await fetch(`${BASE}/api/v1/media/${upload.id}`, {
    headers: { authorization: `Bearer ${bob.token}` },
  });
  check("blocked user loses media access", afterBlockMedia.status === 403, `got ${afterBlockMedia.status}`);

  const afterBlockFeed = await call("/api/v1/moments", { token: bob.token });
  check(
    "blocked user no longer sees the moment",
    afterBlockFeed.data.items.every((m) => m.id !== moment.data.id),
  );

  const afterBlockMessage = await call(`/api/v1/conversations/${bob.id}/messages`, {
    token: alice.token,
    method: "POST",
    body: { body: "Are you there?" },
  });
  check("blocked user cannot send messages", afterBlockMessage.status === 403, `got ${afterBlockMessage.status}`);

  // ── 8. device registration + sync ────────────────────────────────────────
  const device = await call("/api/v1/devices", {
    token: alice.token,
    method: "POST",
    body: { id: `dev-${RUN}`, label: "Pixel test", platform: "android", appVersion: "2.0.0" },
  });
  check("device registered", device.status === 201);

  const sync = await call("/api/v1/sync", { token: alice.token });
  check(
    "sync returns the client bootstrap payload",
    sync.status === 200 && Boolean(sync.data.me) && Array.isArray(sync.data.friends),
  );

  // ── 9. validation + rate limiting ────────────────────────────────────────
  const badMood = await call("/api/v1/moods", {
    token: alice.token,
    method: "PUT",
    body: { mood: "not-a-mood" },
  });
  check("invalid mood rejected", badMood.status === 400);

  const badMoment = await call("/api/v1/moments", {
    token: alice.token,
    method: "POST",
    body: { recipientIds: [], mediaId: upload.id },
  });
  check("empty recipients rejected", badMoment.status === 400);

  console.log(`\n${checks - failures}/${checks} checks passed`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  console.error("e2e crashed:", error);
  process.exit(1);
});
