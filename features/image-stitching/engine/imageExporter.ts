import { formatDefaultExportName } from "@/features/image-stitching/utils/imageUtils";

/**
 * Encode RGBA buffer to PNG with alpha preserved (IHDR color type 6).
 * Browser: prefer Canvas (lower peak memory on large aerials).
 * Fallback: pure RGBA PNG encoder (Node / when canvas is unavailable).
 */
export async function rgbaToPngBlob(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Promise<Blob> {
  const canvasAvailable = typeof OffscreenCanvas !== "undefined" || typeof document !== "undefined";

  if (canvasAvailable) {
    try {
      return await rgbaToPngBlobViaCanvas(rgba, width, height);
    } catch {
      // Fall through to pure encoder when canvas encode fails.
    }
  }

  if (typeof CompressionStream !== "undefined") {
    const bytes = await encodeRgbaPng(rgba, width, height);
    const ab = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(ab).set(bytes);
    return new Blob([ab], { type: "image/png" });
  }

  throw new Error("PNG_ENCODE_UNAVAILABLE");
}

/** PNG IHDR color type 6 = Truecolour with alpha (RGBA). */
export function pngHasAlphaChannel(pngBytes: ArrayBuffer | Uint8Array): boolean {
  const bytes = pngBytes instanceof Uint8Array ? pngBytes : new Uint8Array(pngBytes);
  if (bytes.length < 26) {
    return false;
  }
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== sig[i]) {
      return false;
    }
  }
  return bytes[25] === 6;
}

export function downloadPngBlob(blob: Blob, filename?: string): void {
  const name = filename ?? formatDefaultExportName();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2_000);
}

/**
 * Minimal PNG encoder for 8-bit RGBA (color type 6), filter 0 per row.
 * Used in tests and as fallback when canvas is unavailable.
 */
export async function encodeRgbaPng(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Promise<Uint8Array> {
  if (width < 1 || height < 1) {
    throw new Error("INVALID_PNG_SIZE");
  }
  if (rgba.length < width * height * 4) {
    throw new Error("RGBA_BUFFER_TOO_SMALL");
  }

  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    raw.set(rgba.subarray(y * stride, y * stride + stride), rowStart + 1);
  }

  const compressed = await deflateBytes(raw);

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  writeUint32(ihdr, 0, width);
  writeUint32(ihdr, 4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return concatBytes([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", new Uint8Array(0)),
  ]);
}

async function rgbaToPngBlobViaCanvas(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Promise<Blob> {
  // Fresh copy so putImageData cannot mutate the stitch buffer.
  const copy = new Uint8ClampedArray(rgba);
  const imageData = new ImageData(copy, width, height);

  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) {
      throw new Error("OFFSCREEN_CONTEXT");
    }
    ctx.clearRect(0, 0, width, height);
    ctx.putImageData(imageData, 0, 0);
    return canvas.convertToBlob({ type: "image/png" });
  }

  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) {
      throw new Error("CANVAS_CONTEXT");
    }
    ctx.clearRect(0, 0, width, height);
    ctx.putImageData(imageData, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!blob) {
      throw new Error("PNG_ENCODE_FAILED");
    }
    return blob;
  }

  throw new Error("NO_CANVAS");
}

async function deflateBytes(data: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === "undefined") {
    throw new Error("NO_DEFLATE");
  }
  const stream = new CompressionStream("deflate");
  const writer = stream.writable.getWriter();
  const input = new Uint8Array(data.byteLength);
  input.set(data);
  await writer.write(input);
  await writer.close();
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    chunks.push(value);
  }
  return concatBytes(chunks);
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const out = new Uint8Array(12 + data.length);
  writeUint32(out, 0, data.length);
  out.set(typeBytes, 4);
  out.set(data, 8);
  const crc = crc32(concatBytes([typeBytes, data]));
  writeUint32(out, 8 + data.length, crc);
  return out;
}

function writeUint32(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>> 8) & 0xff;
  buf[offset + 3] = value & 0xff;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let len = 0;
  for (const p of parts) {
    len += p.length;
  }
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ (buf[i] ?? 0)) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
