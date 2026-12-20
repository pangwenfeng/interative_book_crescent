import "server-only";
import { appendFileSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

type Event =
  | "server_started"
  | "book_started"
  | "input_extracted"
  | "draft_generated"
  | "book_created"
  | "book_failed"
  | "chat_started"
  | "chat_completed"
  | "chat_failed";

const errorCodes = new Set([
  "INVALID_INPUT", "INPUT_TOO_LARGE", "CONSENT_REQUIRED", "UNSUPPORTED_FILE",
  "INVALID_PDF", "PDF_PAGE_LIMIT", "INSUFFICIENT_EXTRACTABLE_TEXT",
  "MODEL_NOT_CONFIGURED", "MODEL_CONFIG_INVALID", "MODEL_UNAVAILABLE",
  "MODEL_AUTH_FAILED", "MODEL_RATE_LIMITED", "MODEL_REQUEST_FAILED",
  "MODEL_INVALID_RESPONSE", "MODEL_INVALID_OUTPUT", "IMAGE_INVALID_RESPONSE",
  "IMAGE_UNTRUSTED_URL", "IMAGE_DOWNLOAD_FAILED", "IMAGE_TOO_LARGE",
  "TEMPORARY_STORE_FULL", "PROCESSING_FAILED", "NOT_FOUND", "CHAT_FAILED",
]);
const diagnostics = new Set([
  "OUTPUT_TOKEN_LIMIT", "RESPONSE_INCOMPLETE", "RESPONSE_FORMAT_INVALID",
  "ASSISTANT_MESSAGE_INVALID", "FINAL_TEXT_MISSING_OR_TOO_LONG",
  "CHUNK_SOURCE_ID_INVALID", "CHUNK_QUOTE_INVALID",
]);
const maxBytes = 1024 * 1024;
let fullWarningShown = false;

export function logEvent(entry: {
  event: Event;
  requestId?: string;
  code?: string;
  diagnostic?: string;
  status?: number;
}): void {
  const record = {
    time: new Date().toISOString(),
    event: entry.event,
    ...(entry.requestId && /^[0-9a-f-]{36}$/u.test(entry.requestId) ? { request_id: entry.requestId } : {}),
    ...(entry.code ? { code: errorCodes.has(entry.code) ? entry.code : "OTHER" } : {}),
    ...(entry.diagnostic && diagnostics.has(entry.diagnostic) ? { diagnostic: entry.diagnostic } : {}),
    ...(typeof entry.status === "number" && Number.isInteger(entry.status) && entry.status >= 100 && entry.status <= 599
      ? { status: entry.status }
      : {}),
  };
  const line = `${JSON.stringify(record)}\n`;
  const directory = join(process.cwd(), "logs");
  const path = join(directory, "crescent.log");
  try {
    mkdirSync(directory, { recursive: true });
    const size = statSync(path, { throwIfNoEntry: false })?.size ?? 0;
    if (size + Buffer.byteLength(line) > maxBytes) {
      if (!fullWarningShown) console.error("日志文件已达上限；请备份或清理日志后重试。");
      fullWarningShown = true;
      return;
    }
    appendFileSync(path, line, { encoding: "utf8", mode: 0o600 });
    fullWarningShown = false;
  } catch {
    console.error("无法写入本地日志；请检查 logs 目录权限。");
  }
}
