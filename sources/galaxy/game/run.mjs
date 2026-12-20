import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const project = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(project, "../../..");
const output = path.join(root, "apps/web/public/galaxy");
const binary = process.env.GODOT || "godot";
const mode = process.argv[2];
if (!["prepare", "test", "export"].includes(mode)) {
  console.error("Usage: node sources/galaxy/game/run.mjs <prepare|test|export>");
  process.exit(1);
}

function copy(from, to) {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true, force: true });
}

copy(path.resolve(project, "../assets"), path.join(project, "assets"));
copy(path.resolve(project, "../content"), path.join(project, "content"));
if (mode === "prepare") process.exit(0);

function run(args, scan = false) {
  const result = spawnSync(binary, ["--headless", "--path", project, ...args], scan
    ? { encoding: "utf8" }
    : { stdio: "inherit" });
  if (result.error) {
    console.error(`Cannot start Godot. Set GODOT to the Godot 4.8 executable: ${result.error.message}`);
    process.exit(1);
  }
  if (scan) {
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (/SCRIPT ERROR:|(?:^|\n)\s*ERROR:/u.test(`${result.stdout ?? ""}\n${result.stderr ?? ""}`)) {
      console.error("Godot reported a script or runtime error.");
      process.exit(1);
    }
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["--import"], true);
if (mode === "test") {
  run(["--script", "res://tests/test_rules.gd"], true);
  run(["--script", "res://tests/test_scenes.gd"], true);
  run(["--quit-after", "8", "res://main.tscn"], true);
} else {
  mkdirSync(output, { recursive: true });
  run(["--export-release", "Web", path.join(output, "index.html")], true);
  cpSync(path.resolve(project, "../content/evidence.json"), path.join(output, "evidence.json"));
  cpSync(path.resolve(project, "../assets/FONT-LICENSE.txt"), path.join(output, "FONT-LICENSE.txt"));
  const wasm = path.join(output, "index.wasm");
  const compressed = gzipSync(readFileSync(wasm), { level: 9 });
  const temporary = `${wasm}.gz.tmp`;
  writeFileSync(temporary, compressed);
  renameSync(temporary, `${wasm}.gz`);
  rmSync(wasm);
  rmSync(path.join(output, "index.png"), { force: true });
}
