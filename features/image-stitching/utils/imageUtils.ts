import { STITCH_CONFIG } from "@/features/image-stitching/engine/algorithmConfig";

export function isSupportedImageFile(file: File): boolean {
  const type = file.type.toLowerCase();
  if ((STITCH_CONFIG.supportedMimeTypes as readonly string[]).includes(type)) {
    return true;
  }
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".webp")
  );
}

export function toGray(rgba: Uint8ClampedArray, width: number, height: number): Float32Array {
  const out = new Float32Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.299 * rgba[p]! + 0.587 * rgba[p + 1]! + 0.114 * rgba[p + 2]!;
  }
  return out;
}

export function downscaleRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  scale: number
): { rgba: Uint8ClampedArray; width: number; height: number } {
  if (scale >= 0.999) {
    return { rgba, width, height };
  }
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(height - 1, Math.floor(y / scale));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(width - 1, Math.floor(x / scale));
      const si = (sy * width + sx) * 4;
      const di = (y * w + x) * 4;
      out[di] = rgba[si]!;
      out[di + 1] = rgba[si + 1]!;
      out[di + 2] = rgba[si + 2]!;
      out[di + 3] = rgba[si + 3]!;
    }
  }
  return { rgba: out, width: w, height: h };
}

export function applyCrop(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  crop: { top: number; right: number; bottom: number; left: number }
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const left = Math.max(0, Math.floor(crop.left));
  const top = Math.max(0, Math.floor(crop.top));
  const right = Math.max(0, Math.floor(crop.right));
  const bottom = Math.max(0, Math.floor(crop.bottom));
  const w = Math.max(1, width - left - right);
  const h = Math.max(1, height - top - bottom);
  if (w === width && h === height) {
    return { rgba, width, height };
  }
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcRow = ((top + y) * width + left) * 4;
    const dstRow = y * w * 4;
    out.set(rgba.subarray(srcRow, srcRow + w * 4), dstRow);
  }
  return { rgba: out, width: w, height: h };
}

/** Simple fingerprint for exact-duplicate detection (downsampled mean RGB). */
export function imageFingerprint(rgba: Uint8ClampedArray, width: number, height: number): string {
  const stepsX = 8;
  const stepsY = 8;
  const parts: number[] = [];
  for (let gy = 0; gy < stepsY; gy++) {
    for (let gx = 0; gx < stepsX; gx++) {
      const x = Math.floor(((gx + 0.5) / stepsX) * width);
      const y = Math.floor(((gy + 0.5) / stepsY) * height);
      const i = (y * width + x) * 4;
      parts.push(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
    }
  }
  return parts.join(",");
}

export function formatDefaultExportName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  return `aerial_stitched_${yyyy}-${mm}-${dd}_${hh}-${mi}.png`;
}

export function estimateOverlapRatio(
  w1: number,
  h1: number,
  w2: number,
  h2: number,
  dx: number,
  dy: number
): number {
  // Image B origin relative to A at (dx, dy)
  const x0 = Math.max(0, dx);
  const y0 = Math.max(0, dy);
  const x1 = Math.min(w1, dx + w2);
  const y1 = Math.min(h1, dy + h2);
  const ow = Math.max(0, x1 - x0);
  const oh = Math.max(0, y1 - y0);
  const overlapArea = ow * oh;
  const minArea = Math.min(w1 * h1, w2 * h2);
  return minArea > 0 ? overlapArea / minArea : 0;
}
