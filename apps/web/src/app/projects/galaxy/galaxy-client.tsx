"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Evidence = { title: string; summary: string; pages: number[]; kind: string };
type State = { scene: number; evidence: string[]; round: number; finished: boolean };
const scenes = ["巴斯观测室", "赫歇耳工坊", "夜空", "归档室"];
const errors: Record<string, string> = {
  webassembly_unavailable: "此浏览器不支持 WebAssembly，无法启动 Galaxy。",
  loader_unavailable: "Godot 加载器未能加载，请确认已导出 Galaxy 并刷新页面。",
  start_failed: "Godot 游戏启动失败，请重试；也可直接阅读下方证据。",
};

export default function GalaxyClient() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [engine, setEngine] = useState<"loading" | "ready" | "failed">("loading");
  const [message, setMessage] = useState("正在启动独立 Godot 冒险…");
  const [state, setState] = useState<State>({ scene: 0, evidence: [], round: 0, finished: false });
  const [evidence, setEvidence] = useState<Record<string, Evidence>>({});
  const [evidenceError, setEvidenceError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/galaxy/evidence.json", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("missing");
        const value: unknown = await response.json();
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid");
        const parsed: Record<string, Evidence> = {};
        for (const [id, item] of Object.entries(value)) {
          if (!/^E[1-6]$/u.test(id) || !item || typeof item !== "object" ||
            !("title" in item) || typeof item.title !== "string" || !("summary" in item) ||
            typeof item.summary !== "string" || !("pages" in item) || !Array.isArray(item.pages) ||
            !item.pages.every((page: unknown) => typeof page === "number") || !("kind" in item) || typeof item.kind !== "string") {
            throw new Error("invalid");
          }
          parsed[id] = { title: item.title, summary: item.summary, pages: item.pages, kind: item.kind };
        }
        setEvidence(parsed);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setEvidenceError("证据资料尚未导出或暂时无法读取。请先运行 Galaxy 导出，再刷新。");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const receive = (event: MessageEvent<unknown>) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== "object" || !("source" in data) || data.source !== "galaxy-godot" || !("type" in data)) return;
      if (data.type === "ready" || data.type === "state") {
        setEngine("ready");
        setMessage("点击选项，或用方向键选择、Enter 确认。Q 翻阅手记，Esc 返回调查。");
        if (data.type === "state" && "scene" in data && typeof data.scene === "number" && Number.isInteger(data.scene) && data.scene >= 0 && data.scene < scenes.length &&
          "evidence" in data && Array.isArray(data.evidence) && data.evidence.every((item) => typeof item === "string" && /^E[1-6]$/u.test(item)) &&
          "round" in data && typeof data.round === "number" && Number.isInteger(data.round) && data.round >= 0 && data.round <= 3 && "finished" in data && typeof data.finished === "boolean") {
          setState({ scene: data.scene, evidence: data.evidence, round: data.round, finished: data.finished });
        }
      } else if (data.type === "error") {
        setEngine("failed");
        setMessage("reason" in data && typeof data.reason === "string" && errors[data.reason] ? errors[data.reason] : "Galaxy 地图暂时无法启动。");
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  useEffect(() => {
    if (engine !== "loading") return;
    const timeout = window.setTimeout(() => {
      setEngine("failed");
      setMessage("Godot 游戏启动超时（15 秒）。请确认 Galaxy 已导出，再重试。");
    }, 15_000);
    return () => window.clearTimeout(timeout);
  }, [engine, attempt]);

  function retry() {
    setEngine("loading");
    setMessage("正在重新启动 Galaxy…");
    setAttempt((value) => value + 1);
  }

  function focus() {
    frame.current?.focus();
    frame.current?.contentWindow?.postMessage({ source: "galaxy-reader", type: "focus" }, window.location.origin);
  }

  return (
    <main className="galaxy-shell">
      <header className="galaxy-header">
        <Link href="/" className="galaxy-home-link">← Crescent 首页</Link>
        <a href="#galaxy-evidence-title">直接阅读观测资料 ↓</a>
      </header>
      <section className="galaxy-intro">
        <h1>那颗星星不在星图上</h1>
      </section>
      <section className="galaxy-play" aria-label="Galaxy 游戏">
        <div className="galaxy-hud">
          <strong>{state.finished ? "调查完成" : scenes[state.scene]}</strong>
          <span>手记 {state.evidence.length}/6{state.scene === 3 && ` · 归档 ${state.round}/3`}</span>
          <button type="button" onClick={focus} disabled={engine !== "ready"}>用键盘操作</button>
        </div>
        <iframe
          key={attempt}
          ref={frame}
          title="Galaxy Godot 独立游戏"
          src={attempt === 0 ? "/galaxy/index.html" : `/galaxy/index.html?attempt=${attempt}`}
          className="galaxy-frame"
          onError={() => { setEngine("failed"); setMessage("游戏页面未能加载；请确认 Galaxy 已导出。"); }}
        />
        <p className="galaxy-status" role={engine === "failed" ? "alert" : "status"}>{message}</p>
        {engine === "failed" && <button type="button" onClick={retry}>重试 Godot</button>}
      </section>
      <section className="galaxy-evidence" aria-labelledby="galaxy-evidence-title">
        <div>
          <p>FIELD NOTES / 可直接阅读</p>
          <h2 id="galaxy-evidence-title">证据与图解</h2>
          <p>下列内容为项目自写改述。页码指本地 PDF 物理页，不等于事实已核实；不会公开原 PDF。</p>
        </div>
        {evidenceError && <p role="alert">{evidenceError}</p>}
        <div className="galaxy-cards">
          {Object.entries(evidence).map(([id, item]) => (
            <details key={id}>
              <summary><span>{id}</span> {item.title}<small>{state.evidence.includes(id) ? "已收集" : item.kind === "optional" ? "可选" : "可查看"}</small></summary>
              <p>{item.summary}</p>
              <small>PDF 物理页：{item.pages.join("、")}</small>
            </details>
          ))}
        </div>
      </section>
        <footer className="galaxy-footer">人物对白为剧情改编，图示并非实测。进度保存在当前浏览器。 <a href="/galaxy/FONT-LICENSE.txt">字体许可</a></footer>
    </main>
  );
}
