"use client";

import type { UploadedImage } from "@/features/image-stitching/hooks/useImageStitching";

export function ImageThumbnail({
  image,
  onRemove,
}: {
  image: UploadedImage;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="relative flex flex-col gap-1 rounded-2xl border-2 border-black p-2 bg-white min-w-[120px] max-w-[140px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.previewUrl}
        alt={image.fileName}
        className="h-20 w-full object-cover rounded-xl border border-black/20"
      />
      <p className="text-[11px] text-black truncate" title={image.fileName}>
        {image.fileName}
      </p>
      <p className="text-[11px] text-black/60" dir="ltr">
        {image.width}×{image.height}
      </p>
      <button
        type="button"
        onClick={() => onRemove(image.id)}
        className="absolute top-1 left-1 size-7 rounded-full border-2 border-black bg-white text-sm leading-none hover:bg-black/5"
        aria-label={`הסר ${image.fileName}`}
      >
        ×
      </button>
    </div>
  );
}
