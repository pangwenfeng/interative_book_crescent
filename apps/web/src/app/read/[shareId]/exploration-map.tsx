"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { findNodeAt, getWorldNodes, WORLD_TILES, type Direction, type Position } from "@/lib/world";

const startupTimeout = 15000;
const startupErrors: Record<string, string> = {
  webassembly_unavailable: "浏览器不支持 WebAssembly，无法启动地图。",
  loader_unavailable: "Godot 浏览器加载器未能加载。",
  start_failed: "Godot 运行时启动失败。",
  frame_failed: "Godot 地图页面未能加载。",
};

export function ExplorationMap({ scenes, completedIds, activeIndex, position, onMove, onSelect }: {
  scenes: { id: string; type: string; label?: string; locked?: boolean }[];
  completedIds: string[];
  activeIndex: number;
  position: Position;
  onMove: (position: Position) => void;
  onSelect: (index: number, focus?: boolean) => void;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [engine, setEngine] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("走到发光节点，按 Enter 或 E 查看地点；也可直接点击。");
  const state = useRef({ scenes, completedIds, activeIndex, position });
  const callbacks = useRef({ onMove, onSelect });
  const nodes = getWorldNodes(scenes.length);
  const currentNode = findNodeAt(nodes, position);
  const currentLabel = currentNode >= 0 ? scenes[currentNode].label ?? sceneLabel(scenes[currentNode].type) : "";
  const currentMessage = message.startsWith("发现：") && !message.startsWith(`发现：${currentLabel}。`) ? "按 Enter 或 E 进入。" : message;

  const fail = useCallback((reason: string) => {
    setEngine("failed");
    setError(reason);
  }, []);

  const send = useCallback((data: Record<string, unknown>) => {
    frameRef.current?.contentWindow?.postMessage({ source: "crescent-reader", ...data }, window.location.origin);
  }, []);

  const sendState = useCallback(() => {
    const current = state.current;
    send({
      type: "state", active: current.activeIndex, position: current.position,
      reduced: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
      scenes: current.scenes.slice(0, 12).map((scene) => ({
        type: scene.type, completed: current.completedIds.includes(scene.id), locked: !!scene.locked,
      })),
    });
  }, [send]);

  useEffect(() => {
    function receive(event: MessageEvent<unknown>) {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow || !event.data || typeof event.data !== "object") return;
      const data = event.data as Record<string, unknown>;
      if (data.source !== "crescent-godot") return;
      if (data.type === "ready") {
        setEngine("ready");
        setError("");
        sendState();
      } else if (data.type === "error") {
        fail(typeof data.reason === "string" && Object.hasOwn(startupErrors, data.reason) ? startupErrors[data.reason] : "Godot 地图启动失败。");
      } else if (data.type === "move" && typeof data.x === "number" && typeof data.y === "number" && Number.isInteger(data.x) && Number.isInteger(data.y)) {
        const next = { x: data.x, y: data.y };
        if (WORLD_TILES[next.y]?.[next.x] !== ".") return;
        callbacks.current.onMove(next);
      } else if (data.type === "select" && typeof data.index === "number" && Number.isInteger(data.index) && data.index >= 0 && data.index < state.current.scenes.length) {
        const index = data.index;
        const scene = state.current.scenes[index];
        setMessage(`发现：${scene.label ?? sceneLabel(scene.type)}。按 Enter 或 E 进入。`);
        if (data.focus === true) callbacks.current.onSelect(index, true);
        else callbacks.current.onSelect(index);
      } else if (data.type === "blocked") {
        setMessage("前方无法通行，试试另一条路。");
      } else if (data.type === "empty") {
        setMessage("当前位置没有关卡，请走到发光节点。");
      }
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [fail, sendState]);

  useEffect(() => {
    if (engine !== "loading") return;
    const timeout = window.setTimeout(() => fail(`Godot 地图启动超时（${startupTimeout / 1000} 秒）。`), startupTimeout);
    return () => window.clearTimeout(timeout);
  }, [attempt, engine, fail]);

  useEffect(() => {
    state.current = { scenes, completedIds, activeIndex, position };
    callbacks.current = { onMove, onSelect };
    if (engine === "ready") sendState();
  }, [scenes, completedIds, activeIndex, position, onMove, onSelect, engine, sendState]);

  function move(direction: Direction) {
    if (engine === "ready") send({ type: "move", direction });
  }

  function enter() {
    if (engine === "ready") send({ type: "enter" });
  }

  function focusMap() {
    if (engine === "ready") {
      frameRef.current?.focus({ preventScroll: true });
      send({ type: "focus" });
    }
  }

  function retry() {
    setError("");
    setEngine("loading");
    setAttempt((current) => current + 1);
  }

  return (
    <section className="exploration" aria-labelledby="exploration-title">
      <div className="exploration-heading">
        <div><p className="eyebrow">WORLD MAP / 01</p><h2 id="exploration-title">探索地图</h2></div>
        <span className="map-legend"><i /> 线索 <i /> 已完成 <i /> 机关</span>
      </div>
      <iframe key={attempt} ref={frameRef} className="godot-frame" title="Godot 像素探索地图" src={attempt === 0 ? "/godot/index.html" : `/godot/index.html?attempt=${attempt}`} hidden={engine !== "ready"} onError={() => fail(startupErrors.frame_failed)} />
      {engine === "loading" && <div className="godot-state" role="status">正在启动 Godot 地图…</div>}
      {engine === "failed" && <div className="godot-state godot-error" role="alert"><strong>地图不可用</strong><p>{error}</p><p>未切换备用地图；可重试，或继续使用下方的关卡导航。</p><button type="button" className="submit-answer" onClick={retry}>重试 Godot 地图</button></div>}
      <div className="world-controls" id="world-controls">
        <div><strong>WASD / 方向键</strong> 移动 <span>·</span> <strong>Enter / E</strong> 进入</div>
        <div className="direction-pad" aria-label="触屏移动控制">
          {([["left", "←"], ["up", "↑"], ["down", "↓"], ["right", "→"]] as const).map(([direction, symbol]) => (
            <button type="button" key={direction} disabled={engine !== "ready"} aria-label={`向${direction === "left" ? "左" : direction === "up" ? "上" : direction === "down" ? "下" : "右"}移动`} onClick={() => { move(direction); focusMap(); }}>{symbol}</button>
          ))}
          <button type="button" disabled={engine !== "ready"} aria-label="进入当前关卡" onClick={enter}>进入</button>
        </div>
      </div>
      {engine === "ready" && <p className="map-message" role="status">{currentNode >= 0 ? `当前位置：${currentLabel} · ${currentMessage}` : message}</p>}
    </section>
  );
}

export function sceneLabel(type: string): string {
  if (type === "knowledge_card") return "知识卡";
  if (type === "step_animation") return "事件机关";
  if (type === "quiz") return "终点谜题";
  if (type === "matching_game") return "配对支线";
  return "探索";
}
