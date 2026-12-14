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
export declare function compressToKB(image: ImageBitmapSource, targetKB: number, options?: CompressOptions): Promise<CompressResult>;
export default compressToKB;
