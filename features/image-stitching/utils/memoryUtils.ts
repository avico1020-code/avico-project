export function revokeUrl(url: string | null | undefined): void {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore
  }
}

export function safeDeleteMat(mat: { delete?: () => void } | null | undefined): void {
  try {
    mat?.delete?.();
  } catch {
    // ignore
  }
}

/** Approximate max canvas dimension for common browsers. */
export function getBrowserCanvasLimit(): number {
  if (typeof document === "undefined") return 16384;
  try {
    const canvas = document.createElement("canvas");
    const sizes = [16384, 8192, 4096];
    for (const size of sizes) {
      canvas.width = size;
      canvas.height = 1;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillRect(0, 0, 1, 1);
        return size;
      }
    }
  } catch {
    // fall through
  }
  return 8192;
}
