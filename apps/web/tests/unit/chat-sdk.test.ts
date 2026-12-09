// The real OpenAI SDK against a local fake server (no network, no key): what chatReply reports for each failure.
import { createServer, type Server } from "node:http";
import OpenAI from "openai";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chatReply } from "@/lib/conversation/chat";

let server: Server;
let base = "";
let mode: "hang" | "401" | "429" | "tool" | "empty" | "text" = "hang";
const ctx = { eventName: "Assemble New York", styleNames: ["Anime"], remaining: 10 };
const resp = (output: unknown[]) => JSON.stringify({ id: "resp_1", object: "response", created_at: 0, status: "completed", model: "fake", output });

beforeAll(async () => {
  server = createServer((req, res) => {
    req.resume();
    if (mode === "hang") return; // never answers
    res.setHeader("content-type", "application/json");
    if (mode === "401") { res.statusCode = 401; return res.end(JSON.stringify({ error: { message: "Incorrect API key provided: sk-proj-SECRET123", type: "invalid_request_error" } })); }
    if (mode === "429") { res.statusCode = 429; return res.end(JSON.stringify({ error: { message: "Rate limit reached for user msg 'Forget me'" } })); }
    if (mode === "tool") return res.end(resp([{ type: "function_call", id: "fc_1", call_id: "c1", name: "request_data_deletion", arguments: "{}", status: "completed" }]));
    if (mode === "empty") return res.end(resp([{ type: "message", id: "m1", role: "assistant", status: "completed", content: [{ type: "output_text", text: "  ", annotations: [] }] }]));
    return res.end(resp([{ type: "message", id: "m1", role: "assistant", status: "completed", content: [{ type: "output_text", text: "**Hi!** Send a photo.", annotations: [] }] }]));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });

// Same settings as production (context.ts), with a short timeout.
const model = (timeout = 300, baseURL = base) => ({ client: new OpenAI({ apiKey: "sk-test", baseURL, maxRetries: 0, timeout }), model: "fake" });

describe("chatReply with the real SDK", () => {
  it("a slow model: timeout, after about the timeout", async () => {
    mode = "hang";
    const r = await chatReply(model(), "en", ctx, "Forget me");
    expect(r).toMatchObject({ kind: "unavailable", failure: { reason: "error", error: "timeout" } });
    if (r.kind === "unavailable") expect(r.failure!.ms).toBeGreaterThanOrEqual(290);
  });

  it("401 and 429: status only, never the provider message", async () => {
    for (const m of ["401", "429"] as const) {
      mode = m;
      const r = await chatReply(model(), "en", ctx, "Forget me");
      expect(r).toMatchObject({ kind: "unavailable", failure: { reason: "error", error: `api error ${m}` } });
      expect(JSON.stringify(r)).not.toMatch(/sk-proj|Forget me|Incorrect/);
    }
  });

  it("nothing listening: connection error", async () => {
    const r = await chatReply(model(300, "http://127.0.0.1:1/v1"), "en", ctx, "hi");
    expect(r).toMatchObject({ kind: "unavailable", failure: { reason: "error", error: "connection error" } });
  });

  it("tool call, empty reply and a normal reply are still read correctly", async () => {
    mode = "tool";
    expect(await chatReply(model(), "en", ctx, "forget everything about me")).toEqual({ kind: "deletion-requested" });
    mode = "empty";
    const e = await chatReply(model(), "en", ctx, "hi");
    expect(e).toMatchObject({ kind: "unavailable", failure: { reason: "empty" } });
    mode = "text";
    expect(await chatReply(model(), "en", ctx, "hi")).toEqual({ kind: "reply", text: "Hi! Send a photo." });
  });
});
