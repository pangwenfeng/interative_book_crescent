import { gzipSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";

const readFile = vi.hoisted(() => vi.fn());
vi.mock("node:fs/promises", () => ({ readFile }));

beforeEach(() => { vi.resetModules(); readFile.mockReset(); });

describe("Galaxy WASM route", () => {
  it("serves decompressed WASM and does not double-encode it", async () => {
    const wasm = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]);
    readFile.mockResolvedValue(gzipSync(wasm));
    const { GET } = await import("./route");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/wasm");
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(Buffer.from(await response.arrayBuffer())).toEqual(wasm);
  });

  it("reports a missing project export explicitly", async () => {
    readFile.mockRejectedValue(new Error("missing"));
    const { GET } = await import("./route");
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.text()).toContain("galaxy:export");
  });
});
