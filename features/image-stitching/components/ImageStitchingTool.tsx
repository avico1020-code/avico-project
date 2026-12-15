"use client";

import { useEffect, useState } from "react";
import { ImageUploader } from "@/features/image-stitching/components/ImageUploader";
import { StitchingErrors } from "@/features/image-stitching/components/StitchingErrors";
import { StitchingPreview } from "@/features/image-stitching/components/StitchingPreview";
import { StitchingProgress } from "@/features/image-stitching/components/StitchingProgress";
import { useImageStitching } from "@/features/image-stitching/hooks/useImageStitching";

const cream = "#FFFDF7";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function ImageStitchingTool({ open, onClose }: Props) {
  const stitching = useImageStitching();
  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void stitching.addFromClipboardBlob(blob);
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [open, stitching]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !stitching.isRunning) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, stitching.isRunning]);

  if (!open) return null;

  const canStitch = stitching.images.length >= 2 && !stitching.isRunning;

  return (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center p-2 sm:p-4" dir="rtl">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="סגור"
        onClick={() => {
          if (!stitching.isRunning) onClose();
        }}
      />
      <section
        className="relative z-10 flex w-full max-w-6xl flex-col overflow-hidden rounded-2xl border-2 border-black shadow-xl"
        style={{ backgroundColor: cream, maxHeight: "min(94vh, 920px)" }}
        aria-label="חיבור תצלומי אוויר"
      >
        <header className="flex items-center justify-between gap-3 border-b-2 border-black px-4 py-3 shrink-0">
          <h2 className="text-xl font-bold text-black">חיבור תצלומי אוויר</h2>
          <button
            type="button"
            onClick={() => {
              if (!stitching.isRunning) onClose();
            }}
            className="text-black/70 hover:text-black text-sm"
            aria-label="סגור"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-auto p-4 flex flex-col gap-4">
          <ImageUploader
            images={stitching.images}
            disabled={stitching.isRunning}
            onAddFiles={stitching.addFiles}
            onRemove={stitching.removeImage}
            onClear={stitching.clearAll}
          />

          <details className="rounded-2xl border-2 border-black/30 bg-white px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">
              חיתוך שוליים אופציונלי (מוחל על כל התמונות)
            </summary>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
              {(
                [
                  ["למעלה", cropTop, setCropTop],
                  ["למטה", cropBottom, setCropBottom],
                  ["ימין", cropRight, setCropRight],
                  ["שמאל", cropLeft, setCropLeft],
                ] as const
              ).map(([label, value, setter]) => (
                <label key={label} className="flex flex-col gap-1">
                  <span>{label} (px)</span>
                  <input
                    type="number"
                    min={0}
                    value={value}
                    disabled={stitching.isRunning}
                    onChange={(e) => setter(Math.max(0, Number(e.target.value) || 0))}
                    className="rounded-xl border-2 border-black px-2 py-1"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              className="mt-2 rounded-2xl border-2 border-black px-3 py-1.5 text-sm hover:bg-black/5"
              disabled={stitching.isRunning || stitching.images.length === 0}
              onClick={() =>
                stitching.applyUniformCrop({
                  top: cropTop,
                  bottom: cropBottom,
                  left: cropLeft,
                  right: cropRight,
                })
              }
            >
              החל חיתוך על כל התמונות
            </button>
          </details>

          <StitchingErrors error={stitching.error} warnings={stitching.result?.warnings} />

          {stitching.isRunning && stitching.progress ? (
            <StitchingProgress progress={stitching.progress} />
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canStitch}
              onClick={() => void stitching.stitch()}
              className="rounded-2xl border-2 border-black bg-black text-white px-4 py-2 text-sm font-medium hover:bg-black/90 disabled:opacity-40"
            >
              חבר תמונות
            </button>
            <button
              type="button"
              disabled={!stitching.isRunning}
              onClick={stitching.cancel}
              className="rounded-2xl border-2 border-black px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-40"
            >
              בטל עיבוד
            </button>
            <button
              type="button"
              disabled={!stitching.result}
              onClick={() => void stitching.download()}
              className="rounded-2xl border-2 border-black px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-40"
            >
              הורד תמונה
            </button>
            <button
              type="button"
              disabled={stitching.isRunning}
              onClick={stitching.restart}
              className="rounded-2xl border-2 border-black px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-40"
            >
              התחל מחדש
            </button>
          </div>

          {stitching.result && stitching.resultPreviewUrl ? (
            <StitchingPreview previewUrl={stitching.resultPreviewUrl} result={stitching.result} />
          ) : null}
        </div>
      </section>
    </div>
  );
}
