import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { BookValidationError, createGeneratedBook } from "@/lib/book";
import { extractPdfSegments, extractTextSegments, InputError, MAX_PDF_BYTES } from "@/lib/ingestion";
import { bailianProvider, ModelError } from "@/lib/model-provider";
import { saveBook } from "@/lib/store";
import { logEvent } from "@/lib/logger";
import type { SourceSegment } from "@/lib/book";

function errorResponse(
  status: number,
  code: string,
  message: string,
  requestId: string,
  diagnostic?: string,
) {
  logEvent({ event: "book_failed", requestId, code, status, diagnostic });
  return NextResponse.json(
    { error: { code, message, request_id: requestId } },
    { status },
  );
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  logEvent({ event: "book_started", requestId });
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_PDF_BYTES + 64 * 1024) {
    return errorResponse(
      413,
      "INPUT_TOO_LARGE",
      "请求体超过本地演示的文件大小限制。",
      requestId,
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "无法读取提交内容，请重新选择文本或 PDF。",
      requestId,
    );
  }

  const textValue = formData.get("text");
  const fileValue = formData.get("file");
  const titleValue = formData.get("title");
  if (formData.get("consent") !== "yes") {
    return errorResponse(400, "CONSENT_REQUIRED", "请先确认同意将内容发送至阿里百炼并了解可能产生的费用。", requestId);
  }
  const hasText = typeof textValue === "string" && textValue.trim().length > 0;
  const hasFile = fileValue instanceof File && fileValue.size > 0;

  if (hasText === hasFile) {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "请只提供一项输入：粘贴文本或上传一个 PDF。",
      requestId,
    );
  }

  if (titleValue !== null && typeof titleValue !== "string") {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "书名格式无效。",
      requestId,
    );
  }
  let title = typeof titleValue === "string" ? titleValue.trim() : "";
  if (title.length > 120) {
    return errorResponse(
      400,
      "INVALID_INPUT",
      "书名不能超过 120 个字符。",
      requestId,
    );
  }

  try {
    let segments: SourceSegment[];
    if (hasFile && fileValue instanceof File) {
      if (fileValue.size > MAX_PDF_BYTES) {
        throw new InputError(
          "INPUT_TOO_LARGE",
          "PDF 文件超过本地演示的 5 MB 限制。",
          413,
        );
      }
      if (!fileValue.name.toLowerCase().endsWith(".pdf")) {
        throw new InputError(
          "UNSUPPORTED_FILE",
          "当前原型仅支持 PDF 文件。",
          415,
        );
      }
      if (!title) {
        const name = fileValue.name.replace(/\.pdf$/iu, "").replace(/[_-]\d+(?:[-_]\d+)?$/u, "").trim();
        title = name.slice(0, 120);
      }
      segments = await extractPdfSegments(
        new Uint8Array(await fileValue.arrayBuffer()),
      );
    } else if (hasText && typeof textValue === "string") {
      segments = extractTextSegments(textValue);
    } else {
      return errorResponse(
        400,
        "INVALID_INPUT",
        "请输入文本或选择 PDF 文件。",
        requestId,
      );
    }

    logEvent({ event: "input_extracted", requestId });
    bailianProvider.validateGenerationConfig();
    const draft = await bailianProvider.generateDraft(title, segments);
    const book = createGeneratedBook(draft, segments, title);
    logEvent({ event: "draft_generated", requestId });
    const image = await bailianProvider.generateImage(draft.image_prompt);
    const shareId = saveBook(book, image);
    logEvent({ event: "book_created", requestId });
    return NextResponse.json({ share_id: shareId }, { status: 201 });
  } catch (error) {
    if (error instanceof InputError) {
      return errorResponse(error.status, error.code, error.message, requestId);
    }
    if (error instanceof ModelError) {
      return errorResponse(error.status, error.code, error.message, requestId, error.diagnostic);
    }
    if (error instanceof BookValidationError) {
      return errorResponse(422, "MODEL_INVALID_OUTPUT", error.message, requestId);
    }
    if (error instanceof Error && error.message === "TEMPORARY_STORE_FULL") {
      return errorResponse(
        503,
        "TEMPORARY_STORE_FULL",
        "本地临时存储已满，请稍后重试或重启开发服务。",
        requestId,
      );
    }
    return errorResponse(
      500,
      "PROCESSING_FAILED",
      "处理失败。请更换输入后重试；文档内容不会写入服务器日志。",
      requestId,
    );
  }
}
