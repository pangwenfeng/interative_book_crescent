import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";

let wasm: Buffer | undefined;

export async function GET() {
  try {
    wasm ??= gunzipSync(await readFile(path.join(process.cwd(), "public", "galaxy", "index.wasm.gz")));
  } catch {
    return new Response("Galaxy Web 运行时尚未导出。请先运行 galaxy:export。", { status: 503 });
  }
  return new Response(new Uint8Array(wasm), {
    headers: {
      "Content-Type": "application/wasm",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Vary": "Accept-Encoding",
    },
  });
}
