import { describe, expect, it, vi } from "vitest";
import { demandToken, verifyDemandToken } from "@/lib/auth/demand-token";
import { EventRepo } from "@/lib/events/repo";
import { defaultConfig, type EventState } from "@/lib/events/schema";
import { JOB_STATES, JobSchema } from "@/lib/jobs/schema";
import { workerDemand } from "@/lib/pipeline/demand";
import { STUCK_AFTER_MS } from "@/lib/pipeline/prints";
import { eventObjects } from "@/lib/sync/names";
import { SyncStore } from "@/lib/sync/store";
import { FakeSync } from "../support/fake-sync";

const NOW = new Date("2026-12-03T12:00:00Z");
let n = 0;
type JobState = (typeof JOB_STATES)[number];

async function setup() {
  const fake = new FakeSync();
  const sync = new SyncStore(fake, { warn: vi.fn() }, { baseDelayMs: 1, maxDelayMs: 2 });
  const events = new EventRepo(sync);
  await events.init();
  const event = async (slug: string, state: EventState, printingEnabled = false) => {
    await events.create(slug, { ...defaultConfig(slug, "+13203780782"), printingEnabled });
    // Events start as drafts and only end or pause after going live.
    if (state !== "draft") await events.setState(slug, "live");
    if (state !== "draft" && state !== "live") await events.setState(slug, state);
    const ev = eventObjects(slug);
    for (const m of [ev.jobs, ev.print]) await sync.ensureMap(m);
  };
  const job = (slug: string, state: JobState) => {
    const jobId = `job_${String(++n).padStart(8, "0")}`;
    return fake.createItem(eventObjects(slug).jobs, jobId, JobSchema.parse({ jobId, address: "whatsapp:+447700900123", channel: "whatsapp", style: "anime", background: "gradient", selfieBlob: "s", shareId: "S".repeat(24), state, timestamps: {} }));
  };
  const print = (slug: string, over: object) => {
    const jobId = `job_${String(++n).padStart(8, "0")}`;
    return fake.createItem(eventObjects(slug).print, jobId, { jobId, blobPath: "p.png", url: "https://x.test/m/t", who: "whatsapp:+44…23", state: "queued", attempts: 1, leaseUntil: null, error: null, reprint: false, timestamps: {}, ...over });
  };
  const demand = () => workerDemand({ sync, events, now: () => NOW });
  return { event, job, print, demand };
}

describe("worker demand (D-58)", () => {
  it("is 0 with no events, or only drafts, even with leftover jobs in a draft", async () => {
    const w = await setup();
    expect((await w.demand()).demand).toBe(0);
    await w.event("draft-ev", "draft");
    await w.job("draft-ev", "queued");
    expect(await w.demand()).toEqual({ demand: 0, live: 0, jobs: 0, prints: 0 });
  });

  it("a live event needs the worker even before any photo arrives", async () => {
    const w = await setup();
    await w.event("ev", "live");
    expect(await w.demand()).toEqual({ demand: 1, live: 1, jobs: 0, prints: 0 });
  });

  it("pending jobs add to it, so a busy event can scale the worker out", async () => {
    const w = await setup();
    await w.event("ev", "live");
    for (const s of ["screening", "queued", "processing"] as const) await w.job("ev", s);
    expect(await w.demand()).toEqual({ demand: 4, live: 1, jobs: 3, prints: 0 });
  });

  it("after an event ends or pauses, only unfinished jobs keep the worker running", async () => {
    const w = await setup();
    await w.event("ended", "ended");
    await w.event("paused", "break");
    for (const s of ["awaiting_choice", "delivered", "flagged", "rejected"] as const) await w.job("ended", s);
    expect((await w.demand()).demand).toBe(0);
    await w.job("paused", "queued");
    expect(await w.demand()).toEqual({ demand: 1, live: 0, jobs: 1, prints: 0 });
  });

  it("counts prints that need settling or releasing, not ones waiting at the booth", async () => {
    const w = await setup();
    await w.event("ev", "ended", true);
    const expired = new Date(NOW.getTime() - STUCK_AFTER_MS - 1000).toISOString();
    const fresh = new Date(NOW.getTime() - 1000).toISOString();
    await w.print("ev", { state: "queued" });
    await w.print("ev", { state: "claimed", leaseUntil: fresh });
    await w.print("ev", { state: "printing", printerJobId: "42", leaseUntil: expired });
    await w.print("ev", { state: "printed", settledAt: fresh });
    expect((await w.demand()).demand).toBe(0);
    await w.print("ev", { state: "printed" });
    await w.print("ev", { state: "failed" });
    await w.print("ev", { state: "claimed", leaseUntil: expired });
    expect(await w.demand()).toEqual({ demand: 3, live: 0, jobs: 0, prints: 3 });
  });

  it("the token is derived from the signing secret and checked as a bearer token", () => {
    const secret = "s".repeat(48);
    const token = demandToken(secret);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyDemandToken(secret, `Bearer ${token}`)).toBe(true);
    expect(verifyDemandToken(secret, token)).toBe(false);
    expect(verifyDemandToken(secret, "Bearer nope")).toBe(false);
    expect(verifyDemandToken(secret, null)).toBe(false);
    expect(verifyDemandToken("t".repeat(48), `Bearer ${token}`)).toBe(false);
  });
});
