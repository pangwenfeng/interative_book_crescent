import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("Godot browser runtime", () => {
  it("serves a raw WASM binary without double compression", async () => {
    const response = await GET();
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(response.headers.get("content-type")).toBe("application/wasm");
    expect(response.headers.get("content-encoding")).toBeNull();
    expect([...bytes.slice(0, 8)]).toEqual([0, 97, 115, 109, 1, 0, 0, 0]);
    expect(bytes.length).toBeGreaterThan(1_000_000);
  });
});
