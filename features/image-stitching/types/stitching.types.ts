export type StitchStage =
  | "idle"
  | "loading_images"
  | "detecting_features"
  | "checking_overlaps"
  | "computing_positions"
  | "validating_alignment"
  | "composing"
  | "preparing_download"
  | "done"
  | "error"
  | "cancelled";

export type StitchErrorCode =
  | "TOO_FEW_IMAGES"
  | "UNSUPPORTED_FORMAT"
  | "CORRUPT_IMAGE"
  | "DUPLICATE_IMAGES"
  | "INSUFFICIENT_OVERLAP"
  | "UNCONNECTED_IMAGE"
  | "DISCONNECTED_COMPONENTS"
  | "ZOOM_MISMATCH"
  | "LOW_CONFIDENCE"
  | "MATCH_CONFLICT"
  | "OUT_OF_MEMORY"
  | "CANVAS_TOO_LARGE"
  | "OPENCV_LOAD_FAILED"
  | "CANCELLED"
  | "UNKNOWN";

export type Point2 = { x: number; y: number };

export type Translation = { dx: number; dy: number };

export type StitchImageInput = {
  id: string;
  name: string;
  width: number;
  height: number;
  /** RGBA pixel buffer, length = width * height * 4 */
  rgba: Uint8ClampedArray;
  /** Optional crop applied before stitching (pixels from each edge) */
  crop?: { top: number; right: number; bottom: number; left: number };
};

export type PairMatchResult = {
  imageAId: string;
  imageBId: string;
  dx: number;
  dy: number;
  matchCount: number;
  inlierCount: number;
  inlierRatio: number;
  estimatedOverlap: number;
  alignmentError: number;
  confidence: number;
  accepted: boolean;
  reason?: string;
};

export type GraphEdge = {
  aId: string;
  bId: string;
  dx: number;
  dy: number;
  confidence: number;
  overlap: number;
  alignmentError: number;
};

export type ImagePlacement = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type StitchProgress = {
  stage: StitchStage;
  /** 0–1 real progress based on completed work units */
  progress: number;
  message: string;
};

export type StitchError = {
  code: StitchErrorCode;
  message: string;
  imageIds?: string[];
};

export type StitchResult = {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  placements: ImagePlacement[];
  connectedImageIds: string[];
  unconnectedImageIds: string[];
  qualityScore: number;
  pairMatches: PairMatchResult[];
  warnings: StitchError[];
};

export type WorkerInMessage =
  | { type: "stitch"; requestId: string; images: StitchImageInput[]; opencvUrl: string }
  | { type: "cancel"; requestId: string };

export type WorkerOutMessage =
  | { type: "progress"; requestId: string; progress: StitchProgress }
  | { type: "result"; requestId: string; result: StitchResult }
  | { type: "error"; requestId: string; error: StitchError };
