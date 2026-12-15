import type { GraphEdge } from "@/features/image-stitching/types/stitching.types";

export type ComponentInfo = {
  /** image id -> placement relative to an arbitrary origin inside the component */
  positions: Map<string, { x: number; y: number }>;
  imageIds: string[];
};

/**
 * Maximum spanning tree by confidence, then place nodes by walking tree edges.
 * Returns connected components (usually one).
 */
export function buildComponentsFromEdges(imageIds: string[], edges: GraphEdge[]): ComponentInfo[] {
  const parent = new Map<string, string>();
  const rank = new Map<string, number>();
  for (const id of imageIds) {
    parent.set(id, id);
    rank.set(id, 0);
  }

  const find = (x: string): string => {
    const p = parent.get(x)!;
    if (p !== x) {
      const root = find(p);
      parent.set(x, root);
      return root;
    }
    return x;
  };

  const union = (a: string, b: string): boolean => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false;
    const rankA = rank.get(ra)!;
    const rankB = rank.get(rb)!;
    if (rankA < rankB) parent.set(ra, rb);
    else if (rankA > rankB) parent.set(rb, ra);
    else {
      parent.set(rb, ra);
      rank.set(ra, rankA + 1);
    }
    return true;
  };

  const sorted = [...edges].sort((e1, e2) => e2.confidence - e1.confidence);
  const mst: GraphEdge[] = [];
  for (const edge of sorted) {
    if (union(edge.aId, edge.bId)) {
      mst.push(edge);
    }
  }

  // Group by root
  const groups = new Map<string, string[]>();
  for (const id of imageIds) {
    const root = find(id);
    const list = groups.get(root) ?? [];
    list.push(id);
    groups.set(root, list);
  }

  const adj = new Map<string, GraphEdge[]>();
  for (const e of mst) {
    const la = adj.get(e.aId) ?? [];
    la.push(e);
    adj.set(e.aId, la);
    const lb = adj.get(e.bId) ?? [];
    lb.push(e);
    adj.set(e.bId, lb);
  }

  const components: ComponentInfo[] = [];
  for (const ids of groups.values()) {
    const anchor = ids[0]!;
    const positions = new Map<string, { x: number; y: number }>();
    positions.set(anchor, { x: 0, y: 0 });
    const queue = [anchor];
    const visited = new Set<string>([anchor]);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curPos = positions.get(cur)!;
      for (const edge of adj.get(cur) ?? []) {
        const next = edge.aId === cur ? edge.bId : edge.aId;
        if (visited.has(next)) continue;
        // edge stores B relative to A: pos(B) = pos(A) + (dx, dy)
        let nextPos: { x: number; y: number };
        if (edge.aId === cur) {
          nextPos = { x: curPos.x + edge.dx, y: curPos.y + edge.dy };
        } else {
          nextPos = { x: curPos.x - edge.dx, y: curPos.y - edge.dy };
        }
        positions.set(next, nextPos);
        visited.add(next);
        queue.push(next);
      }
    }
    components.push({ positions, imageIds: ids });
  }

  components.sort((a, b) => b.imageIds.length - a.imageIds.length);
  return components;
}

/** Loop consistency: average residual when composing alternate paths. */
export function measureLoopConsistency(
  positions: Map<string, { x: number; y: number }>,
  edges: GraphEdge[]
): number {
  if (edges.length === 0) return 0;
  let total = 0;
  let count = 0;
  for (const e of edges) {
    const pa = positions.get(e.aId);
    const pb = positions.get(e.bId);
    if (!pa || !pb) continue;
    const predDx = pb.x - pa.x;
    const predDy = pb.y - pa.y;
    total += Math.hypot(predDx - e.dx, predDy - e.dy);
    count += 1;
  }
  return count > 0 ? total / count : 0;
}
