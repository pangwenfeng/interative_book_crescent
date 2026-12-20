export type Position = { x: number; y: number };
export type Direction = "up" | "down" | "left" | "right";

export const WORLD_WIDTH = 15;
export const WORLD_HEIGHT = 9;
export const SPAWN: Position = { x: 1, y: 7 };

const nodePositions: Position[] = [
  { x: 3, y: 6 }, { x: 5, y: 6 }, { x: 7, y: 6 }, { x: 9, y: 6 },
  { x: 11, y: 6 }, { x: 13, y: 6 }, { x: 13, y: 4 }, { x: 11, y: 4 },
  { x: 9, y: 4 }, { x: 7, y: 4 }, { x: 5, y: 4 }, { x: 3, y: 4 },
];

export const WORLD_TILES = [
  "###############",
  "#....~~~~.....#",
  "#.^..~~~~..^..#",
  "#....~~~~.....#",
  "#.............#",
  "#...^.........#",
  "#.............#",
  "#......^......#",
  "###############",
];

export function getWorldNodes(count: number): Position[] {
  return nodePositions.slice(0, Math.max(0, Math.min(count, nodePositions.length)));
}

export function samePosition(first: Position, second: Position): boolean {
  return first.x === second.x && first.y === second.y;
}

export function findNodeAt(nodes: Position[], position: Position): number {
  return nodes.findIndex((node) => samePosition(node, position));
}

export function movePlayer(position: Position, direction: Direction): Position {
  const offsets: Record<Direction, Position> = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
    left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  };
  const offset = offsets[direction];
  const next = { x: position.x + offset.x, y: position.y + offset.y };
  const tile = WORLD_TILES[next.y]?.[next.x];
  return tile && tile !== "#" && tile !== "~" && tile !== "^" ? next : position;
}

export function directionForKey(key: string): Direction | null {
  const directions: Record<string, Direction> = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    w: "up", s: "down", a: "left", d: "right",
  };
  return directions[key] ?? directions[key.toLowerCase()] ?? null;
}

export function getGameProgress(scenes: { id: string }[], completedIds: string[]): number {
  if (scenes.length === 0) return 0;
  const completed = new Set(completedIds);
  return Math.round(scenes.filter((scene) => completed.has(scene.id)).length / scenes.length * 100);
}

export function restoreGameProgress(value: unknown, scenes: { id: string }[]): string[] {
  if (!Array.isArray(value)) return [];
  const known = new Set(scenes.map((scene) => scene.id));
  return [...new Set(value.filter((item): item is string => typeof item === "string" && known.has(item)))];
}
