import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { SourceSegment } from "./book";
import { joinPdfText } from "./source";

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_TEXT_CHARACTERS = 20_000;
export const MAX_PDF_PAGES = 50;
export const MIN_TEXT_CHARACTERS = 100;

export class InputError extends Error {
  constructor(
    public readonly code:
      | "INVALID_INPUT"
      | "INPUT_TOO_LARGE"
      | "UNSUPPORTED_FILE"
      | "INVALID_PDF"
      | "PDF_PAGE_LIMIT"
      | "INSUFFICIENT_EXTRACTABLE_TEXT",
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "InputError";
  }
}

function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function characterCount(text: string): number {
  return Array.from(text).length;
}

function assertTextBounds(text: string): void {
  const length = characterCount(text);
  if (length > MAX_TEXT_CHARACTERS) {
    throw new InputError(
      "INPUT_TOO_LARGE",
      `提取文本超过 ${MAX_TEXT_CHARACTERS.toLocaleString("zh-CN")} 字的本地演示上限。`,
      413,
    );
  }
  if (length < MIN_TEXT_CHARACTERS) {
    throw new InputError(
      "INSUFFICIENT_EXTRACTABLE_TEXT",
      "可提取文字不足。请提供可复制文字的 PDF，或直接粘贴文本。",
      422,
    );
  }
}

export function extractTextSegments(text: string): SourceSegment[] {
  const normalized = normalizeText(text);
  assertTextBounds(normalized);

  const segments = normalized
    .split(/\n{2,}|\n/u)
    .map((paragraph, index) => ({
      id: `text-${index + 1}`,
      text: paragraph.trim(),
      label: `原文段落 ${index + 1}`,
    }))
    .filter((segment) => segment.text.length > 0);

  if (segments.length === 0) {
    throw new InputError("INVALID_INPUT", "请输入可读取的文本。", 400);
  }
  return segments;
}

export async function extractPdfSegments(
  bytes: Uint8Array,
): Promise<SourceSegment[]> {
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new InputError(
      "INPUT_TOO_LARGE",
      "PDF 文件超过本地演示的 5 MB 限制。",
      413,
    );
  }
  if (
    bytes.byteLength < 5 ||
    String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-"
  ) {
    throw new InputError(
      "UNSUPPORTED_FILE",
      "上传内容不是有效的 PDF 文件。",
      415,
    );
  }

  let loadingTask: ReturnType<typeof getDocument> | undefined;
  try {
    loadingTask = getDocument({
      data: bytes,
      verbosity: 0,
      useWasm: false,
    });
    const pdf = await loadingTask.promise;

    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new InputError(
        "PDF_PAGE_LIMIT",
        `PDF 页数超过本地演示的 ${MAX_PDF_PAGES} 页限制。`,
        413,
      );
    }

    const segments: SourceSegment[] = [];
    let totalCharacters = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = normalizeText(
        joinPdfText(content.items
          .map((item) => ("str" in item ? item.str : ""))
          .filter(Boolean)),
      );
      page.cleanup();

      if (text.length > 0) {
        totalCharacters += characterCount(text);
        if (totalCharacters > MAX_TEXT_CHARACTERS) {
          throw new InputError(
            "INPUT_TOO_LARGE",
            `PDF 提取文本超过 ${MAX_TEXT_CHARACTERS.toLocaleString("zh-CN")} 字的本地演示上限。`,
            413,
          );
        }
        segments.push({
          id: `pdf-page-${pageNumber}`,
          text,
          label: `PDF 第 ${pageNumber} 页`,
        });
      }
    }

    assertTextBounds(segments.map((segment) => segment.text).join("\n"));
    return segments;
  } catch (error) {
    if (error instanceof InputError) {
      throw error;
    }
    throw new InputError(
      "INVALID_PDF",
      "无法读取该 PDF。请确认文件未损坏、未加密，并含有可复制文字。",
      422,
    );
  } finally {
    if (loadingTask) {
      await loadingTask.destroy();
    }
  }
}
