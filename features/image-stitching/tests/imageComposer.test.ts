import { describe, expect, it } from "vitest";
import { composeImages } from "@/features/image-stitching/engine/imageComposer";
import type { StitchImageInput } from "@/features/image-stitching/types/stitching.types";

function solid(
  id: string,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a = 255
): StitchImageInput {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = a;
  }
  return { id, name: id, width: w, height: h, rgba };
}

function pixelAt(
  rgba: Uint8ClampedArray,
  width: number,
  x: number,
  y: number
): [number, number, number, number] {
  const i = (y * width + x) * 4;
  return [rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0, rgba[i + 3] ?? 0];
}

describe("composeImages", () => {
  it("places two images side by side without scaling", () => {
    const a = solid("a", 20, 10, 255, 0, 0);
    const b = solid("b", 20, 10, 0, 0, 255);
    const result = composeImages({
      images: [a, b],
      positions: new Map([
        ["a", { x: 0, y: 0 }],
        ["b", { x: 15, y: 0 }],
      ]),
      connectedIds: ["a", "b"],
      unconnectedIds: [],
      qualityScore: 1,
      pairMatches: [],
      warnings: [],
    });
    expect(result.width).toBe(35);
    expect(result.height).toBe(10);
    expect(result.rgba[0]).toBe(255);
    const last = (result.width * result.height - 1) * 4;
    expect(result.rgba[last + 2]).toBe(255);
  });

  it("leaves uncovered L-shape corner fully transparent (Alpha=0), not black", () => {
    // Horizontal strip + vertical strip → rectangular bbox with empty corner
    const a = solid("a", 40, 20, 200, 50, 50);
    const b = solid("b", 20, 40, 50, 50, 200);
    const result = composeImages({
      images: [a, b],
      positions: new Map([
        ["a", { x: 0, y: 0 }],
        ["b", { x: 0, y: 10 }],
      ]),
      connectedIds: ["a", "b"],
      unconnectedIds: [],
      qualityScore: 1,
      pairMatches: [],
      warnings: [],
    });

    expect(result.width).toBe(40);
    expect(result.height).toBe(50);

    // Covered by A (top-right of horizontal strip)
    expect(pixelAt(result.rgba, result.width, 39, 0)).toEqual([200, 50, 50, 255]);
    // Covered by B (bottom-left of vertical strip)
    expect(pixelAt(result.rgba, result.width, 0, 49)).toEqual([50, 50, 200, 255]);
    // Uncovered corner (right of vertical, below horizontal) → Alpha=0
    const gap = pixelAt(result.rgba, result.width, 39, 49);
    expect(gap[3]).toBe(0);
    expect(gap[0]).toBe(0);
    expect(gap[1]).toBe(0);
    expect(gap[2]).toBe(0);
  });

  it("preserves true black source pixels as opaque (Alpha=255)", () => {
    const black = solid("black", 10, 10, 0, 0, 0);
    const red = solid("red", 10, 10, 255, 0, 0);
    const result = composeImages({
      images: [black, red],
      positions: new Map([
        ["black", { x: 0, y: 0 }],
        ["red", { x: 10, y: 0 }],
      ]),
      connectedIds: ["black", "red"],
      unconnectedIds: [],
      qualityScore: 1,
      pairMatches: [],
      warnings: [],
    });

    expect(pixelAt(result.rgba, result.width, 0, 0)).toEqual([0, 0, 0, 255]);
    expect(pixelAt(result.rgba, result.width, 5, 5)).toEqual([0, 0, 0, 255]);
    expect(pixelAt(result.rgba, result.width, 15, 5)).toEqual([255, 0, 0, 255]);
  });

  it("does not remove black pixels by color — only uncovered cells are transparent", () => {
    const black = solid("blk", 8, 8, 0, 0, 0);
    const result = composeImages({
      images: [black],
      positions: new Map([["blk", { x: 0, y: 0 }]]),
      connectedIds: ["blk"],
      unconnectedIds: [],
      qualityScore: 1,
      pairMatches: [],
      warnings: [],
    });
    for (let y = 0; y < result.height; y++) {
      for (let x = 0; x < result.width; x++) {
        expect(pixelAt(result.rgba, result.width, x, y)).toEqual([0, 0, 0, 255]);
      }
    }
  });
});
