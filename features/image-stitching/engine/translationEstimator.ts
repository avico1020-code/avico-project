import { STITCH_CONFIG } from "@/features/image-stitching/engine/algorithmConfig";
import type { Point2, Translation } from "@/features/image-stitching/types/stitching.types";

export type MatchPair = { a: Point2; b: Point2 };

export type TranslationEstimate = Translation & {
  inliers: MatchPair[];
  inlierCount: number;
  inlierRatio: number;
  alignmentError: number;
  spreadRatio: number;
};

/**
 * RANSAC for pure translation: model is (dx, dy) = b - a.
 * No homography / affine warping.
 */
export function estimateTranslationRansac(
  matches: MatchPair[],
  options?: {
    tolerance?: number;
    iterations?: number;
    minInliers?: number;
  }
): TranslationEstimate | null {
  if (matches.length < 4) return null;

  const tolerance = options?.tolerance ?? STITCH_CONFIG.translationToleranceDetect;
  const iterations = options?.iterations ?? Math.min(800, Math.max(100, matches.length * 4));
  const minInliers = options?.minInliers ?? STITCH_CONFIG.minInliers;

  let best: TranslationEstimate | null = null;

  for (let iter = 0; iter < iterations; iter++) {
    const seed = matches[Math.floor(Math.random() * matches.length)]!;
    const dx = seed.b.x - seed.a.x;
    const dy = seed.b.y - seed.a.y;
    const inliers: MatchPair[] = [];
    let errSum = 0;

    for (const m of matches) {
      const ex = m.b.x - m.a.x - dx;
      const ey = m.b.y - m.a.y - dy;
      const err = Math.hypot(ex, ey);
      if (err <= tolerance) {
        inliers.push(m);
        errSum += err;
      }
    }

    if (inliers.length < minInliers) continue;
    if (!best || inliers.length > best.inlierCount) {
      // Refine by median of inlier vectors
      const refined = medianTranslation(inliers);
      const refinedInliers: MatchPair[] = [];
      let refinedErr = 0;
      for (const m of inliers) {
        const ex = m.b.x - m.a.x - refined.dx;
        const ey = m.b.y - m.a.y - refined.dy;
        const err = Math.hypot(ex, ey);
        if (err <= tolerance * 1.5) {
          refinedInliers.push(m);
          refinedErr += err;
        }
      }
      if (refinedInliers.length < minInliers) continue;
      best = {
        dx: refined.dx,
        dy: refined.dy,
        inliers: refinedInliers,
        inlierCount: refinedInliers.length,
        inlierRatio: refinedInliers.length / matches.length,
        alignmentError: refinedErr / refinedInliers.length,
        spreadRatio: computeSpreadRatio(refinedInliers),
      };
    }
  }

  return best;
}

function medianTranslation(inliers: MatchPair[]): Translation {
  const dxs = inliers.map((m) => m.b.x - m.a.x).sort((a, b) => a - b);
  const dys = inliers.map((m) => m.b.y - m.a.y).sort((a, b) => a - b);
  const mid = Math.floor(dxs.length / 2);
  const dx = dxs.length % 2 === 0 ? (dxs[mid - 1]! + dxs[mid]!) / 2 : dxs[mid]!;
  const dy = dys.length % 2 === 0 ? (dys[mid - 1]! + dys[mid]!) / 2 : dys[mid]!;
  return { dx, dy };
}

function computeSpreadRatio(inliers: MatchPair[]): number {
  if (inliers.length < 2) return 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const m of inliers) {
    minX = Math.min(minX, m.a.x);
    maxX = Math.max(maxX, m.a.x);
    minY = Math.min(minY, m.a.y);
    maxY = Math.max(maxY, m.a.y);
  }
  const span = Math.hypot(maxX - minX, maxY - minY);
  // Normalize loosely by typical image diagonal proxy from points
  const diag = span + 1;
  return Math.min(1, span / diag);
}

/** Consensus of translation vectors via histogram binning (fallback). */
export function consensusTranslation(vectors: Translation[], binSize = 2): Translation | null {
  if (vectors.length === 0) return null;
  const bins = new Map<string, { count: number; dx: number[]; dy: number[] }>();
  for (const v of vectors) {
    const key = `${Math.round(v.dx / binSize)}_${Math.round(v.dy / binSize)}`;
    const entry = bins.get(key) ?? { count: 0, dx: [], dy: [] };
    entry.count += 1;
    entry.dx.push(v.dx);
    entry.dy.push(v.dy);
    bins.set(key, entry);
  }
  let best: { count: number; dx: number[]; dy: number[] } | null = null;
  for (const entry of bins.values()) {
    if (!best || entry.count > best.count) best = entry;
  }
  if (!best) return null;
  const mid = Math.floor(best.dx.length / 2);
  const dxs = best.dx.sort((a, b) => a - b);
  const dys = best.dy.sort((a, b) => a - b);
  return {
    dx: dxs.length % 2 === 0 ? (dxs[mid - 1]! + dxs[mid]!) / 2 : dxs[mid]!,
    dy: dys.length % 2 === 0 ? (dys[mid - 1]! + dys[mid]!) / 2 : dys[mid]!,
  };
}
