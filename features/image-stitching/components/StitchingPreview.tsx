"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StitchResult } from "@/features/image-stitching/types/stitching.types";

type Props = {
  previewUrl: string;
  result: StitchResult;
};

export function StitchingPreview({ previewUrl, result }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [showBounds, setShowBounds] = useState(false);
  const [fitScale, setFitScale] = useState(1);

  const recomputeFit = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const pad = 24;
    const sx = (el.clientWidth - pad) / result.width;
    const sy = (el.clientHeight - pad) / result.height;
    const next = Math.min(1, Math.max(0.05, Math.min(sx, sy)));
    setFitScale(next);
    setScale(next);
    setOffset({ x: 0, y: 0 });
  }, [result.width, result.height]);

  useEffect(() => {
    recomputeFit();
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => recomputeFit());
    ro.observe(el);
    return () => ro.disconnect();
  }, [recomputeFit]);

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    setScale((s) => Math.min(8, Math.max(0.05, s * factor)));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    setOffset({
      x: dragStart.current.ox + (e.clientX - dragStart.current.x),
      y: dragStart.current.oy + (e.clientY - dragStart.current.y),
    });
  };

  const onPointerUp = () => setDragging(false);

  const enterFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      await el.requestFullscreen();
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col gap-2 min-h-0 flex-1" dir="rtl">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded-2xl border-2 border-black px-3 py-1 hover:bg-black/5"
          onClick={() => setScale((s) => Math.min(8, s * 1.2))}
        >
          Zoom In
        </button>
        <button
          type="button"
          className="rounded-2xl border-2 border-black px-3 py-1 hover:bg-black/5"
          onClick={() => setScale((s) => Math.max(0.05, s / 1.2))}
        >
          Zoom Out
        </button>
        <button
          type="button"
          className="rounded-2xl border-2 border-black px-3 py-1 hover:bg-black/5"
          onClick={() => {
            setScale(fitScale);
            setOffset({ x: 0, y: 0 });
          }}
        >
          Fit to Screen
        </button>
        <button
          type="button"
          className="rounded-2xl border-2 border-black px-3 py-1 hover:bg-black/5"
          onClick={() => {
            setScale(1);
            setOffset({ x: 0, y: 0 });
          }}
        >
          100%
        </button>
        <button
          type="button"
          className="rounded-2xl border-2 border-black px-3 py-1 hover:bg-black/5"
          onClick={() => void enterFullscreen()}
        >
          מסך מלא
        </button>
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showBounds}
            onChange={(e) => setShowBounds(e.target.checked)}
          />
          הצג גבולות תמונות מקור
        </label>
      </div>

      <div className="text-xs text-black/70 flex flex-wrap gap-3">
        <span dir="ltr">
          {result.width}×{result.height}px
        </span>
        <span>חוברו: {result.connectedImageIds.length}</span>
        {result.unconnectedImageIds.length > 0 ? (
          <span>לא חוברו: {result.unconnectedImageIds.length}</span>
        ) : null}
        <span>איכות התאמה: {(result.qualityScore * 100).toFixed(0)}%</span>
      </div>

      <div
        ref={containerRef}
        role="application"
        aria-label="תצוגת תמונה מחוברת — גרירה להזזה, גלגלת לזום"
        className="relative flex-1 min-h-[280px] overflow-hidden rounded-2xl border-2 border-black bg-neutral-200 cursor-grab active:cursor-grabbing"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          className="absolute left-1/2 top-1/2 origin-center"
          style={{
            transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${scale})`,
          }}
        >
          {/* Checkerboard = preview only; not baked into the exported PNG */}
          <div
            className="relative"
            style={{
              width: result.width,
              height: result.height,
              backgroundImage:
                "linear-gradient(45deg, #cfcfcf 25%, transparent 25%), linear-gradient(-45deg, #cfcfcf 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cfcfcf 75%), linear-gradient(-45deg, transparent 75%, #cfcfcf 75%)",
              backgroundSize: "16px 16px",
              backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
              backgroundColor: "#ffffff",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="תמונה מחוברת"
              width={result.width}
              height={result.height}
              className="block max-w-none select-none pointer-events-none"
              draggable={false}
            />
            {showBounds
              ? result.placements.map((p) => (
                  <div
                    key={p.id}
                    className="absolute border-2 border-red-600/80 pointer-events-none"
                    style={{ left: p.x, top: p.y, width: p.width, height: p.height }}
                  />
                ))
              : null}
          </div>
        </div>
      </div>
    </div>
  );
}
