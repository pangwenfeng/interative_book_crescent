import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fs = vi.hoisted(() => ({
  appendFileSync: vi.fn(),
  mkdirSync: vi.fn(),
  statSync: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("node:fs", () => fs);

import { logEvent } from "./logger";

beforeEach(() => {
  vi.clearAllMocks();
  fs.statSync.mockReturnValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("safe local log", () => {
  it("writes only whitelisted event fields and categories", () => {
    const entry = {
      event: "book_failed" as const,
      requestId: "12345678-1234-1234-1234-123456789abc",
      code: "MODEL_INVALID_RESPONSE",
      diagnostic: "OUTPUT_TOKEN_LIMIT",
      status: 502,
      source: "private source",
    };
    logEvent(entry);
    const line = fs.appendFileSync.mock.calls[0][1] as string;
    expect(JSON.parse(line)).toMatchObject({
      event: "book_failed", code: "MODEL_INVALID_RESPONSE", diagnostic: "OUTPUT_TOKEN_LIMIT", status: 502,
    });
    expect(line).not.toContain("private source");
    logEvent({ event: "book_failed", code: "secret value", diagnostic: "secret value" });
    expect(fs.appendFileSync.mock.calls[1][1]).not.toContain("secret value");
  });

  it("warns rather than growing past the log limit", () => {
    fs.statSync.mockReturnValue({ size: 1024 * 1024 });
    const warning = vi.spyOn(console, "error").mockImplementation(() => {});
    logEvent({ event: "book_started" });
    expect(fs.appendFileSync).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalled();
  });

  it("reports write failures without exposing the exception", () => {
    fs.mkdirSync.mockImplementation(() => { throw new Error("private data"); });
    const warning = vi.spyOn(console, "error").mockImplementation(() => {});
    logEvent({ event: "server_started" });
    expect(warning).toHaveBeenCalled();
    expect(JSON.stringify(warning.mock.calls)).not.toContain("private data");
  });
});
