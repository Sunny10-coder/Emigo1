/**
 * Ambient type for the Workers-only `cloudflare:workers` module.
 *
 * It resolves only inside the Workers runtime; `r2.ts` imports it dynamically
 * and falls back to a configuration error everywhere else.
 */
declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
}
