import { describe, expect, it } from "vitest";
import { composeImages } from "@/features/image-stitching/engine/imageComposer";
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
    // leftmost pixel red
    expect(result.rgba[0]).toBe(255);
    // far right blue
    const last = (result.width * result.height - 1) * 4;
    expect(result.rgba[last + 2]).toBe(255);
  });
});
