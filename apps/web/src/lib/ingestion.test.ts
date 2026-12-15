import { describe, expect, it } from "vitest";
import {
  extractPdfSegments,
  extractTextSegments,
  InputError,
  MAX_PDF_BYTES,
} from "./ingestion";

describe("extractTextSegments", () => {
  it("normalizes whitespace while preserving source text", () => {
    const text = `第一段内容 ${"天体观测能帮助人们理解宇宙变化。".repeat(4)}\n\n第二段内容 ${"观测结果需要结合来源核对。".repeat(4)}`;
    const segments = extractTextSegments(text);

    expect(segments).toHaveLength(2);
    expect(segments[0].id).toBe("text-1");
    expect(segments[1].label).toBe("原文段落 2");
    expect(segments[0].text.includes("天体观测")).toBe(true);
  });

  it("returns an explicit error for too little text", () => {
    expect(() => extractTextSegments("内容太短。")).toThrow(InputError);
    try {
      extractTextSegments("内容太短。");
    } catch (error) {
      expect(error).toMatchObject({
        code: "INSUFFICIENT_EXTRACTABLE_TEXT",
        status: 422,
      });
    }
  });
});

describe("extractPdfSegments", () => {
  it("rejects a file that does not have a PDF signature", async () => {
    await expect(
      extractPdfSegments(new TextEncoder().encode("not a PDF")),
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FILE", status: 415 });
  });

  it("rejects PDF input above the configured upload bound before parsing", async () => {
    await expect(
      extractPdfSegments(new Uint8Array(MAX_PDF_BYTES + 1)),
    ).rejects.toMatchObject({ code: "INPUT_TOO_LARGE", status: 413 });
  });
});
