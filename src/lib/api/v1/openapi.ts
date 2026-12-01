/** OpenAPI 3.1 description of Emigo's v1 API, served at /api/v1/openapi.json. */

const errorSchema = {
  type: "object",
  properties: {
    error: {
      type: "object",
      properties: { code: { type: "string" }, message: { type: "string" } },
      required: ["code", "message"],
    },
  },
} as const;

const json = (schema: unknown) => ({
  "application/json": { schema },
});

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const idParam = (name: string) => ({
  name,
  in: "path",
  required: true,
  schema: { type: "string" },
});

const protectedOp = (summary: string, extra: Record<string, unknown> = {}) => ({
  summary,
  security: [{ bearerAuth: [] }],
  responses: {
    "200": { description: "OK" },
    "401": { description: "Unauthorized", content: json(ref("Error")) },
    "403": { description: "Forbidden", content: json(ref("Error")) },
    "429": { description: "Rate limited", content: json(ref("Error")) },
  },
  ...extra,
});

export const OPENAPI = {
  openapi: "3.1.0",
  info: {
    title: "Emigo API",
    version: "1.0.0",
    description:
      "The transport native clients use. Authentication is a Better Auth session " +
      "token sent as `Authorization: Bearer <token>` (obtained from " +
      "`POST /api/auth/sign-in/email`). Every per-user route derives the caller from " +
      "that session and re-checks friendship/block rules server-side.",
  },
  servers: [{ url: "/api/v1" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer" },
    },
    schemas: {
      Error: errorSchema,
      User: {
        type: "object",
        properties: {
          id: { type: "string" },
          displayName: { type: "string" },
          username: { type: "string" },
          bio: { type: "string" },
          avatarData: { type: ["string", "null"] },
          inviteCode: { type: "string" },
          discoverable: { type: "boolean" },
          requestsMode: { type: "string", enum: ["everyone", "code_only"] },
          needsSetup: { type: "boolean" },
        },
      },
      Friend: {
        type: "object",
        properties: {
          userId: { type: "string" },
          displayName: { type: "string" },
          username: { type: "string" },
          avatarData: { type: ["string", "null"] },
          favorite: { type: "boolean" },
          since: { type: "string", format: "date-time" },
        },
      },
      Message: {
        type: "object",
        properties: {
          id: { type: "integer" },
          senderId: { type: "string" },
          body: { type: "string" },
          imageData: { type: ["string", "null"] },
          mediaId: { type: ["string", "null"] },
          mediaUrl: { type: ["string", "null"] },
          replyTo: { type: ["integer", "null"] },
          clientId: { type: ["string", "null"] },
          createdAt: { type: "string", format: "date-time" },
          readAt: { type: ["string", "null"], format: "date-time" },
          mine: { type: "boolean" },
        },
      },
      Moment: {
        type: "object",
        properties: {
          id: { type: "integer" },
          authorId: { type: "string" },
          authorName: { type: "string" },
          caption: { type: "string" },
          kind: { type: "string" },
          imageData: { type: ["string", "null"] },
          mediaId: { type: ["string", "null"] },
          mediaUrl: { type: ["string", "null"] },
          createdAt: { type: "string", format: "date-time" },
          mine: { type: "boolean" },
        },
      },
      Mood: {
        type: "object",
        properties: {
          userId: { type: "string" },
          mood: { type: ["string", "null"] },
          note: { type: "string" },
          expiresAt: { type: ["string", "null"], format: "date-time" },
        },
      },
      Pulse: {
        type: "object",
        properties: {
          id: { type: "integer" },
          kind: { type: "string" },
          note: { type: "string" },
          fromUserId: { type: "string" },
          fromName: { type: "string" },
          seen: { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      Device: {
        type: "object",
        properties: {
          id: { type: "string" },
          platform: { type: "string" },
          label: { type: "string" },
          appVersion: { type: "string" },
          hasPushToken: { type: "boolean" },
          lastSeenAt: { type: "string", format: "date-time" },
          revoked: { type: "boolean" },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        summary: "Liveness probe",
        security: [],
        responses: { "200": { description: "Service is up" } },
      },
    },
    "/me": {
      get: protectedOp("Current user, settings, counts and pending requests"),
    },
    "/profile": {
      patch: protectedOp("Update display name, username and bio", {
        requestBody: {
          content: json({
            type: "object",
            required: ["displayName", "username"],
            properties: {
              displayName: { type: "string", maxLength: 40 },
              username: { type: "string", maxLength: 20 },
              bio: { type: "string", maxLength: 160 },
            },
          }),
        },
      }),
    },
    "/settings": {
      get: protectedOp("Notification settings"),
      patch: protectedOp("Update notification settings"),
    },
    "/friends": {
      get: protectedOp("List accepted friends"),
    },
    "/friends/requests": {
      get: protectedOp("Incoming and outgoing connection requests"),
      post: protectedOp("Send a connection request by invite code or username", {
        requestBody: {
          content: json({
            type: "object",
            properties: { code: { type: "string" }, username: { type: "string" } },
          }),
        },
      }),
    },
    "/friends/requests/{id}/accept": {
      post: protectedOp("Accept an incoming request", {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
      }),
    },
    "/friends/requests/{id}/decline": {
      post: protectedOp("Decline an incoming request", {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
      }),
    },
    "/friends/{id}": {
      delete: protectedOp("Remove a friend (both directions)", {
        parameters: [idParam("id")],
      }),
    },
    "/blocks": {
      get: protectedOp("List blocked users"),
      post: protectedOp("Block a user; removes any friendship"),
      delete: protectedOp("Unblock a user", { parameters: [idParam("userId")] }),
    },
    "/conversations": {
      get: protectedOp("Threads with last message and unread counts"),
    },
    "/conversations/{id}/messages": {
      get: protectedOp("Paginated messages (`before`, `limit`)", {
        parameters: [
          idParam("id"),
          { name: "before", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer", maximum: 100 } },
        ],
      }),
      post: protectedOp("Send a message (supports `Idempotency-Key`)", {
        parameters: [
          idParam("id"),
          { name: "Idempotency-Key", in: "header", schema: { type: "string" } },
        ],
        requestBody: {
          content: json({
            type: "object",
            properties: {
              body: { type: "string", maxLength: 2000 },
              mediaId: { type: "string" },
              clientId: { type: "string" },
              replyTo: { type: "integer" },
            },
          }),
        },
      }),
    },
    "/conversations/{id}/read": {
      post: protectedOp("Mark a conversation read", { parameters: [idParam("id")] }),
    },
    "/moments": {
      get: protectedOp("Feed of moments the caller may see"),
      post: protectedOp("Share a photo moment with chosen friends", {
        requestBody: {
          content: json({
            type: "object",
            required: ["recipientIds"],
            properties: {
              recipientIds: { type: "array", items: { type: "string" } },
              caption: { type: "string", maxLength: 140 },
              mediaId: { type: "string" },
              imageData: { type: "string", description: "data:image/jpeg;base64,…" },
            },
          }),
        },
      }),
    },
    "/moments/{id}": {
      get: protectedOp("Open one moment (authorization enforced)", {
        parameters: [idParam("id")],
      }),
      delete: protectedOp("Delete your own moment", { parameters: [idParam("id")] }),
    },
    "/moments/{id}/reactions": {
      post: protectedOp("React to a moment", { parameters: [idParam("id")] }),
    },
    "/media": {
      post: protectedOp("Upload JPEG/PNG bytes (binary body)"),
    },
    "/media/{id}": {
      get: protectedOp("Fetch private media you are authorized to see", {
        parameters: [idParam("id")],
      }),
    },
    "/devices": {
      get: protectedOp("Registered devices"),
      post: protectedOp("Register or refresh this device"),
      delete: protectedOp("Revoke a device", { parameters: [idParam("id")] }),
    },
    "/widgets/feed": {
      get: protectedOp("Latest authorized moments for home-screen widgets", {
        parameters: [
          { name: "friendId", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
      }),
    },
    "/moods": {
      get: protectedOp("Your mood"),
      put: protectedOp("Set or clear your mood"),
    },
    "/moods/{userId}": {
      get: protectedOp("A friend's shared mood", { parameters: [idParam("userId")] }),
    },
    "/pulses": {
      get: protectedOp("Incoming virtual interactions since a cursor"),
      post: protectedOp("Send a virtual interaction"),
    },
    "/pair": {
      get: protectedOp("Current two-person pairing: link, pending request, invite code"),
      patch: protectedOp("Rename the relationship, your nickname for them, or its start date", {
        requestBody: {
          content: json({
            type: "object",
            properties: {
              relationshipName: { type: "string", maxLength: 60 },
              nickname: { type: "string", maxLength: 40 },
              startedOn: { type: "string", format: "date" },
            },
          }),
        },
      }),
      delete: protectedOp("Disconnect (frees both accounts, revokes shared access)"),
    },
    "/pair/invite": {
      post: protectedOp("Mint a single-use pairing code (7 days)"),
    },
    "/pair/requests": {
      post: protectedOp("Redeem a pairing code into a request the other person accepts", {
        requestBody: {
          content: json({
            type: "object",
            required: ["code"],
            properties: { code: { type: "string", maxLength: 16 } },
          }),
        },
      }),
    },
    "/pair/{id}/accept": {
      post: protectedOp("Accept a pending pairing request (the recipient only)", {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
      }),
    },
    "/pair/{id}/decline": {
      post: protectedOp("Decline a pending pairing request", {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
      }),
    },
    "/pair/{id}/cancel": {
      post: protectedOp("Cancel a pairing request you sent", {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
      }),
    },
    "/sync": {
      get: protectedOp("One-call bootstrap: me, friends, threads, moments, pulses, pair, widget feed", {
        parameters: [{ name: "since", in: "query", schema: { type: "integer" } }],
      }),
    },
  },
} as const;
