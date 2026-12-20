import { describe, expect, it } from "vitest";
import { directionForKey, findNodeAt, getGameProgress, getWorldNodes, movePlayer, restoreGameProgress, SPAWN, WORLD_TILES } from "./world";

describe("pixel world", () => {
  it("provides distinct walkable nodes for every allowed scene and caps oversized input", () => {
    const nodes = getWorldNodes(99);
    expect(nodes).toHaveLength(12);
    expect(new Set(nodes.map((node) => `${node.x}:${node.y}`)).size).toBe(12);
    for (const node of nodes) expect(WORLD_TILES[node.y][node.x]).toBe(".");
    expect(getWorldNodes(-2)).toEqual([]);
  });

  it("moves a player, blocks water, rocks and borders, and normalizes keyboard controls", () => {
    expect(movePlayer(SPAWN, "right")).toEqual({ x: 2, y: 7 });
    expect(movePlayer({ x: 4, y: 4 }, "up")).toEqual({ x: 4, y: 3 });
    expect(movePlayer({ x: 4, y: 3 }, "right")).toEqual({ x: 4, y: 3 });
    expect(movePlayer({ x: 4, y: 4 }, "right")).toEqual({ x: 5, y: 4 });
    expect(movePlayer({ x: 4, y: 4 }, "down")).toEqual({ x: 4, y: 4 });
    expect(movePlayer({ x: 1, y: 1 }, "left")).toEqual({ x: 1, y: 1 });
    expect(directionForKey("ArrowUp")).toBe("up");
    expect(directionForKey("D")).toBe("right");
    expect(directionForKey("q")).toBeNull();
  });

  it("finds nodes, counts known completion once and recovers malformed progress safely", () => {
    const nodes = getWorldNodes(3);
    expect(findNodeAt(nodes, nodes[1])).toBe(1);
    expect(findNodeAt(nodes, SPAWN)).toBe(-1);
    const scenes = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(getGameProgress(scenes, ["a", "a", "missing"])).toBe(33);
    expect(getGameProgress([], ["a"])).toBe(0);
    expect(restoreGameProgress(["a", "a", "missing", 4], scenes)).toEqual(["a"]);
    expect(restoreGameProgress({ bad: "value" }, scenes)).toEqual([]);
  });
});
