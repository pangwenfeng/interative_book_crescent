import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";

let wasm: Buffer | undefined;

export async function GET() {
  wasm ??= gunzipSync(await readFile(path.join(process.cwd(), "public", "godot", "index.wasm.gz")));
  return new Response(new Uint8Array(wasm), {
    headers: {
      "Content-Type": "application/wasm",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Vary": "Accept-Encoding",
    },
  });
}
