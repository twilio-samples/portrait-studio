import { APIConnectionTimeoutError, APIUserAbortError, AuthenticationError, RateLimitError } from "openai";
import { describe, expect, it } from "vitest";
import { describeError } from "@/lib/conversation/chat";

describe("describeError", () => {
  it("names the kind of failure and the status, never the provider message", () => {
    const auth = new AuthenticationError(401, { message: "Incorrect API key provided: sk-abc" }, "Incorrect API key provided: sk-abc", new Headers());
    expect(describeError(auth)).toBe("api error 401");
    expect(describeError(new RateLimitError(429, {}, "rate", new Headers()))).toBe("api error 429");
    expect(describeError(new APIConnectionTimeoutError())).toBe("timeout");
    expect(describeError(new APIUserAbortError())).toBe("aborted");
  });

  it("does not throw for values that are not errors", () => {
    expect(describeError(new TypeError("boom"))).toBe("TypeError");
    expect(describeError("oops")).toBe("string");
    expect(describeError(null)).toBe("object");
    expect(describeError(undefined)).toBe("undefined");
  });
});
