import { STITCH_CONFIG } from "@/features/image-stitching/engine/algorithmConfig";
import {
  estimateTranslationRansac,
  type MatchPair,
} from "@/features/image-stitching/engine/translationEstimator";
import type { Translation } from "@/features/image-stitching/types/stitching.types";
import { estimateOverlapRatio } from "@/features/image-stitching/utils/imageUtils";
import { safeDeleteMat } from "@/features/image-stitching/utils/memoryUtils";

export type GrayImage = {
  id: string;
  width: number;
  height: number;
  gray: Float32Array;
  /** Full-res dims for scaling offsets back */
  fullWidth: number;
  fullHeight: number;
  scale: number;
};

export type PairEstimate = {
  dx: number;
  dy: number;
  matchCount: number;
  inlierCount: number;
  inlierRatio: number;
  estimatedOverlap: number;
  alignmentError: number;
  confidence: number;
  method: "orb" | "ncc";
};

type CvMat = { delete: () => void; cols: number; rows: number };

type CvLike = {
  Mat: new () => CvMat;
  matFromImageData: (imageData: ImageData) => CvMat;
  cvtColor: (src: CvMat, dst: CvMat, code: number) => void;
  COLOR_RGBA2GRAY: number;
  ORB: new (
    nfeatures?: number,
    scaleFactor?: number,
    nlevels?: number
  ) => {
    detectAndCompute: (
      img: CvMat,
      mask: null,
      keypoints: { size: () => number; get: (i: number) => { pt: { x: number; y: number } } },
      descriptors: CvMat
    ) => void;
    delete: () => void;
  };
  KeyPointVector: new () => {
    size: () => number;
    get: (i: number) => { pt: { x: number; y: number } };
    delete: () => void;
  };
  BFMatcher: new (
    normType: number,
    crossCheck?: boolean
  ) => {
    knnMatch: (a: CvMat, b: CvMat, matches: unknown, k: number) => void;
    delete: () => void;
  };
  DMatchVectorVector: new () => {
    size: () => number;
    get: (i: number) => {
      size: () => number;
      get: (j: number) => { queryIdx: number; trainIdx: number; distance: number };
    };
    delete: () => void;
  };
  NORM_HAMMING: number;
};

/** ORB + BFMatcher + ratio test + translation RANSAC. */
export function matchPairOrb(
  cv: CvLike,
  a: { rgba: Uint8ClampedArray; width: number; height: number },
  b: { rgba: Uint8ClampedArray; width: number; height: number },
  scale: number
): PairEstimate | null {
  const matA = cv.matFromImageData(new ImageData(new Uint8ClampedArray(a.rgba), a.width, a.height));
  const matB = cv.matFromImageData(new ImageData(new Uint8ClampedArray(b.rgba), b.width, b.height));
  const grayA = new cv.Mat();
  const grayB = new cv.Mat();
  const kpA = new cv.KeyPointVector();
  const kpB = new cv.KeyPointVector();
  const descA = new cv.Mat();
  const descB = new cv.Mat();
  const matchesVec = new cv.DMatchVectorVector();
  const orb = new cv.ORB(
    STITCH_CONFIG.orbFeatures,
    STITCH_CONFIG.orbScaleFactor,
    STITCH_CONFIG.orbLevels
  );
  const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false);

  try {
    cv.cvtColor(matA, grayA, cv.COLOR_RGBA2GRAY);
    cv.cvtColor(matB, grayB, cv.COLOR_RGBA2GRAY);
    orb.detectAndCompute(grayA, null, kpA, descA);
    orb.detectAndCompute(grayB, null, kpB, descB);

    if (descA.cols === 0 || descB.cols === 0 || kpA.size() < 8 || kpB.size() < 8) {
      return null;
    }

    matcher.knnMatch(descA, descB, matchesVec, 2);
    const good: MatchPair[] = [];
    for (let i = 0; i < matchesVec.size(); i++) {
      const pair = matchesVec.get(i);
      if (pair.size() < 2) continue;
      const m0 = pair.get(0);
      const m1 = pair.get(1);
      if (m0.distance < STITCH_CONFIG.ratioTest * m1.distance) {
        const pa = kpA.get(m0.queryIdx).pt;
        const pb = kpB.get(m0.trainIdx).pt;
        good.push({ a: { x: pa.x, y: pa.y }, b: { x: pb.x, y: pb.y } });
      }
    }

    const est = estimateTranslationRansac(good);
    if (!est) return null;
    if (est.inlierRatio < STITCH_CONFIG.minInlierRatio) return null;
    if (est.spreadRatio < STITCH_CONFIG.minInlierSpreadRatio && est.inlierCount < 40) {
      return null;
    }

    const inv = 1 / scale;
    const dx = est.dx * inv;
    const dy = est.dy * inv;
    const overlap = estimateOverlapRatio(
      a.width / scale,
      a.height / scale,
      b.width / scale,
      b.height / scale,
      dx,
      dy
    );
    if (overlap < STITCH_CONFIG.minOverlapRatio) return null;

    const confidence = Math.min(
      1,
      est.inlierRatio * 0.5 +
        Math.min(1, est.inlierCount / 80) * 0.35 +
        Math.min(1, overlap / 0.4) * 0.15
    );

    return {
      dx,
      dy,
      matchCount: good.length,
      inlierCount: est.inlierCount,
      inlierRatio: est.inlierRatio,
      estimatedOverlap: overlap,
      alignmentError: est.alignmentError * inv,
      confidence,
      method: "orb",
    };
  } finally {
    safeDeleteMat(orb);
    safeDeleteMat(matcher);
    safeDeleteMat(matA);
    safeDeleteMat(matB);
    safeDeleteMat(grayA);
    safeDeleteMat(grayB);
    safeDeleteMat(kpA);
    safeDeleteMat(kpB);
    safeDeleteMat(descA);
    safeDeleteMat(descB);
    safeDeleteMat(matchesVec);
  }
}

/**
 * Multi-scale NCC translation search — used for unit tests and as fallback
 * when OpenCV is unavailable. Translation only.
 */
export function matchPairNcc(
  a: GrayImage,
  b: GrayImage,
  searchFraction = 0.85
): PairEstimate | null {
  // Coarse→fine, but never lock onto a weak false peak from aggressive downsampling.
  const scaleSteps = [0.5, 1];
  let best: { score: number; dx: number; dy: number } | null = null;

  for (const step of scaleSteps) {
    const aw = Math.max(8, Math.round(a.width * step));
    const ah = Math.max(8, Math.round(a.height * step));
    const bw = Math.max(8, Math.round(b.width * step));
    const bh = Math.max(8, Math.round(b.height * step));
    const ag = resizeGray(a.gray, a.width, a.height, aw, ah);
    const bg = resizeGray(b.gray, b.width, b.height, bw, bh);

    const maxDx = Math.floor(Math.max(aw, bw) * searchFraction);
    const maxDy = Math.floor(Math.max(ah, bh) * searchFraction);
    const pad = step < 0.9 ? 10 : 6;
    const strongBest = best !== null && best.score >= 0.55 ? best : null;
    const coarse: { dx0: number; dy0: number; dx1: number; dy1: number } = strongBest
      ? {
          dx0: Math.round(strongBest.dx * step) - pad,
          dy0: Math.round(strongBest.dy * step) - pad,
          dx1: Math.round(strongBest.dx * step) + pad,
          dy1: Math.round(strongBest.dy * step) + pad,
        }
      : { dx0: -maxDx, dy0: -maxDy, dx1: maxDx, dy1: maxDy };

    const stride = step < 0.9 ? 2 : 1;
    for (let dy = coarse.dy0; dy <= coarse.dy1; dy += stride) {
      for (let dx = coarse.dx0; dx <= coarse.dx1; dx += stride) {
        const score = nccAtOffset(ag, aw, ah, bg, bw, bh, dx, dy);
        if (score === null) continue;
        const fullDx = dx / step;
        const fullDy = dy / step;
        if (!best || score > best.score) {
          best = { score, dx: fullDx, dy: fullDy };
        }
      }
    }
  }

  if (!best || best.score < 0.55) return null;

  const dx = best.dx / a.scale;
  const dy = best.dy / a.scale;
  const overlap = estimateOverlapRatio(
    a.fullWidth,
    a.fullHeight,
    b.fullWidth,
    b.fullHeight,
    dx,
    dy
  );
  if (overlap < STITCH_CONFIG.minOverlapRatio) return null;

  return {
    dx,
    dy,
    matchCount: Math.round(best.score * 100),
    inlierCount: Math.round(best.score * 100),
    inlierRatio: best.score,
    estimatedOverlap: overlap,
    alignmentError: 1 - best.score,
    confidence: Math.min(1, best.score * 0.85 + overlap * 0.15),
    method: "ncc",
  };
}

function resizeGray(
  src: Float32Array,
  sw: number,
  sh: number,
  dw: number,
  dh: number
): Float32Array {
  if (sw === dw && sh === dh) return src;
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(sh - 1, Math.floor((y * sh) / dh));
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(sw - 1, Math.floor((x * sw) / dw));
      out[y * dw + x] = src[sy * sw + sx]!;
    }
  }
  return out;
}

function nccAtOffset(
  a: Float32Array,
  aw: number,
  ah: number,
  b: Float32Array,
  bw: number,
  bh: number,
  dx: number,
  dy: number
): number | null {
  const x0 = Math.max(0, dx);
  const y0 = Math.max(0, dy);
  const x1 = Math.min(aw, dx + bw);
  const y1 = Math.min(ah, dy + bh);
  const ow = x1 - x0;
  const oh = y1 - y0;
  if (ow < 12 || oh < 12) return null;

  let n = 0;
  let sumA = 0;
  let sumB = 0;
  let sumAA = 0;
  let sumBB = 0;
  let sumAB = 0;
  const step = Math.max(1, Math.floor(Math.min(ow, oh) / 48));

  for (let y = y0; y < y1; y += step) {
    const by = y - dy;
    for (let x = x0; x < x1; x += step) {
      const bx = x - dx;
      const va = a[y * aw + x]!;
      const vb = b[by * bw + bx]!;
      n += 1;
      sumA += va;
      sumB += vb;
      sumAA += va * va;
      sumBB += vb * vb;
      sumAB += va * vb;
    }
  }
  if (n < 30) return null;
  const meanA = sumA / n;
  const meanB = sumB / n;
  const num = sumAB - n * meanA * meanB;
  const den = Math.sqrt((sumAA - n * meanA * meanA) * (sumBB - n * meanB * meanB));
  if (den < 1e-6) return null;
  return num / den;
}

/** Sub-pixel-ish refine by local NCC around an offset (integer search). */
export function refineTranslationNcc(
  a: GrayImage,
  b: GrayImage,
  initial: Translation,
  radius = STITCH_CONFIG.nccRefineRadius
): Translation & { score: number } {
  const dx0 = Math.round(initial.dx * a.scale);
  const dy0 = Math.round(initial.dy * a.scale);
  let best = { dx: dx0, dy: dy0, score: -Infinity };
  for (let dy = dy0 - radius; dy <= dy0 + radius; dy++) {
    for (let dx = dx0 - radius; dx <= dx0 + radius; dx++) {
      const score = nccAtOffset(a.gray, a.width, a.height, b.gray, b.width, b.height, dx, dy);
      if (score !== null && score > best.score) {
        best = { dx, dy, score };
      }
    }
  }
  return {
    dx: best.dx / a.scale,
    dy: best.dy / a.scale,
    score: best.score,
  };
}
