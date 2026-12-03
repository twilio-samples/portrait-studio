import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Bearer token for /api/worker-demand (D-58). Derived from MEDIA_SIGNING_SECRET so there is no
 * extra secret to configure; deploy.sh computes the same value for the worker's scale rule:
 *   printf worker-demand | openssl dgst -sha256 -hmac "$MEDIA_SIGNING_SECRET" -r | cut -d' ' -f1
 */
export function demandToken(secret: string): string {
  return createHmac("sha256", secret).update("worker-demand").digest("hex");
}

export function verifyDemandToken(secret: string, authorization: string | null): boolean {
  const presented = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const given = Buffer.from(presented);
  const expected = Buffer.from(demandToken(secret));
  return given.length === expected.length && timingSafeEqual(given, expected);
}
