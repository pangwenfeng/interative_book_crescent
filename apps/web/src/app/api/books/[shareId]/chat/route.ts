import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { logEvent } from "@/lib/logger";
import { bailianProvider, ModelError } from "@/lib/model-provider";
import { findBook } from "@/lib/store";

const requestSchema = z.object({
  question: z.string().trim().min(1).max(500),
  consent: z.literal(true),
}).strict();

function chatError(status: number, code: string, message: string, requestId: string, diagnostic?: string) {
  logEvent({ event: "chat_failed", requestId, code, status, diagnostic });
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ shareId: string }> },
) {
  const requestId = randomUUID();
  logEvent({ event: "chat_started", requestId });
  const { shareId } = await params;
  if (!/^[A-Za-z0-9_-]{22}$/u.test(shareId)) {
    return chatError(404, "NOT_FOUND", "互动书不存在或已过期。", requestId);
  }
  const book = findBook(shareId);
  if (!book) return chatError(404, "NOT_FOUND", "互动书不存在或已过期。", requestId);
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4096) return chatError(413, "INPUT_TOO_LARGE", "问题过长。", requestId);
  let input: unknown;
  if (!request.body) return chatError(400, "INVALID_INPUT", "无法读取问题。", requestId);
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return chatError(413, "INPUT_TOO_LARGE", "问题过长。", requestId);
      }
      text += decoder.decode(value, { stream: true });
    }
    input = JSON.parse(text + decoder.decode());
  } catch {
    return chatError(400, "INVALID_INPUT", "无法读取问题。", requestId);
  } finally {
    reader.releaseLock();
  }
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return chatError(400, "INVALID_INPUT", "请输入不超过 500 字的问题并同意发送至百炼。", requestId);
  try {
    const answer = await bailianProvider.answerQuestion(book, parsed.data.question);
    logEvent({ event: "chat_completed", requestId });
    return NextResponse.json({ answer }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ModelError) return chatError(error.status, error.code, error.message, requestId, error.diagnostic);
    return chatError(500, "CHAT_FAILED", "问答暂时不可用，请稍后重试。", requestId);
  }
}
