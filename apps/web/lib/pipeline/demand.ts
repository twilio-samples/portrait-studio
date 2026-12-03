import { PrintJobSchema, type PrintJob } from "../delivery/print-schema";
import type { EventRepo } from "../events/repo";
import { type Job, JobSchema } from "../jobs/schema";
import { eventObjects } from "../sync/names";
import type { SyncStore } from "../sync/store";
import { STUCK_AFTER_MS } from "./prints";

export interface DemandDeps {
  sync: SyncStore;
  events: EventRepo;
  now?: () => Date;
}

export interface WorkerDemand {
  /** Live events plus pending jobs and prints. 0 lets the worker scale to zero (D-58). */
  demand: number;
  live: number;
  jobs: number;
  prints: number;
}

/** Jobs the worker still has to run (`workOnce`): checks, generation, review and delivery. */
const jobPending = (job: Job) => job.state === "screening" || job.state === "queued" || job.state === "processing";

/** Print items `settlePrints` has to act on now: settle a finished print, or release a stuck one. */
function printPending(item: PrintJob, now: Date): boolean {
  if (item.state === "printed" || item.state === "failed") return !item.settledAt;
  const stuck = item.state === "claimed" || (item.state === "printing" && !item.printerJobId);
  return stuck && !!item.leaseUntil && now.getTime() - Date.parse(item.leaseUntil) > STUCK_AFTER_MS;
}

/**
 * How much the worker is needed (D-58). A live event keeps it running so photos are picked
 * up at once; after an event ends or pauses, it runs only until its jobs and prints are done.
 * Pending work adds to the count, so the worker scales out (up to its maximum) under load.
 * A print still queued at the booth does not count: once the agent prints it, it becomes
 * `printed` and the worker starts to settle it.
 */
export async function workerDemand(deps: DemandDeps): Promise<WorkerDemand> {
  const now = deps.now?.() ?? new Date();
  const events = (await deps.events.list()).filter((e) => e.state !== "draft");
  const live = events.filter((e) => e.state === "live").length;
  let jobs = 0;
  let prints = 0;
  for (const event of events) {
    for await (const [, job] of deps.sync.map(eventObjects(event.slug).jobs, JobSchema).entries()) if (jobPending(job)) jobs++;
    if (!event.config.printingEnabled) continue;
    for await (const [, item] of deps.sync.map(eventObjects(event.slug).print, PrintJobSchema).entries()) if (printPending(item, now)) prints++;
  }
  return { demand: live + jobs + prints, live, jobs, prints };
}
