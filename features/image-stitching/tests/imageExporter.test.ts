import { describe, expect, it } from "vitest";
import { composeImages } from "@/features/image-stitching/engine/imageComposer";
import {
  encodeRgbaPng,
  pngHasAlphaChannel,
  rgbaToPngBlob,
} from "@/features/image-stitching/engine/imageExporter";
import type { StitchImageInput } from "@/features/image-stitching/types/stitching.types";

function solid(
  id: string,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number
): StitchImageInput {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = 255;
  }
  return { id, name: id, width: w, height: h, rgba };
}

describe("PNG alpha export", () => {
  it("encodeRgbaPng writes IHDR color type 6 (RGBA with alpha)", async () => {
    const rgba = new Uint8ClampedArray([
      255,
      0,
      0,
      255, // opaque red
      0,
      0,
      0,
      0, // transparent
      0,
      0,
      0,
      255, // opaque true black
      0,
      255,
      0,
      0, // transparent green RGB (alpha 0)
    ]);
    const png = await encodeRgbaPng(rgba, 2, 2);
    expect(pngHasAlphaChannel(png)).toBe(true);
    // PNG signature
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(png[25]).toBe(6);
  });

  it("rgbaToPngBlob produces a PNG with alpha for an L-shaped stitch", async () => {
    const a = solid("a", 30, 15, 180, 40, 40);
    const b = solid("b", 15, 30, 40, 40, 180);
    const result = composeImages({
      images: [a, b],
      positions: new Map([
        ["a", { x: 0, y: 0 }],
        ["b", { x: 0, y: 8 }],
      ]),
      connectedIds: ["a", "b"],
      unconnectedIds: [],
      qualityScore: 1,
      pairMatches: [],
      warnings: [],
    });

    // Buffer still has transparent gap
    let transparentCount = 0;
    let opaqueBlackCount = 0;
    for (let i = 0; i < result.width * result.height; i++) {
      const aCh = result.rgba[i * 4 + 3] ?? 0;
      if (aCh === 0) {
        transparentCount++;
      }
      if (
        aCh === 255 &&
        result.rgba[i * 4] === 0 &&
        result.rgba[i * 4 + 1] === 0 &&
        result.rgba[i * 4 + 2] === 0
      ) {
        opaqueBlackCount++;
      }
    }
    expect(transparentCount).toBeGreaterThan(0);

    const blob = await rgbaToPngBlob(result.rgba, result.width, result.height);
    expect(blob.type).toBe("image/png");
    const buf = new Uint8Array(await blob.arrayBuffer());
    expect(pngHasAlphaChannel(buf)).toBe(true);
    // Sanity: no accidental “black fill” of the whole canvas
    expect(opaqueBlackCount).toBe(0);
  });

  it("pngHasAlphaChannel rejects RGB-only IHDR color type 2", () => {
    // Minimal fake PNG header with color type 2 (truecolour, no alpha)
    const fake = new Uint8Array(26);
    fake.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
    fake[25] = 2;
    expect(pngHasAlphaChannel(fake)).toBe(false);
  });

  it("decoded PNG pixels keep Alpha=0 gaps and opaque true black", async () => {
    // 2×2: opaque black, transparent, opaque red, transparent
    const rgba = new Uint8ClampedArray([0, 0, 0, 255, 10, 20, 30, 0, 255, 0, 0, 255, 0, 0, 0, 0]);
    const png = await encodeRgbaPng(rgba, 2, 2);
    const decoded = await decodeRgbaPngFilter0(png, 2, 2);
    expect([...decoded]).toEqual([...rgba]);
  });
});

/** Decode filter-0 RGBA PNG produced by encodeRgbaPng (test helper). */
async function decodeRgbaPngFilter0(
  png: Uint8Array,
  width: number,
  height: number
): Promise<Uint8ClampedArray> {
  expect(pngHasAlphaChannel(png)).toBe(true);
  const idatChunks: Uint8Array[] = [];
  let offset = 8;
  while (offset + 8 <= png.length) {
    const len =
      ((png[offset]! << 24) |
        (png[offset + 1]! << 16) |
        (png[offset + 2]! << 8) |
        png[offset + 3]!) >>>
      0;
    const type = String.fromCharCode(
      png[offset + 4]!,
      png[offset + 5]!,
      png[offset + 6]!,
      png[offset + 7]!
    );
    const data = png.subarray(offset + 8, offset + 8 + len);
    if (type === "IDAT") {
      idatChunks.push(data);
    }
    if (type === "IEND") {
      break;
    }
    offset += 12 + len;
  }
  let idatLen = 0;
  for (const c of idatChunks) {
    idatLen += c.length;
  }
  const idat = new Uint8Array(idatLen);
  let o = 0;
  for (const c of idatChunks) {
    idat.set(c, o);
    o += c.length;
  }

  const ds = new DecompressionStream("deflate");
  const writer = ds.writable.getWriter();
  const input = new Uint8Array(idat.byteLength);
  input.set(idat);
  await writer.write(input);
  await writer.close();
  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    chunks.push(value);
  }
  let rawLen = 0;
  for (const c of chunks) {
    rawLen += c.length;
  }
  const raw = new Uint8Array(rawLen);
  let ro = 0;
  for (const c of chunks) {
    raw.set(c, ro);
    ro += c.length;
  }

  const stride = width * 4;
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    expect(raw[row]).toBe(0);
    out.set(raw.subarray(row + 1, row + 1 + stride), y * stride);
  }
  return out;
}
