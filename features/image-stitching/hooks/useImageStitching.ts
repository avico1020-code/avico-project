"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { downloadPngBlob, rgbaToPngBlob } from "@/features/image-stitching/engine/imageExporter";
import { runStitchPipeline } from "@/features/image-stitching/engine/stitchPipeline";
import type {
  StitchError,
  StitchImageInput,
  StitchProgress,
  StitchResult,
  WorkerOutMessage,
} from "@/features/image-stitching/types/stitching.types";
import {
  formatDefaultExportName,
  isSupportedImageFile,
} from "@/features/image-stitching/utils/imageUtils";
import { revokeUrl } from "@/features/image-stitching/utils/memoryUtils";

export type UploadedImage = {
  id: string;
  fileName: string;
  width: number;
  height: number;
  previewUrl: string;
  rgba: Uint8ClampedArray;
  crop?: { top: number; right: number; bottom: number; left: number };
};

function uid() {
  return `img_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

async function fileToUploaded(file: File): Promise<UploadedImage> {
  if (!isSupportedImageFile(file)) {
    throw Object.assign(new Error("פורמט קובץ אינו נתמך."), {
      code: "UNSUPPORTED_FORMAT",
    });
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("CANVAS");
    ctx.drawImage(bitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    const previewUrl = URL.createObjectURL(file);
    return {
      id: uid(),
      fileName: file.name || "clipboard.png",
      width: bitmap.width,
      height: bitmap.height,
      previewUrl,
      rgba: imageData.data,
    };
  } finally {
    bitmap.close();
  }
}

function toPayload(images: UploadedImage[]): StitchImageInput[] {
  return images.map((img) => ({
    id: img.id,
    name: img.fileName,
    width: img.width,
    height: img.height,
    rgba: img.rgba,
    crop: img.crop,
  }));
}

export function useImageStitching() {
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [progress, setProgress] = useState<StitchProgress | null>(null);
  const [result, setResult] = useState<StitchResult | null>(null);
  const [resultPreviewUrl, setResultPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<StitchError | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef<string | null>(null);
  const cancelFlagRef = useRef({ cancelled: false });
  const imagesRef = useRef(images);
  const resultPreviewUrlRef = useRef(resultPreviewUrl);
  imagesRef.current = images;
  resultPreviewUrlRef.current = resultPreviewUrl;

  const cleanupResultPreview = useCallback(() => {
    revokeUrl(resultPreviewUrlRef.current);
    setResultPreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      for (const img of imagesRef.current) {
        revokeUrl(img.previewUrl);
      }
      revokeUrl(resultPreviewUrlRef.current);
    };
  }, []);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      setError(null);
      const list = Array.from(files);
      const next: UploadedImage[] = [];
      for (const file of list) {
        try {
          next.push(await fileToUploaded(file));
        } catch (err) {
          setError({
            code: "UNSUPPORTED_FORMAT",
            message: err instanceof Error ? err.message : "קובץ תמונה פגום או לא נתמך.",
          });
        }
      }
      if (next.length) {
        setImages((prev) => [...prev, ...next]);
        setResult(null);
        cleanupResultPreview();
      }
    },
    [cleanupResultPreview]
  );

  const addFromClipboardBlob = useCallback(
    async (blob: Blob) => {
      const type = blob.type || "image/png";
      const file = new File([blob], `paste_${Date.now()}.png`, { type });
      await addFiles([file]);
    },
    [addFiles]
  );

  const removeImage = useCallback((id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) revokeUrl(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const clearAll = useCallback(() => {
    setImages((prev) => {
      for (const img of prev) revokeUrl(img.previewUrl);
      return [];
    });
    setResult(null);
    cleanupResultPreview();
    setProgress(null);
    setError(null);
  }, [cleanupResultPreview]);

  const finishWithResult = useCallback(
    async (stitchResult: StitchResult) => {
      setIsRunning(false);
      setResult(stitchResult);
      setProgress({ stage: "done", progress: 1, message: "הושלם" });
      try {
        const blob = await rgbaToPngBlob(
          stitchResult.rgba,
          stitchResult.width,
          stitchResult.height
        );
        cleanupResultPreview();
        setResultPreviewUrl(URL.createObjectURL(blob));
      } catch (err) {
        const detail = err instanceof Error ? err.message : "";
        setError({
          code: "OUT_OF_MEMORY",
          message: detail
            ? `החיבור הצליח אך הכנת התצוגה נכשלה (${detail}). נסו להוריד ישירות או לצמצם מספר תמונות.`
            : "החיבור הצליח אך הכנת התצוגה/ההורדה נכשלה מחוסר זיכרון.",
        });
      }
    },
    [cleanupResultPreview]
  );

  const finishWithError = useCallback((err: StitchError) => {
    setIsRunning(false);
    setError(err);
    setProgress(null);
  }, []);

  const runOnMainThread = useCallback(
    async (requestId: string, payload: StitchImageInput[]) => {
      try {
        const stitchResult = await runStitchPipeline(payload, {
          preferOrb: false,
          signal: cancelFlagRef.current,
          onProgress: (p) => {
            if (requestIdRef.current !== requestId) return;
            setProgress(p);
          },
        });
        if (requestIdRef.current !== requestId) return;
        if (cancelFlagRef.current.cancelled) {
          finishWithError({ code: "CANCELLED", message: "פעולת העיבוד בוטלה." });
          return;
        }
        await finishWithResult(stitchResult);
      } catch (err) {
        if (requestIdRef.current !== requestId) return;
        if (err && typeof err === "object" && "code" in err && "message" in err) {
          finishWithError(err as StitchError);
          return;
        }
        finishWithError({
          code: "UNKNOWN",
          message: err instanceof Error ? err.message : "שגיאה לא צפויה בעיבוד.",
        });
      }
    },
    [finishWithError, finishWithResult]
  );

  const ensureWorker = useCallback((): Worker | null => {
    if (workerRef.current) return workerRef.current;
    try {
      const worker = new Worker(new URL("../workers/stitching.worker.ts", import.meta.url));
      worker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
        const msg = event.data;
        if (msg.requestId !== requestIdRef.current) return;
        if (msg.type === "progress") {
          setProgress(msg.progress);
        } else if (msg.type === "result") {
          void finishWithResult(msg.result);
        } else if (msg.type === "error") {
          finishWithError(msg.error);
        }
      };
      worker.onerror = () => {
        // Worker failed — fall back to main thread on next stitch attempt
        workerRef.current?.terminate();
        workerRef.current = null;
      };
      workerRef.current = worker;
      return worker;
    } catch {
      return null;
    }
  }, [finishWithError, finishWithResult]);

  const cancel = useCallback(() => {
    const id = requestIdRef.current;
    cancelFlagRef.current.cancelled = true;
    if (id && workerRef.current) {
      workerRef.current.postMessage({ type: "cancel", requestId: id });
    }
    setIsRunning(false);
    setProgress(null);
    setError({ code: "CANCELLED", message: "פעולת העיבוד בוטלה." });
  }, []);

  const stitch = useCallback(async () => {
    if (isRunning) return;
    if (images.length < 2) {
      setError({
        code: "TOO_FEW_IMAGES",
        message: "יש להעלות לפחות שתי תמונות.",
      });
      return;
    }
    setError(null);
    setResult(null);
    cleanupResultPreview();
    setIsRunning(true);
    cancelFlagRef.current = { cancelled: false };
    setProgress({
      stage: "loading_images",
      progress: 0.01,
      message: "טוען תמונות...",
    });

    const requestId = uid();
    requestIdRef.current = requestId;
    const payload = toPayload(images);

    // Let the progress UI paint before heavy work
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 30);
    });

    const worker = ensureWorker();
    if (!worker) {
      await runOnMainThread(requestId, payload);
      return;
    }

    try {
      worker.postMessage({
        type: "stitch",
        requestId,
        images: payload,
        // Absolute same-origin URL so Worker importScripts works in prod (not relative to chunk URL)
        opencvUrl: new URL("/opencv/opencv.js", window.location.origin).href,
      });
    } catch {
      workerRef.current?.terminate();
      workerRef.current = null;
      await runOnMainThread(requestId, payload);
    }
  }, [images, isRunning, ensureWorker, cleanupResultPreview, runOnMainThread]);

  // Watchdog: if stuck at early loading, switch to main-thread processing
  useEffect(() => {
    if (!isRunning || !progress) return;
    if (progress.stage !== "loading_images" || progress.progress > 0.04) return;
    const requestId = requestIdRef.current;
    if (!requestId) return;

    const timer = window.setTimeout(() => {
      if (requestIdRef.current !== requestId) return;
      workerRef.current?.terminate();
      workerRef.current = null;
      setProgress({
        stage: "detecting_features",
        progress: 0.05,
        message: "מזהה נקודות משותפות...",
      });
      void runOnMainThread(requestId, toPayload(imagesRef.current));
    }, 6_000);

    return () => window.clearTimeout(timer);
  }, [isRunning, progress, runOnMainThread]);

  const download = useCallback(async () => {
    if (!result) return;
    const blob = await rgbaToPngBlob(result.rgba, result.width, result.height);
    downloadPngBlob(blob, formatDefaultExportName());
  }, [result]);

  const restart = useCallback(() => {
    clearAll();
  }, [clearAll]);

  const applyUniformCrop = useCallback(
    (crop: { top: number; right: number; bottom: number; left: number }) => {
      setImages((prev) => prev.map((img) => ({ ...img, crop })));
    },
    []
  );

  return {
    images,
    progress,
    result,
    resultPreviewUrl,
    error,
    isRunning,
    addFiles,
    addFromClipboardBlob,
    removeImage,
    clearAll,
    stitch,
    cancel,
    download,
    restart,
    applyUniformCrop,
    setError,
  };
}
