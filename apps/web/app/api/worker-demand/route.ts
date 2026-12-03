import { connection } from "next/server";
import { getEventRepo } from "@/lib/admin/context";
import { verifyDemandToken } from "@/lib/auth/demand-token";
import { getEnv } from "@/lib/env";
import { log } from "@/lib/log";
import { workerDemand } from "@/lib/pipeline/demand";
import { getServices } from "@/lib/services";

/**
 * Scaling signal for the worker (D-58). On Azure, the worker's KEDA `metrics-api` rule polls
 * this every 30 s and runs the worker while `demand` is above 0. Locally nothing polls it.
 */
export async function GET(request: Request) {
  await connection();
  const secret = getEnv().MEDIA_SIGNING_SECRET;
  if (!secret || !verifyDemandToken(secret, request.headers.get("authorization"))) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    const result = await workerDemand({ sync: getServices().sync, events: await getEventRepo() });
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    // With no fallback configured, KEDA should keep the current replica count while the scaler errors.
    log.error({ event: "worker_demand_failed", err: (err as Error).message }, "worker demand failed");
    return new Response("Unavailable", { status: 503 });
  }
}
