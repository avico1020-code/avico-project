import { STITCH_CONFIG } from "@/features/image-stitching/engine/algorithmConfig";
import type {
  ImagePlacement,
  StitchImageInput,
  StitchResult,
} from "@/features/image-stitching/types/stitching.types";

export type ComposeInput = {
  images: StitchImageInput[];
  positions: Map<string, { x: number; y: number }>;
  connectedIds: string[];
  unconnectedIds: string[];
  qualityScore: number;
  pairMatches: StitchResult["pairMatches"];
  warnings: StitchResult["warnings"];
};

/**
 * Compose full-resolution images with integer translations only.
 * Overlaps: prefer pixels farther from image edges (interior wins).
 */
export function composeImages(input: ComposeInput): StitchResult {
  const byId = new Map(input.images.map((img) => [img.id, img]));
  const connected = input.connectedIds
    .map((id) => {
      const img = byId.get(id);
      const pos = input.positions.get(id);
      if (!img || !pos) return null;
      return { img, x: pos.x, y: pos.y };
    })
    .filter((v): v is { img: StitchImageInput; x: number; y: number } => v !== null);

  if (connected.length === 0) {
    throw new Error("CANVAS_EMPTY");
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of connected) {
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + c.img.width);
    maxY = Math.max(maxY, c.y + c.img.height);
  }

  const width = Math.max(1, Math.ceil(maxX - minX));
  const height = Math.max(1, Math.ceil(maxY - minY));
  const pixels = width * height;

  if (pixels > STITCH_CONFIG.maxCanvasPixels) {
    const err = new Error("CANVAS_TOO_LARGE");
    (err as Error & { width?: number; height?: number }).width = width;
    (err as Error & { width?: number; height?: number }).height = height;
    throw err;
  }

  const rgba = new Uint8ClampedArray(pixels * 4);
  const depth = new Float32Array(pixels);

  const placements: ImagePlacement[] = [];

  for (const c of connected) {
    const ox = Math.round(c.x - minX);
    const oy = Math.round(c.y - minY);
    placements.push({
      id: c.img.id,
      x: ox,
      y: oy,
      width: c.img.width,
      height: c.img.height,
    });

    const src = c.img.rgba;
    const w = c.img.width;
    const h = c.img.height;

    for (let y = 0; y < h; y++) {
      const dy = oy + y;
      if (dy < 0 || dy >= height) continue;
      for (let x = 0; x < w; x++) {
        const dx = ox + x;
        if (dx < 0 || dx >= width) continue;
        const si = (y * w + x) * 4;
        const alpha = src[si + 3]!;
        if (alpha < 8) continue;

        // Interior score: distance to nearest edge
        const edgeDist = Math.min(x, y, w - 1 - x, h - 1 - y);
        const score = edgeDist + alpha / 255;

        const di = dy * width + dx;
        if (score >= depth[di]!) {
          depth[di] = score;
          const oi = di * 4;
          rgba[oi] = src[si]!;
          rgba[oi + 1] = src[si + 1]!;
          rgba[oi + 2] = src[si + 2]!;
          rgba[oi + 3] = 255;
        }
      }
    }
  }

  const trimmed = trimTransparentBorders(rgba, width, height);

  return {
    width: trimmed.width,
    height: trimmed.height,
    rgba: trimmed.rgba,
    placements: placements.map((p) => ({
      ...p,
      x: p.x - trimmed.offsetX,
      y: p.y - trimmed.offsetY,
    })),
    connectedImageIds: input.connectedIds,
    unconnectedImageIds: input.unconnectedIds,
    qualityScore: input.qualityScore,
    pairMatches: input.pairMatches,
    warnings: input.warnings,
  };
}

function trimTransparentBorders(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): { rgba: Uint8ClampedArray; width: number; height: number; offsetX: number; offsetY: number } {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3]! > 0) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < 0) {
    return { rgba, width, height, offsetX: 0, offsetY: 0 };
  }
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  if (w === width && h === height) {
    return { rgba, width, height, offsetX: 0, offsetY: 0 };
  }
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const src = ((minY + y) * width + minX) * 4;
    out.set(rgba.subarray(src, src + w * 4), y * w * 4);
  }
  return { rgba: out, width: w, height: h, offsetX: minX, offsetY: minY };
}
