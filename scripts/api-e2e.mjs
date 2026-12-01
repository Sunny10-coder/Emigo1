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
const RUN = crypto.randomUUID().slice(0, 12);
const PASSWORD = `Emigo-${crypto.randomUUID()}`;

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

function exactlyOnce(results, success, rejected) {
  return results.filter(({ status }) => status === success).length === 1 &&
    results.filter(({ status }) => status === rejected).length === 1;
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
  return { status: res.status, data, headers: res.headers };
}

async function signUp(label) {
  const email = `${label}-${RUN}@emigo.test`;
  const res = await call("/api/auth/sign-up/email", {
    method: "POST",
    body: { email, password: PASSWORD, name: label },
  });
  if (!res.data?.token) {
    throw new Error(`sign-up failed for ${label}: ${JSON.stringify(res)}`);
  }
  const cookie = res.headers.getSetCookie()
    .find((value) => value.startsWith("__Host-grok-auth.session_token="))?.split(";")[0];
  return { email, token: res.data.token, id: res.data.user.id, cookie };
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
  const webSession = await call("/api/v1/me", { headers: { cookie: alice.cookie ?? "" } });
  check("web session cookie authenticates", webSession.status === 200 && webSession.data?.user?.id === alice.id);
  const wrongOrigin = await call("/api/auth/sign-in/email", {
    method: "POST",
    body: { email: alice.email, password: PASSWORD },
    headers: { origin: "https://emigo.invalid" },
  });
  check("credential request from another origin rejected", wrongOrigin.status === 403);
  const crossOriginWrite = await call("/api/v1/moods", {
    method: "POST",
    headers: { origin: "https://emigo.invalid", cookie: alice.cookie ?? "" },
    body: { mood: "happy" },
  });
  check("signed-in browser cannot write from another origin", crossOriginWrite.status === 403);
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

  // ── 8b. the two-person connection ─────────────────────────────────────────
  const carol = await signUp("carol");
  const dave = await signUp("dave");
  const eve = await signUp("eve");

  const emptyPair = await call("/api/v1/pair", { token: carol.token });
  check(
    "new account has no pairing",
    emptyPair.status === 200 && emptyPair.data.link === null,
    JSON.stringify(emptyPair.data),
  );

  const invite = await call("/api/v1/pair/invite", { token: carol.token, method: "POST" });
  check(
    "pairing code minted",
    invite.status === 201 && typeof invite.data.code === "string" && invite.data.code.length >= 6,
    JSON.stringify(invite.data),
  );
  check("pairing code has a deep link", String(invite.data.link).startsWith("emigo://pair"));

  const ownCode = await call("/api/v1/pair/requests", {
    token: carol.token,
    method: "POST",
    body: { code: invite.data.code },
  });
  check("own pairing code rejected", ownCode.status === 400, `got ${ownCode.status}`);

  const request = await call("/api/v1/pair/requests", {
    token: dave.token,
    method: "POST",
    body: { code: invite.data.code },
  });
  check("pairing request created", request.status === 201, JSON.stringify(request.data));

  const reuse = await call("/api/v1/pair/requests", {
    token: eve.token,
    method: "POST",
    body: { code: invite.data.code },
  });
  check("pairing code is single use", reuse.status === 404, `got ${reuse.status}`);

  const carolPending = await call("/api/v1/pair", { token: carol.token });
  check(
    "recipient sees an incoming request",
    carolPending.data.link?.direction === "incoming" &&
      carolPending.data.link?.partner.userId === dave.id,
  );
  const linkId = carolPending.data.link?.id;

  const davePair = await call("/api/v1/pair", { token: dave.token });
  check("requester sees a waiting request", davePair.data.link?.direction === "outgoing");

  const selfAccept = await call(`/api/v1/pair/${linkId}/accept`, {
    token: dave.token,
    method: "POST",
  });
  check("requester cannot accept their own request", selfAccept.status === 404, `got ${selfAccept.status}`);

  const thirdPartyAccept = await call(`/api/v1/pair/${linkId}/accept`, {
    token: eve.token,
    method: "POST",
  });
  check("third party cannot accept", thirdPartyAccept.status === 404, `got ${thirdPartyAccept.status}`);

  const concurrentAccepts = await Promise.all(Array.from({ length: 2 }, () =>
    call(`/api/v1/pair/${linkId}/accept`, { token: carol.token, method: "POST" }),
  ));
  check("one concurrent accept succeeds", exactlyOnce(concurrentAccepts, 200, 409),
    JSON.stringify(concurrentAccepts.map((result) => result.status)));

  const carolPair = await call("/api/v1/pair", { token: carol.token });
  check(
    "both sides become active",
    carolPair.data.link?.direction === "active" && carolPair.data.link?.partner.userId === dave.id,
  );
  check("days together starts at zero", carolPair.data.link?.daysTogether === 0);

  const secondInvite = await call("/api/v1/pair/invite", { token: carol.token, method: "POST" });
  check("paired account cannot mint another code", secondInvite.status === 409, `got ${secondInvite.status}`);

  const eveInvite = await call("/api/v1/pair/invite", { token: eve.token, method: "POST" });
  const thirdWheel = await call("/api/v1/pair/requests", {
    token: dave.token,
    method: "POST",
    body: { code: eveInvite.data.code },
  });
  check("third participant rejected", thirdWheel.status === 409, `got ${thirdWheel.status}`);

  const carolFriends = await call("/api/v1/friends", { token: carol.token });
  check(
    "pairing implies the connection both clients need",
    carolFriends.data.items.some((f) => f.userId === dave.id),
  );

  const renamed = await call("/api/v1/pair", {
    token: carol.token,
    method: "PATCH",
    body: { nickname: "Sunshine", relationshipName: "Our little world", startedOn: "2024-02-14" },
  });
  check(
    "nickname and relationship name saved",
    renamed.data.link?.partner.nickname === "Sunshine" &&
      renamed.data.link?.relationshipName === "Our little world",
    JSON.stringify(renamed.data.link),
  );
  check("days together follows the start date", renamed.data.link?.daysTogether > 0);

  const daveView = await call("/api/v1/pair", { token: dave.token });
  check(
    "the other side sees their name for me",
    daveView.data.link?.partner.nicknameForMe === "Sunshine",
    JSON.stringify(daveView.data.link),
  );

  const futureDate = await call("/api/v1/pair", {
    token: carol.token,
    method: "PATCH",
    body: { startedOn: "2999-01-01" },
  });
  check("future start date rejected", futureDate.status === 400, `got ${futureDate.status}`);

  // ── 8c. the shared dashboard (Together) ──────────────────────────────────
  const together = await call("/api/v1/together", { token: carol.token });
  check(
    "dashboard loads for the paired user",
    together.status === 200 && together.data.partner?.userId === dave.id,
    JSON.stringify(together.data),
  );
  check(
    "dashboard reports days together and today's question",
    together.data.daysTogether > 0 &&
      typeof together.data.question?.prompt === "string" &&
      together.data.question.prompt.length > 0,
  );
  check(
    "nobody has checked in yet",
    together.data.checkIn?.checkedInToday === false &&
      together.data.checkIn?.mine === null &&
      together.data.checkIn?.streak === 0,
  );

  const strangerTogether = await call("/api/v1/together", { token: eve.token });
  check("an unpaired account has no dashboard", strangerTogether.status === 409, `got ${strangerTogether.status}`);

  const badTogetherMood = await call("/api/v1/together/checkins", {
    token: carol.token,
    method: "POST",
    body: { mood: "not-a-mood" },
  });
  check("invalid check-in mood rejected", badTogetherMood.status === 400, `got ${badTogetherMood.status}`);

  const checkedIn = await call("/api/v1/together/checkins", {
    token: carol.token,
    method: "POST",
    body: { mood: "radiant", note: "Spring sunshine on the balcony" },
  });
  check(
    "check-in saved for today",
    checkedIn.status === 200 &&
      checkedIn.data.checkIn?.mine?.mood === "radiant" &&
      checkedIn.data.checkIn?.checkedInToday === true,
    JSON.stringify(checkedIn.data?.checkIn),
  );

  const daveDashboard = await call("/api/v1/together", { token: dave.token });
  check(
    "partner sees the check-in",
    daveDashboard.data.checkIn?.theirs?.mood === "radiant" &&
      daveDashboard.data.checkIn?.theirs?.note === "Spring sunshine on the balcony",
    JSON.stringify(daveDashboard.data?.checkIn),
  );
  check("one-sided check-in keeps the streak at zero", daveDashboard.data.checkIn?.streak === 0);

  const daveCheckedIn = await call("/api/v1/together/checkins", {
    token: dave.token,
    method: "POST",
    body: { mood: "good" },
  });
  check("both check-ins make a streak", daveCheckedIn.data.checkIn?.streak === 1, JSON.stringify(daveCheckedIn.data?.checkIn));

  const taskAdded = await call("/api/v1/together/tasks", {
    token: dave.token,
    method: "POST",
    body: { title: "Book the train for the 14th" },
  });
  const taskId = taskAdded.data?.tasks?.[0]?.id;
  check(
    "shared to-do added",
    taskAdded.status === 201 &&
      taskAdded.data.tasks.some((t) => t.title === "Book the train for the 14th" && t.done === false),
    JSON.stringify(taskAdded.data?.tasks),
  );

  const shortTask = await call("/api/v1/together/tasks", {
    token: dave.token,
    method: "POST",
    body: { title: "x" },
  });
  check("too-short to-do rejected", shortTask.status === 400, `got ${shortTask.status}`);

  const strangerTask = await call(`/api/v1/together/tasks/${taskId}`, {
    token: eve.token,
    method: "POST",
    body: { done: true },
  });
  check("an unpaired account cannot touch the to-do", strangerTask.status === 409, `got ${strangerTask.status}`);

  const taskDone = await call(`/api/v1/together/tasks/${taskId}`, {
    token: carol.token,
    method: "PATCH",
    body: { done: true },
  });
  check(
    "partner can tick off a to-do they did not create",
    taskDone.status === 200 && taskDone.data.tasks.find((t) => t.id === taskId)?.done === true,
    JSON.stringify(taskDone.data?.tasks),
  );

  const datesSaved = await call("/api/v1/together/dates", {
    token: carol.token,
    method: "PUT",
    body: {
      meetingAt: new Date(Date.now() + 18 * 86_400_000).toISOString(),
      meetingTitle: "Lisbon, finally",
      occasionAt: "2026-12-24T10:00:00.000Z",
      occasionTitle: "Christmas together",
    },
  });
  check(
    "reunion and occasion saved",
    datesSaved.status === 200 &&
      datesSaved.data.nextMeeting?.title === "Lisbon, finally" &&
      datesSaved.data.nextMeeting?.days >= 17 &&
      datesSaved.data.occasion?.title === "Christmas together",
    JSON.stringify({ m: datesSaved.data?.nextMeeting, o: datesSaved.data?.occasion }),
  );

  const badDate = await call("/api/v1/together/dates", {
    token: carol.token,
    method: "PUT",
    body: { meetingAt: "2999-01-01T00:00:00.000Z" },
  });
  check("a reunion beyond the horizon rejected", badDate.status === 400, `got ${badDate.status}`);

  const daveAnswered = await call("/api/v1/together/answers", {
    token: dave.token,
    method: "POST",
    body: { answer: "Sunday mornings." },
  });
  check("partner answers first", daveAnswered.status === 200, `got ${daveAnswered.status}`);

  const carolBeforeAnswer = await call("/api/v1/together", { token: carol.token });
  check(
    "partner's answer stays hidden until you answer",
    carolBeforeAnswer.data.question?.theirs === null,
    JSON.stringify(carolBeforeAnswer.data?.question),
  );

  const answered = await call("/api/v1/together/answers", {
    token: carol.token,
    method: "POST",
    body: { answer: "The way you say my name." },
  });
  check(
    "today's question answered",
    answered.status === 200 &&
      answered.data.question?.mine === "The way you say my name." &&
      answered.data.question?.theirs === "Sunday mornings.",
    JSON.stringify(answered.data?.question),
  );

  const daveReadsAnswer = await call("/api/v1/together", { token: dave.token });
  check("partner reads the answer", daveReadsAnswer.data.question?.theirs === "The way you say my name.");

  const emptyAnswer = await call("/api/v1/together/answers", {
    token: carol.token,
    method: "POST",
    body: { answer: "   " },
  });
  check("empty answer rejected", emptyAnswer.status === 400, `got ${emptyAnswer.status}`);

  const taskRemoved = await call(`/api/v1/together/tasks/${taskId}`, {
    token: dave.token,
    method: "DELETE",
  });
  check(
    "to-do removed",
    taskRemoved.status === 200 && taskRemoved.data.tasks.every((t) => t.id !== taskId),
  );

  // Shared access follows the pairing: revoke it and the partner loses media.
  const pairUpload = await fetch(`${BASE}/api/v1/media`, {
    method: "POST",
    headers: { authorization: `Bearer ${carol.token}`, "content-type": "image/jpeg" },
    body: bytes,
  });
  const pairMedia = await pairUpload.json();
  const pairMoment = await call("/api/v1/moments", {
    token: carol.token,
    method: "POST",
    body: { recipientIds: [dave.id], caption: "For you", mediaId: pairMedia.id },
  });
  const daveSeesMedia = await fetch(`${BASE}/api/v1/media/${pairMedia.id}`, {
    headers: { authorization: `Bearer ${dave.token}` },
  });
  check("partner can see a shared moment", daveSeesMedia.status === 200);

  const concurrentEnds = await Promise.all([carol, dave].map(({ token }) =>
    call("/api/v1/pair", { token, method: "DELETE" }),
  ));
  const ended = concurrentEnds.find((result) => result.status === 200) ?? concurrentEnds[0];
  check("one concurrent revocation succeeds", exactlyOnce(concurrentEnds, 200, 404),
    JSON.stringify(concurrentEnds.map((result) => result.status)));
  check("disconnect succeeds", ended.status === 200 && Boolean(ended.data.policy), JSON.stringify(ended.data));

  const afterEnd = await call("/api/v1/pair", { token: dave.token });
  check("disconnect clears the pairing", afterEnd.data.link === null);

  const carolAfterEnd = await call("/api/v1/pair", { token: carol.token });
  check("both sides are freed", carolAfterEnd.data.link === null);

  const revokedMedia = await fetch(`${BASE}/api/v1/media/${pairMedia.id}`, {
    headers: { authorization: `Bearer ${dave.token}` },
  });
  check(
    "disconnect revokes shared media access",
    revokedMedia.status === 403,
    `got ${revokedMedia.status}`,
  );

  const carolMomentsAfter = await call("/api/v1/moments", { token: dave.token });
  check(
    "disconnected partner no longer sees the moment",
    carolMomentsAfter.data.items.every((m) => m.id !== pairMoment.data.id),
  );

  const togetherAfterEnd = await call("/api/v1/together", { token: dave.token });
  check(
    "disconnect closes the shared dashboard",
    togetherAfterEnd.status === 409 && togetherAfterEnd.data?.error?.code === "not_paired",
    `${togetherAfterEnd.status} ${JSON.stringify(togetherAfterEnd.data)}`,
  );

  const checkInAfterEnd = await call("/api/v1/together/checkins", {
    token: carol.token,
    method: "POST",
    body: { mood: "good" },
  });
  check("a former partner cannot write to the old dashboard", checkInAfterEnd.status === 409, `got ${checkInAfterEnd.status}`);

  const reInvite = await call("/api/v1/pair/invite", { token: carol.token, method: "POST" });
  check("a freed account can pair again", reInvite.status === 201, `got ${reInvite.status}`);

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
