import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const project = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(project, "../web/public/godot");
const godot = process.env.GODOT || "godot";
const mode = process.argv[2];

if (mode !== "test" && mode !== "export") {
  console.error("Usage: node apps/game/run.mjs <test|export>");
  process.exit(1);
}

function run(args) {
  const result = spawnSync(godot, ["--headless", "--path", project, ...args], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["--import"]);
if (mode === "test") {
  run(["--script", "res://tests/test_world.gd"]);
} else {
  mkdirSync(output, { recursive: true });
  run(["--export-release", "Web", path.join(output, "index.html")]);
  const wasm = path.join(output, "index.wasm");
  const compressed = gzipSync(readFileSync(wasm), { level: 9 });
  const temporary = `${wasm}.gz.tmp`;
  writeFileSync(temporary, compressed);
  renameSync(temporary, `${wasm}.gz`);
  rmSync(wasm);
  rmSync(path.join(output, "index.png"), { force: true });
}
