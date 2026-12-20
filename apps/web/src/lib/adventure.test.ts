import { describe, expect, it } from "vitest";
import { getAdventure, getAdventureCopy, getClue, getSceneAccess, getStepOrder } from "./adventure";
import { bookSchema, createLocalDemoBook } from "./book";

const chapter = createLocalDemoBook("冒险", [{ id: "p1", text: "合成来源。", label: "第 1 段" }]).chapters[0];

describe("content-driven adventure", () => {
  it("orders clues, reconstruction and final gate without making movement a completion condition", () => {
    const [clue, sequence, gate] = chapter.scenes;
    const initial = getAdventure(chapter, []);
    expect(initial.phase).toBe("clues");
    expect(initial.next?.id).toBe(clue.id);
    expect(getSceneAccess(sequence, initial)).toMatchObject({ locked: true });
    expect(getSceneAccess(gate, initial)).toMatchObject({ locked: true });
    const found = getAdventure(chapter, [clue.id]);
    expect(getSceneAccess(sequence, found).locked).toBe(false);
    expect(getSceneAccess(gate, found).locked).toBe(true);
    const solved = getAdventure(chapter, [clue.id, sequence.id]);
    expect(solved.phase).toBe("gate");
    expect(getSceneAccess(gate, solved).locked).toBe(false);
    expect(getAdventure(chapter, [clue.id, sequence.id, gate.id]).phase).toBe("complete");
    expect(getClue(chapter, clue)?.sources[0].quote).toContain("合成来源");
  });

  it("keeps matching optional, handles chapters without prerequisites and shuffles real step indexes", () => {
    const quiz = chapter.scenes.find((scene) => scene.type === "quiz")!;
    const minimal = { ...chapter, scenes: [quiz] };
    expect(getAdventure(minimal, []).phase).toBe("gate");
    expect(getSceneAccess(quiz, getAdventure(minimal, [])).locked).toBe(false);
    expect(getStepOrder(2)).toEqual([1, 0]);
    expect(getStepOrder(5)).toEqual([1, 3, 0, 2, 4]);
    const matching = { id: "m", type: "matching_game" as const, title: "配对", pairs: [{ term: "甲", description: "乙" }, { term: "丙", description: "丁" }] };
    const side = getAdventure({ ...chapter, scenes: [...chapter.scenes, matching] }, chapter.scenes.map((scene) => scene.id));
    expect(side.phase).toBe("complete");
    expect(side.matching).toEqual([matching]);
    expect(getSceneAccess(matching, side).locked).toBe(false);
  });

  it("uses chapter-specific mission copy and falls back to the actual chapter for old books", () => {
    expect(getAdventureCopy(chapter).mission).toContain(chapter.title);
    expect(getAdventureCopy({ ...chapter, game: { mission: "找出水如何上升", briefing: "从水汽开始", gate_prompt: "解释蒸发" } })).toEqual({ mission: "找出水如何上升", briefing: "从水汽开始", gate: "解释蒸发" });
    const book = createLocalDemoBook("冒险", [{ id: "p1", text: "合成来源。", label: "第 1 段" }]);
    expect(bookSchema.safeParse({ ...book, chapters: [{ ...chapter, game: { mission: "任务", briefing: "线索", gate_prompt: "终点", script: "invalid" } }] }).success).toBe(false);
  });
});
