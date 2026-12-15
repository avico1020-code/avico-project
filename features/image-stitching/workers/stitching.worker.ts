/// <reference lib="webworker" />

import { loadOpenCv } from "../engine/opencvLoader";
import { runStitchPipeline } from "../engine/stitchPipeline";
import type {
  StitchError,
  WorkerInMessage,
  WorkerOutMessage,
} from "../types/stitching.types";

const cancelFlags = new Map<string, { cancelled: boolean }>();

function post(msg: WorkerOutMessage) {
  self.postMessage(msg);
}

self.onmessage = async (event: MessageEvent<WorkerInMessage>) => {
  const data = event.data;
  if (data.type === "cancel") {
    const flag = cancelFlags.get(data.requestId);
    if (flag) flag.cancelled = true;
    return;
  }

  if (data.type !== "stitch") return;

  const flag = { cancelled: false };
  cancelFlags.set(data.requestId, flag);

  try {
    // Immediate feedback — never stay silent while OpenCV loads
    post({
      type: "progress",
      requestId: data.requestId,
      progress: {
        stage: "loading_images",
        progress: 0.02,
        message: "טוען תמונות...",
      },
    });

    let cv: unknown;
    post({
      type: "progress",
      requestId: data.requestId,
      progress: {
        stage: "detecting_features",
        progress: 0.05,
        message: "מכין מנוע זיהוי...",
      },
    });

    try {
      // Short timeout: aerial screenshots work well with NCC fallback
      cv = await loadOpenCv(data.opencvUrl, 8_000);
    } catch {
      cv = undefined;
    }

    if (flag.cancelled) {
      post({
        type: "error",
        requestId: data.requestId,
        error: { code: "CANCELLED", message: "פעולת העיבוד בוטלה." },
      });
      return;
    }

    const result = await runStitchPipeline(data.images, {
      cv,
      preferOrb: Boolean(cv),
      signal: flag,
      onProgress: (progress) => {
        post({ type: "progress", requestId: data.requestId, progress });
      },
    });

    if (flag.cancelled) {
      post({
        type: "error",
        requestId: data.requestId,
        error: { code: "CANCELLED", message: "פעולת העיבוד בוטלה." },
      });
      return;
    }

    post({ type: "result", requestId: data.requestId, result });
  } catch (err) {
    const error = normalizeError(err);
    post({ type: "error", requestId: data.requestId, error });
  } finally {
    cancelFlags.delete(data.requestId);
  }
};

function normalizeError(err: unknown): StitchError {
  if (err && typeof err === "object" && "code" in err && "message" in err) {
    const e = err as StitchError;
    return {
      code: e.code,
      message: e.message,
      imageIds: e.imageIds,
    };
  }
  if (err instanceof Error && err.message === "CANCELLED") {
    return { code: "CANCELLED", message: "פעולת העיבוד בוטלה." };
  }
  return {
    code: "UNKNOWN",
    message: err instanceof Error ? err.message : "שגיאה לא צפויה בעיבוד.",
  };
}

export {};
