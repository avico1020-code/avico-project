"use client";

import { useCallback, useRef, useState } from "react";
import { ImageThumbnail } from "@/features/image-stitching/components/ImageThumbnail";
import type { UploadedImage } from "@/features/image-stitching/hooks/useImageStitching";

type Props = {
  images: UploadedImage[];
  disabled?: boolean;
  onAddFiles: (files: FileList | File[]) => void | Promise<void>;
  onRemove: (id: string) => void;
  onClear: () => void;
};

export function ImageUploader({ images, disabled, onAddFiles, onRemove, onClear }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (disabled) return;
      if (e.dataTransfer.files?.length) {
        void onAddFiles(e.dataTransfer.files);
      }
    },
    [disabled, onAddFiles]
  );

  return (
    <div className="flex flex-col gap-3" dir="rtl">
      <section
        aria-label="אזור העלאת תמונות"
        className={`rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
          dragOver ? "border-black bg-black/5" : "border-black/40 bg-white"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <p className="text-sm text-black/80 mb-2">
          גררו תמונות לכאן, בחרו מהמחשב, או הדביקו עם Ctrl+V
        </p>
        <p className="text-xs text-black/50 mb-3">PNG, JPG, JPEG, WEBP — לפחות שתי תמונות</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="rounded-2xl border-2 border-black bg-black text-white px-4 py-2 text-sm font-medium hover:bg-black/90 disabled:opacity-50"
          >
            הוסף תמונות
          </button>
          <button
            type="button"
            disabled={disabled || images.length === 0}
            onClick={onClear}
            className="rounded-2xl border-2 border-black bg-transparent px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-50"
          >
            נקה הכל
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp,.png,.jpg,.jpeg,.webp"
          multiple={true}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) void onAddFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </section>

      <div className="text-sm text-black/70">מספר תמונות: {images.length}</div>

      {images.length > 0 ? (
        <div className="flex flex-wrap gap-2 max-h-48 overflow-auto">
          {images.map((img) => (
            <ImageThumbnail key={img.id} image={img} onRemove={onRemove} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
