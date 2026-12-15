import { describe, expect, it } from "vitest";
import { runStitchPipeline } from "@/features/image-stitching/engine/stitchPipeline";
import type { StitchImageInput } from "@/features/image-stitching/types/stitching.types";

function makeSolid(
  id: string,
  width: number,
  height: number,
  rgb: [number, number, number]
): StitchImageInput {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = rgb[0];
    rgba[i * 4 + 1] = rgb[1];
    rgba[i * 4 + 2] = rgb[2];
    rgba[i * 4 + 3] = 255;
  }
  return { id, name: `${id}.png`, width, height, rgba };
}

/** Unique pattern so NCC can lock onto translation. */
function makePatternCanvas(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const v =
        ((x * 17 + y * 31) % 255) ^
        ((Math.floor(x / 7) * 40) & 255) ^
        ((Math.floor(y / 5) * 55) & 255);
      rgba[i] = v;
      rgba[i + 1] = (v * 3) % 255;
      rgba[i + 2] = (255 - v) % 255;
      rgba[i + 3] = 255;
    }
  }
  return rgba;
}

function cropRgba(
  src: Uint8ClampedArray,
  srcW: number,
  x0: number,
  y0: number,
  w: number,
  h: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcRow = ((y0 + y) * srcW + x0) * 4;
    out.set(src.subarray(srcRow, srcRow + w * 4), y * w * 4);
  }
  return out;
}

describe("runStitchPipeline", () => {
  it("rejects fewer than two images", async () => {
    await expect(runStitchPipeline([makeSolid("a", 10, 10, [1, 2, 3])])).rejects.toMatchObject({
      code: "TOO_FEW_IMAGES",
    });
  });

  it("rejects exact duplicates", async () => {
    const a = makeSolid("a", 32, 32, [10, 20, 30]);
    const b = makeSolid("b", 32, 32, [10, 20, 30]);
    await expect(runStitchPipeline([a, b])).rejects.toMatchObject({
      code: "DUPLICATE_IMAGES",
    });
  });

  it("stitches horizontal overlapping crops from one source (random order)", async () => {
    const W = 240;
    const H = 120;
    const source = makePatternCanvas(W, H);
    const tileW = 140;
    const tileH = 120;
    const tiles: StitchImageInput[] = [
      {
        id: "t2",
        name: "t2.png",
        width: tileW,
        height: tileH,
        rgba: cropRgba(source, W, 80, 0, tileW, tileH),
      },
      {
        id: "t0",
        name: "t0.png",
        width: tileW,
        height: tileH,
        rgba: cropRgba(source, W, 0, 0, tileW, tileH),
      },
      {
        id: "t1",
        name: "t1.png",
        width: tileW,
        height: tileH,
        rgba: cropRgba(source, W, 40, 0, tileW, tileH),
      },
    ];

    const result = await runStitchPipeline(tiles, { preferOrb: false });
    expect(result.connectedImageIds.length).toBe(3);
    expect(result.unconnectedImageIds.length).toBe(0);
    // tiles cover x=0..220 of a 240-wide source
    expect(result.width).toBeGreaterThanOrEqual(216);
    expect(result.height).toBeGreaterThanOrEqual(H - 4);

    // Placement of t1 relative to t0 should be ~40px in x
    const p0 = result.placements.find((p) => p.id === "t0")!;
    const p1 = result.placements.find((p) => p.id === "t1")!;
    const p2 = result.placements.find((p) => p.id === "t2")!;
    expect(Math.abs(p1.x - p0.x - 40)).toBeLessThanOrEqual(4);
    expect(Math.abs(p2.x - p0.x - 80)).toBeLessThanOrEqual(4);
  }, 60_000);

  it("stitches vertical overlap", async () => {
    const W = 100;
    const H = 200;
    const source = makePatternCanvas(W, H);
    const tiles: StitchImageInput[] = [
      {
        id: "bottom",
        name: "b.png",
        width: W,
        height: 120,
        rgba: cropRgba(source, W, 0, 70, W, 120),
      },
      {
        id: "top",
        name: "t.png",
        width: W,
        height: 120,
        rgba: cropRgba(source, W, 0, 0, W, 120),
      },
    ];
    const result = await runStitchPipeline(tiles, { preferOrb: false });
    expect(result.connectedImageIds.length).toBe(2);
    const top = result.placements.find((p) => p.id === "top")!;
    const bottom = result.placements.find((p) => p.id === "bottom")!;
    expect(Math.abs(bottom.y - top.y - 70)).toBeLessThanOrEqual(3);
  }, 60_000);

  it("reports failure when there is no overlap", async () => {
    const a = makePatternCanvas(80, 80);
    // completely different pattern
    const b = new Uint8ClampedArray(80 * 80 * 4);
    for (let i = 0; i < b.length; i += 4) {
      b[i] = (i * 13) % 255;
      b[i + 1] = (i * 7) % 255;
      b[i + 2] = (i * 3) % 255;
      b[i + 3] = 255;
    }
    await expect(
      runStitchPipeline(
        [
          { id: "a", name: "a.png", width: 80, height: 80, rgba: a },
          { id: "b", name: "b.png", width: 80, height: 80, rgba: b },
        ],
        { preferOrb: false }
      )
    ).rejects.toMatchObject({ code: "INSUFFICIENT_OVERLAP" });
  }, 60_000);

  it("supports cancel via signal", async () => {
    const W = 160;
    const H = 100;
    const source = makePatternCanvas(W, H);
    const tiles: StitchImageInput[] = [
      {
        id: "a",
        name: "a.png",
        width: 100,
        height: H,
        rgba: cropRgba(source, W, 0, 0, 100, H),
      },
      {
        id: "b",
        name: "b.png",
        width: 100,
        height: H,
        rgba: cropRgba(source, W, 40, 0, 100, H),
      },
    ];
    const signal = { cancelled: true };
    await expect(runStitchPipeline(tiles, { preferOrb: false, signal })).rejects.toMatchObject({
      code: "CANCELLED",
    });
  });
});
