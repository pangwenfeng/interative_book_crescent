import type { Chapter, Scene } from "./book";

export type QuestPhase = "clues" | "sequence" | "gate" | "complete";

export function getAdventure(chapter: Chapter, completedIds: string[]) {
  const completed = new Set(completedIds);
  const clues = chapter.scenes.filter((scene) => scene.type === "knowledge_card");
  const sequence = chapter.scenes.find((scene) => scene.type === "step_animation");
  const gate = chapter.scenes.find((scene) => scene.type === "quiz");
  const matching = chapter.scenes.filter((scene) => scene.type === "matching_game");
  const collected = clues.filter((scene) => completed.has(scene.id));
  const sequenceDone = !sequence || completed.has(sequence.id);
  const gateDone = !gate || completed.has(gate.id);
  const phase: QuestPhase = collected.length < clues.length ? "clues" : !sequenceDone ? "sequence" : !gateDone ? "gate" : "complete";
  const objective = phase === "clues" ? `收集线索 ${collected.length} / ${clues.length}` :
    phase === "sequence" ? "重组事件，解开机关" : phase === "gate" ? "用证据回答终点谜题" : "任务完成：你已解开本章的核心问题";
  const next = phase === "clues" ? clues.find((scene) => !completed.has(scene.id)) :
    phase === "sequence" ? sequence : phase === "gate" ? gate : undefined;
  return { clues, collected, sequence, gate, matching, sequenceDone, gateDone, phase, objective, next };
}

export function getSceneAccess(scene: Scene, adventure: ReturnType<typeof getAdventure>): { locked: boolean; reason: string } {
  if (scene.type === "step_animation" && adventure.collected.length < adventure.clues.length) {
    return { locked: true, reason: `机关尚未开启：先收集剩余 ${adventure.clues.length - adventure.collected.length} 条线索。` };
  }
  if (scene.type === "quiz" && (!adventure.sequenceDone || adventure.collected.length < adventure.clues.length)) {
    return { locked: true, reason: adventure.sequence ? "终点尚未开启：先收集线索并正确重组事件。" : "终点尚未开启：先收集本章线索。" };
  }
  return { locked: false, reason: "" };
}

export function getClue(chapter: Chapter, scene: Scene) {
  if (scene.type !== "knowledge_card") return undefined;
  return chapter.concepts.find((concept) => concept.id === scene.concept_id);
}

export function getStepOrder(length: number): number[] {
  if (length < 2) return Array.from({ length }, (_, index) => index);
  return [...Array.from({ length }, (_, index) => index).filter((index) => index % 2 === 1),
    ...Array.from({ length }, (_, index) => index).filter((index) => index % 2 === 0)];
}

export function getAdventureCopy(chapter: Chapter) {
  return {
    mission: chapter.game?.mission || `弄清「${chapter.title}」的关键联系`,
    briefing: chapter.game?.briefing || chapter.summary,
    gate: chapter.game?.gate_prompt || "用本章线索与事件顺序，回答终点谜题。",
  };
}
