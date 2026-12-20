// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReadPage from "./reader-client";
import { createLocalDemoBook } from "@/lib/book";

vi.mock("next/link", () => ({ default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a> }));
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span>{alt}</span> }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const book = createLocalDemoBook("测试冒险", [{ id: "p1", label: "原文第 1 段", text: "合成材料用于验证来源和互动，不代表真实事实。".repeat(3) }]);
const chapter = book.chapters[0];
const quiz = chapter.scenes.find((scene) => scene.type === "quiz");
if (!quiz || quiz.type !== "quiz") throw new Error("missing quiz fixture");

beforeEach(() => { window.localStorage.clear(); });
afterEach(() => { document.body.innerHTML = ""; vi.unstubAllGlobals(); });

async function openReader(progress?: unknown) {
  if (progress !== undefined) window.localStorage.setItem("crescent-progress:demo", JSON.stringify(progress));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => book }));
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(<ReadPage shareId="demo" />); });
  return root;
}

async function collectClue() {
  await act(async () => { document.querySelector<HTMLButtonElement>(".reader-scene .quiet-button")!.click(); });
}

async function solveSequence() {
  const sequence = chapter.scenes.find((scene) => scene.type === "step_animation");
  if (!sequence || sequence.type !== "step_animation") throw new Error("missing sequence fixture");
  const section = document.getElementById(`${sequence.id}-title`)!.closest("section")!;
  for (const step of sequence.steps) {
    const button = [...section.querySelectorAll<HTMLButtonElement>(".sequence-options button")].find((item) => item.textContent?.includes(step.text));
    if (!button) throw new Error("missing step option");
    await act(async () => { button.click(); });
  }
}

describe("pixel reader", () => {
  it("restores valid progress, opens a scene and keeps source text visible and escaped", async () => {
    const root = await openReader(["unknown", chapter.scenes[0].id, chapter.scenes[0].id]);
    expect(document.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe(String(Math.round(100 / chapter.scenes.length)));
    expect(document.querySelector(".source-quote")?.textContent).toContain("原文第 1 段");
    const nav = document.querySelector<HTMLButtonElement>(".quest-nav button:nth-child(2)")!;
    await act(async () => { nav.click(); });
    expect(nav.getAttribute("aria-current")).toBe("step");
    expect(document.querySelectorAll(".reader-main > div[hidden]")).toHaveLength(chapter.scenes.length - 1);
    expect(document.querySelector(".reader-scene:not([hidden]) script")).toBeNull();
    expect(document.querySelector(".reader-main > div:not([hidden]) .locked-scene")).toBeNull();
    await act(async () => { root.unmount(); });
  });

  it("locks the gate, requires a real clue and ordered events, and only completes a correct quiz", async () => {
    const root = await openReader({});
    const quizIndex = chapter.scenes.indexOf(quiz);
    await act(async () => { document.querySelectorAll<HTMLButtonElement>(".quest-nav button")[quizIndex].click(); });
    expect(document.querySelector(".reader-main > div:not([hidden]) .locked-scene")?.textContent).toContain("先收集线索");
    expect(document.querySelector(".quiz-options")).toBeNull();
    await act(async () => { document.querySelector<HTMLButtonElement>(".quest-nav button")!.click(); });
    await collectClue();
    expect(document.querySelector(".journal-list .found")?.textContent).toContain("来源片段 1");
    const sequenceIndex = chapter.scenes.findIndex((scene) => scene.type === "step_animation");
    await act(async () => { document.querySelectorAll<HTMLButtonElement>(".quest-nav button")[sequenceIndex].click(); });
    const sequence = chapter.scenes[sequenceIndex];
    if (sequence.type !== "step_animation") throw new Error("missing sequence fixture");
    const section = document.getElementById(`${sequence.id}-title`)!.closest("section")!;
    const wrongStep = [...section.querySelectorAll<HTMLButtonElement>(".sequence-options button")].find((item) => item.textContent?.includes(sequence.steps[1].text))!;
    await act(async () => { wrongStep.click(); });
    expect(section.querySelector('[role="status"]')?.textContent).toContain("还不能发生");
    expect(JSON.parse(window.localStorage.getItem("crescent-progress:demo")!)).toEqual([chapter.scenes[0].id]);
    await solveSequence();
    expect(JSON.parse(window.localStorage.getItem("crescent-progress:demo")!)).toEqual([chapter.scenes[0].id, sequence.id]);
    await act(async () => { document.querySelectorAll<HTMLButtonElement>(".quest-nav button")[quizIndex].click(); });
    const quizSection = document.getElementById(`${quiz.id}-title`)!.closest("section")!;
    const radios = quizSection.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    const wrong = quiz.answer_index === 0 ? 1 : 0;
    await act(async () => { radios[wrong].click(); });
    await act(async () => { quizSection.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); });
    expect(quizSection.querySelector('[role="status"]')?.textContent).toBe(quiz.incorrect_feedback);
    expect(JSON.parse(window.localStorage.getItem("crescent-progress:demo")!)).not.toContain(quiz.id);
    await act(async () => { radios[quiz.answer_index].click(); });
    await act(async () => { quizSection.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); });
    expect(quizSection.querySelector('[role="status"]')?.textContent).toBe(quiz.correct_feedback);
    expect(JSON.parse(window.localStorage.getItem("crescent-progress:demo")!)).toEqual([chapter.scenes[0].id, sequence.id, quiz.id]);
    expect(document.querySelector(".mission-reward")?.textContent).toContain(quiz.correct_feedback);
    await act(async () => { root.unmount(); });
  });

  it("shows an explicit unavailable state without rendering the map", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    const root = createRoot(document.body.appendChild(document.createElement("div")));
    await act(async () => { root.render(<ReadPage shareId="missing" />); });
    expect(document.querySelector(".reader-error")?.textContent).toContain("不存在");
    expect(document.querySelector(".world-map")).toBeNull();
    await act(async () => { root.unmount(); });
  });
});
