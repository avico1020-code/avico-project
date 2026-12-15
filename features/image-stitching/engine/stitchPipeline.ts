import { STAGE_MESSAGES, STITCH_CONFIG } from "@/features/image-stitching/engine/algorithmConfig";
import {
  type GrayImage,
  matchPairNcc,
  matchPairOrb,
  refineTranslationNcc,
} from "@/features/image-stitching/engine/featureMatcher";
import {
  optimizePositions,
  snapPositionsToInteger,
} from "@/features/image-stitching/engine/globalAlignment";
import { composeImages } from "@/features/image-stitching/engine/imageComposer";
import {
  buildComponentsFromEdges,
  measureLoopConsistency,
} from "@/features/image-stitching/engine/imageGraph";
import type {
  GraphEdge,
  PairMatchResult,
  StitchError,
  StitchImageInput,
  StitchProgress,
  StitchResult,
} from "@/features/image-stitching/types/stitching.types";
import {
  applyCrop,
  downscaleRgba,
  imageFingerprint,
  toGray,
} from "@/features/image-stitching/utils/imageUtils";

export type PipelineOptions = {
  cv?: unknown;
  preferOrb?: boolean;
  signal?: { cancelled: boolean };
  onProgress?: (progress: StitchProgress) => void;
};

function emit(
  onProgress: PipelineOptions["onProgress"],
  stage: StitchProgress["stage"],
  progress: number
) {
  onProgress?.({
    stage,
    progress: Math.min(1, Math.max(0, progress)),
    message: STAGE_MESSAGES[stage] ?? stage,
  });
}

function checkCancel(signal?: { cancelled: boolean }) {
  if (signal?.cancelled) {
    const err = new Error("CANCELLED") as Error & { code: string };
    err.code = "CANCELLED";
    throw err;
  }
}

export async function runStitchPipeline(
  rawImages: StitchImageInput[],
  options: PipelineOptions = {}
): Promise<StitchResult> {
  const { onProgress, signal } = options;
  emit(onProgress, "loading_images", 0.02);
  checkCancel(signal);

  if (rawImages.length < 2) {
    throw makeError("TOO_FEW_IMAGES", "יש להעלות לפחות שתי תמונות.");
  }

  const images: StitchImageInput[] = rawImages.map((img) => {
    if (img.crop) {
      const cropped = applyCrop(img.rgba, img.width, img.height, img.crop);
      return {
        ...img,
        rgba: cropped.rgba,
        width: cropped.width,
        height: cropped.height,
        crop: undefined,
      };
    }
    return img;
  });

  // Duplicates
  const fingerprints = new Map<string, string>();
  const duplicateIds: string[] = [];
  for (const img of images) {
    const fp = imageFingerprint(img.rgba, img.width, img.height);
    const existing = [...fingerprints.entries()].find(([, v]) => v === fp);
    if (existing) {
      duplicateIds.push(img.id);
    } else {
      fingerprints.set(img.id, fp);
    }
  }
  if (duplicateIds.length > 0) {
    throw makeError(
      "DUPLICATE_IMAGES",
      "נמצאו תמונות זהות לחלוטין. הסירו כפילויות ונסו שוב.",
      duplicateIds
    );
  }

  // Zoom mismatch warning heuristic by area ratio
  const warnings: StitchError[] = [];
  const areas = images.map((i) => i.width * i.height);
  const minA = Math.min(...areas);
  const maxA = Math.max(...areas);
  if (minA > 0 && maxA / minA > STITCH_CONFIG.maxAreaRatioForZoomWarn) {
    warnings.push({
      code: "ZOOM_MISMATCH",
      message:
        "נראה שהתמונות צולמו ברמות זום שונות או בגדלים שונים מאוד. החיבור עלול להיות לא מדויק.",
    });
  }

  // Detection scale: OpenCV ORB uses configured scale; NCC on large
  // screenshots must also downscale or the UI appears frozen.
  const maxDim = Math.max(...images.map((img) => Math.max(img.width, img.height)));
  const scale = options.cv
    ? STITCH_CONFIG.detectScale
    : maxDim > 900
      ? 0.35
      : maxDim > 500
        ? 0.5
        : 1;
  const work = images.map((img) => {
    const scaled = downscaleRgba(img.rgba, img.width, img.height, scale);
    return {
      id: img.id,
      full: img,
      scaled,
      gray: {
        id: img.id,
        width: scaled.width,
        height: scaled.height,
        gray: toGray(scaled.rgba, scaled.width, scaled.height),
        fullWidth: img.width,
        fullHeight: img.height,
        scale,
      } satisfies GrayImage,
    };
  });

  emit(onProgress, "detecting_features", 0.08);
  checkCancel(signal);

  const pairMatches: PairMatchResult[] = [];
  const edges: GraphEdge[] = [];
  const n = work.length;
  const totalPairs = (n * (n - 1)) / 2;
  let donePairs = 0;
  const useOrb = Boolean(options.cv && options.preferOrb !== false);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      checkCancel(signal);
      await Promise.resolve();
      const A = work[i]!;
      const B = work[j]!;
      let estimate = useOrb
        ? matchPairOrb(options.cv as Parameters<typeof matchPairOrb>[0], A.scaled, B.scaled, scale)
        : null;

      if (!estimate) {
        const searchFraction =
          Math.max(A.gray.fullWidth, A.gray.fullHeight) > 1200 ? 0.7 : 0.85;
        estimate = matchPairNcc(A.gray, B.gray, searchFraction);
      }

      donePairs += 1;
      const pairProgress = 0.08 + (donePairs / totalPairs) * 0.45;
      emit(
        onProgress,
        donePairs < totalPairs / 2 ? "detecting_features" : "checking_overlaps",
        pairProgress
      );

      if (!estimate) {
        pairMatches.push({
          imageAId: A.id,
          imageBId: B.id,
          dx: 0,
          dy: 0,
          matchCount: 0,
          inlierCount: 0,
          inlierRatio: 0,
          estimatedOverlap: 0,
          alignmentError: Infinity,
          confidence: 0,
          accepted: false,
          reason: "לא נמצאה חפיפה מספקת",
        });
        continue;
      }

      emit(onProgress, "validating_alignment", pairProgress);
      const refined = refineTranslationNcc(A.gray, B.gray, {
        dx: estimate.dx,
        dy: estimate.dy,
      });
      const dx = refined.dx;
      const dy = refined.dy;
      const alignmentError = Math.max(0, 1 - refined.score) * 4;
      const confidence = Math.min(1, estimate.confidence * 0.7 + Math.max(0, refined.score) * 0.3);

      const accepted =
        confidence >= 0.4 &&
        estimate.estimatedOverlap >= STITCH_CONFIG.minOverlapRatio &&
        alignmentError <= 8;

      const result: PairMatchResult = {
        imageAId: A.id,
        imageBId: B.id,
        dx,
        dy,
        matchCount: estimate.matchCount,
        inlierCount: estimate.inlierCount,
        inlierRatio: estimate.inlierRatio,
        estimatedOverlap: estimate.estimatedOverlap,
        alignmentError,
        confidence,
        accepted,
        reason: accepted ? undefined : "התאמה ברמת ודאות נמוכה",
      };
      pairMatches.push(result);

      if (accepted) {
        edges.push({
          aId: A.id,
          bId: B.id,
          dx,
          dy,
          confidence,
          overlap: estimate.estimatedOverlap,
          alignmentError,
        });
      }
    }
  }

  emit(onProgress, "computing_positions", 0.6);
  checkCancel(signal);

  if (edges.length === 0) {
    throw makeError(
      "INSUFFICIENT_OVERLAP",
      "לא נמצאה חפיפה מספקת בין התמונות. ודאו שיש חפיפה של כ־30%–50% ואותה רמת זום."
    );
  }

  const imageIds = images.map((i) => i.id);
  const components = buildComponentsFromEdges(imageIds, edges);
  const main = components[0]!;
  const unconnected = components.slice(1).flatMap((c) => c.imageIds);
  // Also any ids missing from main (shouldn't happen)
  for (const id of imageIds) {
    if (!main.positions.has(id) && !unconnected.includes(id)) {
      unconnected.push(id);
    }
  }

  if (main.imageIds.length < 2) {
    throw makeError("INSUFFICIENT_OVERLAP", "לא ניתן לחבר לפחות שתי תמונות באופן אמין.");
  }

  if (components.length > 1) {
    warnings.push({
      code: "DISCONNECTED_COMPONENTS",
      message: `נמצאו ${components.length} קבוצות תמונות שאינן מחוברות זו לזו. חוברו רק הקבוצה הגדולה ביותר.`,
      imageIds: unconnected,
    });
  } else if (unconnected.length > 0) {
    warnings.push({
      code: "UNCONNECTED_IMAGE",
      message: "חלק מהתמונות לא הצליחו להתחבר — החפיפה אינה מספקת או שההתאמה אינה אמינה.",
      imageIds: unconnected,
    });
  }

  const mainEdges = edges.filter((e) => main.positions.has(e.aId) && main.positions.has(e.bId));
  let positions = optimizePositions(main.imageIds, main.positions, mainEdges);
  const loopErr = measureLoopConsistency(positions, mainEdges);
  if (loopErr > 8) {
    warnings.push({
      code: "MATCH_CONFLICT",
      message: "קיימת סתירה בין מספר התאמות. ייתכן עיוות קל במיקומים.",
    });
  }

  positions = snapPositionsToInteger(positions);

  const qualityScore =
    mainEdges.length === 0 ? 0 : mainEdges.reduce((s, e) => s + e.confidence, 0) / mainEdges.length;

  if (qualityScore < 0.5) {
    warnings.push({
      code: "LOW_CONFIDENCE",
      message: "איכות ההתאמה הכוללת נמוכה. מומלץ לבדוק את התוצאה בקפידה.",
    });
  }

  emit(onProgress, "composing", 0.82);
  checkCancel(signal);

  try {
    const result = composeImages({
      images,
      positions,
      connectedIds: main.imageIds.filter((id) => positions.has(id)),
      unconnectedIds: unconnected,
      qualityScore,
      pairMatches,
      warnings,
    });
    emit(onProgress, "preparing_download", 0.96);
    emit(onProgress, "done", 1);
    return result;
  } catch (err) {
    if (err instanceof Error && err.message === "CANVAS_TOO_LARGE") {
      throw makeError(
        "CANVAS_TOO_LARGE",
        "התמונה הסופית גדולה ממגבלות הדפדפן. צמצמו את מספר התמונות או את הרזולוציה (ללא הקטנה אוטומטית על ידי הכלי)."
      );
    }
    if (err instanceof RangeError) {
      throw makeError("OUT_OF_MEMORY", "אין מספיק זיכרון לביצוע הפעולה.");
    }
    throw err;
  }
}

function makeError(
  code: StitchError["code"],
  message: string,
  imageIds?: string[]
): Error & StitchError {
  const err = new Error(message) as Error & StitchError;
  err.code = code;
  err.message = message;
  err.imageIds = imageIds;
  return err;
}
