"use client";

import type { StitchError } from "@/features/image-stitching/types/stitching.types";

export function StitchingErrors({
  error,
  warnings,
}: {
  error?: StitchError | null;
  warnings?: StitchError[];
}) {
  if (!error && (!warnings || warnings.length === 0)) return null;
  return (
    <div className="flex flex-col gap-2" dir="rtl">
      {error ? (
        <div
          className="rounded-2xl border-2 border-red-700 bg-red-50 px-3 py-2 text-sm text-red-900"
          role="alert"
        >
          {error.message}
        </div>
      ) : null}
      {warnings?.map((w, i) => (
        <div
          key={`${w.code}-${i}`}
          className="rounded-2xl border-2 border-amber-700 bg-amber-50 px-3 py-2 text-sm text-amber-950"
          role="status"
        >
          {w.message}
          {w.imageIds && w.imageIds.length > 0 ? (
            <span className="block text-xs mt-1 opacity-80">תמונות: {w.imageIds.join(", ")}</span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
