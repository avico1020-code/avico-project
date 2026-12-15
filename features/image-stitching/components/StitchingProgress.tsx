"use client";

import type { StitchProgress } from "@/features/image-stitching/types/stitching.types";

export function StitchingProgress({ progress }: { progress: StitchProgress }) {
  const pct = Math.round(progress.progress * 100);
  return (
    <div className="w-full flex flex-col gap-2" dir="rtl">
      <div className="flex justify-between text-sm text-black/80">
        <span>{progress.message}</span>
        <span>{pct}%</span>
      </div>
      <div
        className="h-3 w-full rounded-full border-2 border-black overflow-hidden bg-white"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="התקדמות חיבור תמונות"
      >
        <div
          className="h-full bg-black transition-[width] duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
