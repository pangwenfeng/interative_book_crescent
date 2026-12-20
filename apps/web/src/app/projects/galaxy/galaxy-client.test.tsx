// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import GalaxyClient from "./galaxy-client";

vi.mock("next/link", () => ({ default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a> }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => { document.body.innerHTML = ""; vi.unstubAllGlobals(); vi.useRealTimers(); });

async function render(data: unknown = { E1: { title: "倍率可辨圆面", summary: "独立改述", pages: [16, 22], kind: "observation" } }, ok = true) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok, json: async () => data }));
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<GalaxyClient />));
  return root;
}

async function emit(data: unknown, origin = window.location.origin) {
  const frame = document.querySelector("iframe")!;
  await act(async () => {
    window.dispatchEvent(new MessageEvent("message", { data, origin, source: frame.contentWindow }));
  });
}

describe("Galaxy project reader", () => {
  it("shows authored evidence and only accepts state from the same-origin game frame", async () => {
    const root = await render();
    expect(document.querySelector("summary")?.textContent).toContain("倍率可辨圆面");
    expect(document.querySelector(".galaxy-cards")?.textContent).toContain("16、22");
    await emit({ source: "galaxy-godot", type: "state", scene: 2, evidence: ["E1", "E2"], round: 1, finished: false }, "https://invalid.test");
    expect(document.querySelector(".galaxy-status")?.textContent).toContain("正在启动");
    await emit({ source: "galaxy-godot", type: "state", scene: 2, evidence: ["E1", "E2"], round: 1, finished: false });
    expect(document.querySelector(".galaxy-hud")?.textContent).toContain("夜空");
    expect(document.querySelector(".galaxy-hud")?.textContent).toContain("2/6");
    expect(document.querySelector("summary")?.textContent).toContain("已收集");
    await emit({ source: "galaxy-godot", type: "state", scene: 3, evidence: ["E1", "E2", "E4", "E5"], round: 3, finished: true });
    expect(document.querySelector(".galaxy-hud")?.textContent).toContain("调查完成");
    await act(async () => root.unmount());
  });

  it("reports malformed evidence, game failure and timeout with an explicit retry", async () => {
    vi.useFakeTimers();
    const root = await render({ E1: { title: "bad" } });
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("尚未导出");
    await emit({ source: "galaxy-godot", type: "error", reason: "start_failed" });
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("启动失败");
    const retry = [...document.querySelectorAll("button")].find((button) => button.textContent === "重试 Godot")!;
    await act(async () => retry.click());
    expect(document.querySelector("iframe")?.getAttribute("src")).toContain("attempt=1");
    await act(async () => vi.advanceTimersByTime(15_000));
    expect(document.querySelector(".galaxy-status")?.textContent).toContain("超时");
    await act(async () => root.unmount());
  });
});
