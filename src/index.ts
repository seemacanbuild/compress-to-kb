/**
 * compress-to-kb — compress an image to fit under an exact size (e.g. 50 KB) in the browser.
 * Zero dependencies. Nothing is uploaded: decoding and encoding use the browser's own canvas.
 *
 * Strategy: try high quality first; if it's too big, binary-search the quality between a floor
 * and 0.95. If even the floor is too big, shrink the dimensions in proportion to the overshoot
 * and repeat. The quality floor is lowered only in the last passes, so faces stay readable.
 */

export type OutputFormat = "jpeg" | "webp";

export interface CompressOptions {
  /** Output format. JPEG works everywhere; WebP is usually smaller. Default "jpeg". */
  format?: OutputFormat;
  /** Resize so the width is at most this many pixels before compressing. */
  maxWidth?: number;
  /** Resize so the height is at most this many pixels before compressing. */
  maxHeight?: number;
  /** Background colour used for transparent pixels in JPEG output. Default "#ffffff". */
  background?: string;
  /** Quality floor for the normal passes (0–1). Default 0.4. */
  minQuality?: number;
  /** Binary-search steps per pass. More steps = closer to the target, slower. Default 7. */
  steps?: number;
}

export interface CompressResult {
  blob: Blob;
  /** Output size in bytes. */
  bytes: number;
  width: number;
  height: number;
  /** The quality (0–1) that was used. */
  quality: number;
  /** True if the image had to be scaled down to fit. */
  resized: boolean;
}

const MIME: Record<OutputFormat, string> = { jpeg: "image/jpeg", webp: "image/webp" };

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

function makeCanvas(w: number, h: number): AnyCanvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function draw(img: ImageBitmap, w: number, h: number, format: OutputFormat, bg: string): AnyCanvas {
  const canvas = makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error("compress-to-kb: 2D canvas is not available");
  if (format === "jpeg") {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function encode(canvas: AnyCanvas, format: OutputFormat, quality: number): Promise<Blob> {
  const type = MIME[format];
  const blob =
    "convertToBlob" in canvas
      ? await canvas.convertToBlob({ type, quality })
      : await new Promise<Blob | null>((res) => (canvas as HTMLCanvasElement).toBlob(res, type, quality));
  if (!blob) throw new Error(`compress-to-kb: this browser can't encode ${type}`);
  if (blob.type !== type) throw new Error(`compress-to-kb: this browser can't encode ${type} (got ${blob.type || "nothing"})`);
  return blob;
}

/**
 * Compress `image` so it is at most `targetKB` kilobytes (1 KB = 1024 bytes).
 *
 * ```js
 * const { blob, bytes, quality } = await compressToKB(file, 50);
 * ```
 *
 * Accepts anything `createImageBitmap` can decode: File/Blob (JPEG, PNG, WebP, GIF, AVIF where supported),
 * an <img>, a canvas or an ImageBitmap. HEIC is not decoded by most browsers; convert it first.
 */
export async function compressToKB(image: ImageBitmapSource, targetKB: number, options: CompressOptions = {}): Promise<CompressResult> {
  if (!(targetKB > 0)) throw new RangeError("compress-to-kb: targetKB must be a positive number");
  const { format = "jpeg", maxWidth, maxHeight, background = "#ffffff", minQuality = 0.4, steps = 7 } = options;
  const target = Math.floor(targetKB * 1024);

  const bitmap = await createImageBitmap(image, { imageOrientation: "from-image" } as ImageBitmapOptions);
  try {
    let w = bitmap.width;
    let h = bitmap.height;
    let resized = false;
    const fit = Math.min(1, maxWidth ? maxWidth / w : 1, maxHeight ? maxHeight / h : 1);
    if (fit < 1) {
      w = Math.round(w * fit);
      h = Math.round(h * fit);
      resized = true;
    }

    for (let pass = 0; pass < 12; pass++) {
      const canvas = draw(bitmap, w, h, format, background);
      const top = await encode(canvas, format, 0.95);
      if (top.size <= target) return { blob: top, bytes: top.size, width: w, height: h, quality: 0.95, resized };

      const floorQ = pass < 8 ? minQuality : 0.1;
      const floor = await encode(canvas, format, floorQ);
      if (floor.size <= target) {
        let lo = floorQ;
        let hi = 0.95;
        let best = { blob: floor, q: floorQ };
        for (let i = 0; i < steps; i++) {
          const mid = (lo + hi) / 2;
          const b = await encode(canvas, format, mid);
          if (b.size <= target) {
            best = { blob: b, q: mid };
            lo = mid;
          } else hi = mid;
        }
        return { blob: best.blob, bytes: best.blob.size, width: w, height: h, quality: Math.round(best.q * 100) / 100, resized };
      }

      // Too big even at the floor: shrink in proportion to the overshoot (area scales with the square).
      const scale = Math.min(0.9, Math.max(0.35, Math.sqrt(target / floor.size) * 0.95));
      w = Math.round(w * scale);
      h = Math.round(h * scale);
      resized = true;
      if (w < 16 || h < 16) break;
    }
    throw new Error(`compress-to-kb: couldn't get this image under ${targetKB} KB; try a larger target`);
  } finally {
    bitmap.close();
  }
}

export default compressToKB;
