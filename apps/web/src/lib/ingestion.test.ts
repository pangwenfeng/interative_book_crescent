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
  it("extracts text and page location from a readable PDF", async () => {
    const text = "Science observations help us learn about nature. ".repeat(4);
    const stream = `BT /F1 2 Tf 72 720 Td (${text}) Tj ET`;
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
      `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (const [index, object] of objects.entries()) {
      offsets.push(Buffer.byteLength(pdf));
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    }
    const xref = Buffer.byteLength(pdf);
    pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
    pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
    pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    const segments = await extractPdfSegments(new TextEncoder().encode(pdf));
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ id: "pdf-page-1", label: "PDF 第 1 页" });
    expect(segments[0].text).toBe(text.trim());
  });

  it("reports a damaged PDF as invalid", async () => {
    await expect(
      extractPdfSegments(new TextEncoder().encode("%PDF-1.4\ninvalid")),
    ).rejects.toMatchObject({ code: "INVALID_PDF", status: 422 });
  });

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
