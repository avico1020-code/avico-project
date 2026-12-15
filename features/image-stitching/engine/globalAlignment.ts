import type { GraphEdge } from "@/features/image-stitching/types/stitching.types";

/**
 * Least-squares global position optimization over all reliable edges.
 * Anchor image stays at (0,0). Translation-only.
 */
export function optimizePositions(
  imageIds: string[],
  seed: Map<string, { x: number; y: number }>,
  edges: GraphEdge[],
  iterations = 40
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  for (const id of imageIds) {
    const s = seed.get(id) ?? { x: 0, y: 0 };
    positions.set(id, { x: s.x, y: s.y });
  }
  if (imageIds.length === 0) return positions;

  const anchor = imageIds[0]!;
  positions.set(anchor, { x: 0, y: 0 });

  const relevant = edges.filter((e) => positions.has(e.aId) && positions.has(e.bId));

  for (let iter = 0; iter < iterations; iter++) {
    const acc = new Map<string, { x: number; y: number; w: number }>();
    for (const id of imageIds) {
      acc.set(id, { x: 0, y: 0, w: 0 });
    }
    // Soft-pin anchor
    {
      const a = acc.get(anchor)!;
      a.x += 0;
      a.y += 0;
      a.w += 1000;
    }

    for (const e of relevant) {
      const w = Math.max(0.05, e.confidence);
      const pa = positions.get(e.aId)!;
      const pb = positions.get(e.bId)!;

      // Target: pb ≈ pa + (dx, dy)
      const ta = acc.get(e.aId)!;
      ta.x += w * (pb.x - e.dx);
      ta.y += w * (pb.y - e.dy);
      ta.w += w;

      const tb = acc.get(e.bId)!;
      tb.x += w * (pa.x + e.dx);
      tb.y += w * (pa.y + e.dy);
      tb.w += w;
    }

    for (const id of imageIds) {
      const a = acc.get(id)!;
      if (a.w <= 0) continue;
      if (id === anchor) {
        positions.set(id, { x: 0, y: 0 });
      } else {
        positions.set(id, { x: a.x / a.w, y: a.y / a.w });
      }
    }
  }

  return positions;
}

/** Snap to integer pixel placements (avoids resampling). */
export function snapPositionsToInteger(
  positions: Map<string, { x: number; y: number }>
): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  for (const [id, p] of positions) {
    out.set(id, { x: Math.round(p.x), y: Math.round(p.y) });
  }
  return out;
}
