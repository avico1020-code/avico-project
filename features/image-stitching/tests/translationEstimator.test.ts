import { describe, expect, it } from "vitest";
import { estimateTranslationRansac } from "@/features/image-stitching/engine/translationEstimator";

describe("estimateTranslationRansac", () => {
  it("recovers pure translation with outliers", () => {
    const matches = [];
    for (let i = 0; i < 40; i++) {
      const x = 10 + i * 3;
      const y = 20 + (i % 5) * 4;
      matches.push({
        a: { x, y },
        b: { x: x + 120, y: y - 35 },
      });
    }
    // outliers
    for (let i = 0; i < 8; i++) {
      matches.push({
        a: { x: i * 10, y: i * 10 },
        b: { x: 500 + i, y: 500 - i },
      });
    }

    const est = estimateTranslationRansac(matches, {
      tolerance: 2,
      minInliers: 15,
    });
    expect(est).not.toBeNull();
    expect(est!.dx).toBeCloseTo(120, 0);
    expect(est!.dy).toBeCloseTo(-35, 0);
    expect(est!.inlierCount).toBeGreaterThanOrEqual(30);
  });

  it("returns null when too few matches", () => {
    expect(estimateTranslationRansac([])).toBeNull();
  });
});
