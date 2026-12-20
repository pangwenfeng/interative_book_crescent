// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExplorationMap } from "./exploration-map";
import { SPAWN, type Position } from "@/lib/world";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function Harness({ onSelect }: { onSelect: (index: number, focus?: boolean) => void }) {
  const [position, setPosition] = useState<Position>(SPAWN);
  return <ExplorationMap scenes={[{ id: "a", type: "knowledge_card" }, { id: "b", type: "quiz" }]} completedIds={["a"]} activeIndex={0} position={position} onMove={setPosition} onSelect={onSelect} />;
}

async function openMap(selected = vi.fn()) {
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(<Harness onSelect={selected} />); });
  const frame = document.querySelector<HTMLIFrameElement>("iframe")!;
  const send = vi.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => {});
  const emit = (data: unknown, origin = window.location.origin, source: Window = frame.contentWindow!) =>
    window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
  return { root, frame, send, emit };
}

afterEach(() => { document.body.innerHTML = ""; vi.useRealTimers(); });

describe("exploration map interaction", () => {
  it("shows loading without an SVG fallback and disables touch controls until Godot is ready", async () => {
    const { root, frame, send } = await openMap();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("正在启动 Godot");
    expect(frame.hidden).toBe(true);
    expect(document.querySelector(".world-map")).toBeNull();
    const button = document.querySelector<HTMLButtonElement>('[aria-label="向右移动"]')!;
    expect(button.disabled).toBe(true);
    await act(async () => { button.click(); });
    expect(send).not.toHaveBeenCalled();
    await act(async () => { root.unmount(); });
  });

  it("accepts only the own frame and relays touch, movement and scene selection once ready", async () => {
    const selected = vi.fn();
    const { root, frame, send, emit } = await openMap(selected);
    await act(async () => { emit({ source: "other", type: "ready" }); });
    expect(frame.hidden).toBe(true);
    await act(async () => { emit({ source: "crescent-godot", type: "ready" }, "https://invalid.example"); });
    expect(frame.hidden).toBe(true);
    await act(async () => { emit({ source: "crescent-godot", type: "ready" }, window.location.origin, window); });
    expect(frame.hidden).toBe(true);
    await act(async () => { emit({ source: "crescent-godot", type: "ready" }); });
    expect(frame.hidden).toBe(false);
    expect(document.querySelector(".world-map")).toBeNull();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: "state", scenes: [{ type: "knowledge_card", completed: true, locked: false }, { type: "quiz", completed: false, locked: false }] }), window.location.origin);
    await act(async () => { document.querySelector<HTMLButtonElement>('[aria-label="向右移动"]')!.click(); });
    expect(send).toHaveBeenCalledWith({ source: "crescent-reader", type: "move", direction: "right" }, window.location.origin);
    await act(async () => { document.querySelector<HTMLButtonElement>('[aria-label="进入当前关卡"]')!.click(); });
    expect(send).toHaveBeenCalledWith({ source: "crescent-reader", type: "enter" }, window.location.origin);
    await act(async () => { emit({ source: "crescent-godot", type: "move", x: 99, y: 7 }); });
    await act(async () => { emit({ source: "crescent-godot", type: "select", index: 99, focus: true }); });
    expect(selected).not.toHaveBeenCalled();
    await act(async () => { emit({ source: "crescent-godot", type: "select", index: 1, focus: true }); });
    expect(selected).toHaveBeenCalledWith(1, true);
    await act(async () => { emit({ source: "crescent-godot", type: "empty" }); });
    expect(document.querySelector('[role="status"]')?.textContent).toContain("当前位置没有关卡");
    await act(async () => { root.unmount(); });
  });

  it("reports startup failures as alerts, removes controls and retries the actual frame", async () => {
    const { root, frame, emit } = await openMap();
    await act(async () => { emit({ source: "crescent-godot", type: "error", reason: "webassembly_unavailable" }); });
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("浏览器不支持 WebAssembly");
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("未切换备用地图");
    expect(frame.hidden).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('[aria-label="向右移动"]')!.disabled).toBe(true);
    expect(document.querySelector(".world-map")).toBeNull();
    await act(async () => { document.querySelector<HTMLButtonElement>(".godot-error button")!.click(); });
    const retried = document.querySelector<HTMLIFrameElement>("iframe")!;
    expect(retried).not.toBe(frame);
    expect(retried.getAttribute("src")).toBe("/godot/index.html?attempt=1");
    expect(document.querySelector('[role="alert"]')).toBeNull();
    expect(document.querySelector('[role="status"]')?.textContent).toContain("正在启动");
    await act(async () => { emit({ source: "crescent-godot", type: "ready" }); });
    expect(retried.hidden).toBe(true);
    await act(async () => { root.unmount(); });
  });

  it("reports a timeout explicitly and does not time out a successful engine", async () => {
    vi.useFakeTimers();
    const { root, frame } = await openMap();
    await act(async () => { vi.advanceTimersByTime(14999); });
    expect(document.querySelector('[role="alert"]')).toBeNull();
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("启动超时（15 秒）");
    expect(document.querySelector(".world-map")).toBeNull();
    await act(async () => { document.querySelector<HTMLButtonElement>(".godot-error button")!.click(); });
    const retried = document.querySelector<HTMLIFrameElement>("iframe")!;
    expect(retried).not.toBe(frame);
    await act(async () => {
      window.dispatchEvent(new MessageEvent("message", { data: { source: "crescent-godot", type: "ready" }, origin: window.location.origin, source: retried.contentWindow! }));
    });
    await act(async () => { vi.advanceTimersByTime(15000); });
    expect(retried.hidden).toBe(false);
    expect(document.querySelector('[role="alert"]')).toBeNull();
    await act(async () => { root.unmount(); });
  });
});
