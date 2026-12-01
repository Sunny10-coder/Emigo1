import { createFileRoute } from "@tanstack/react-router";
import { handleV1 } from "@/lib/api/v1/router";

/**
 * Native-client REST API. Kept as a plain HTTP route (not a server function) so
 * an Android/Retrofit client — or curl — can call it without TanStack's RPC
 * encoding.
 */
export const Route = createFileRoute("/api/v1/$")({
  server: {
    handlers: {
      GET: ({ request }) => handleV1(request),
      POST: ({ request }) => handleV1(request),
      PUT: ({ request }) => handleV1(request),
      PATCH: ({ request }) => handleV1(request),
      DELETE: ({ request }) => handleV1(request),
      OPTIONS: () => new Response(null, { status: 204 }),
    },
  },
});
