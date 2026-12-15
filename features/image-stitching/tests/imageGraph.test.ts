import { describe, expect, it } from "vitest";
import {
  optimizePositions,
  snapPositionsToInteger,
} from "@/features/image-stitching/engine/globalAlignment";
import {
  buildComponentsFromEdges,
  measureLoopConsistency,
} from "@/features/image-stitching/engine/imageGraph";
import type { GraphEdge } from "@/features/image-stitching/types/stitching.types";

describe("image graph + global alignment", () => {
  it("places L-shaped tiles from unordered edges", () => {
    const ids = ["a", "b", "c"];
    const edges: GraphEdge[] = [
      {
        aId: "a",
        bId: "b",
        dx: 100,
        dy: 0,
        confidence: 0.9,
        overlap: 0.4,
        alignmentError: 0.5,
      },
      {
        aId: "a",
        bId: "c",
        dx: 0,
        dy: 80,
        confidence: 0.85,
        overlap: 0.35,
        alignmentError: 0.6,
      },
      {
        aId: "b",
        bId: "c",
        dx: -100,
        dy: 80,
        confidence: 0.7,
        overlap: 0.2,
        alignmentError: 1,
      },
    ];

    const components = buildComponentsFromEdges(ids, edges);
    expect(components).toHaveLength(1);
    const seed = components[0]!.positions;
    const optimized = snapPositionsToInteger(optimizePositions(ids, seed, edges));

    const a = optimized.get("a")!;
    const b = optimized.get("b")!;
    const c = optimized.get("c")!;
    expect(b.x - a.x).toBeCloseTo(100, 0);
    expect(b.y - a.y).toBeCloseTo(0, 0);
    expect(c.x - a.x).toBeCloseTo(0, 0);
    expect(c.y - a.y).toBeCloseTo(80, 0);

    const loop = measureLoopConsistency(optimized, edges);
    expect(loop).toBeLessThan(2);
  });

  it("detects disconnected components", () => {
    const ids = ["a", "b", "c", "d"];
    const edges: GraphEdge[] = [
      {
        aId: "a",
        bId: "b",
        dx: 50,
        dy: 0,
        confidence: 0.9,
        overlap: 0.4,
        alignmentError: 0.2,
      },
      {
        aId: "c",
        bId: "d",
        dx: 40,
        dy: 0,
        confidence: 0.9,
        overlap: 0.4,
        alignmentError: 0.2,
      },
    ];
    const components = buildComponentsFromEdges(ids, edges);
    expect(components.length).toBe(2);
  });
});
