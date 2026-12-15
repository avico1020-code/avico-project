/** Central algorithm knobs — tune here after real aerial screenshot tests. */
export const STITCH_CONFIG = {
  orbFeatures: 5000,
  orbScaleFactor: 1.2,
  orbLevels: 8,
  ratioTest: 0.75,
  minInliers: 20,
  minInlierRatio: 0.35,
  /** Inlier tolerance at detection resolution (pixels). */
  translationToleranceDetect: 2,
  /** Target residual at full resolution after refinement. */
  finalAlignmentErrorTarget: 2,
  /** Detection work scale (0.25–1). Offsets are scaled back to full res. */
  detectScale: 0.5,
  minOverlapRatio: 0.08,
  recommendedOverlapMin: 0.3,
  recommendedOverlapMax: 0.5,
  /** Relative area ratio above which zoom is considered mismatched. */
  maxAreaRatioForZoomWarn: 1.35,
  /** NCC refinement search radius at full resolution (pixels). */
  nccRefineRadius: 4,
  nccBlockSize: 64,
  /** Spatial spread: reject if inliers span less than this fraction of overlap. */
  minInlierSpreadRatio: 0.15,
  /** Soft browser canvas pixel budget (width * height). */
  maxCanvasPixels: 16_777_216,
  maxImages: 40,
  supportedMimeTypes: ["image/png", "image/jpeg", "image/jpg", "image/webp"] as const,
} as const;

export const STAGE_MESSAGES: Record<string, string> = {
  loading_images: "טוען תמונות...",
  detecting_features: "מזהה נקודות משותפות...",
  checking_overlaps: "בודק חפיפות...",
  computing_positions: "מחשב מיקום תמונות...",
  validating_alignment: "מבצע בקרת התאמה...",
  composing: "מחבר תמונות...",
  preparing_download: "מכין תמונה להורדה...",
};
