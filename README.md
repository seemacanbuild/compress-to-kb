# compress-to-kb

[![npm](https://img.shields.io/npm/v/compress-to-kb)](https://www.npmjs.com/package/compress-to-kb) [![bundle size](https://img.shields.io/bundlephobia/minzip/compress-to-kb)](https://bundlephobia.com/package/compress-to-kb) [![license](https://img.shields.io/npm/l/compress-to-kb)](LICENSE)

Compress an image to fit under an exact file size, like **50 KB**, **100 KB** or **1 MB**, right in the browser.

- **Zero dependencies.** About 140 lines of TypeScript on top of the browser's own canvas.
- **Nothing is uploaded.** Decoding and encoding happen on the user's device.
- **Keeps as much quality as it can.** It finds the highest quality that fits, and only shrinks the image when quality alone can't get there.

Useful for upload forms with strict limits: exam and job applications, visa and passport portals, profile pictures, CMS uploads.

**Try it:** [live demo](https://seemacanbuild.github.io/compress-to-kb/demo/) · **Full tool:** [nocaptools.link/compress-image](https://nocaptools.link/compress-image) uses this approach, with batch mode and HEIC support.

## Install

```sh
npm install compress-to-kb
```

Or without a build step, straight from a CDN:

```html
<script type="module">
  import { compressToKB } from "https://cdn.jsdelivr.net/npm/compress-to-kb@1/dist/index.js";
</script>
```

## Usage

```js
import { compressToKB } from "compress-to-kb";

input.addEventListener("change", async () => {
  const file = input.files[0];
  const { blob, bytes, width, height, quality } = await compressToKB(file, 50);
  console.log(`${bytes} bytes, ${width}×${height}, quality ${quality}`);
  // upload `blob`, or offer it as a download
});
```

With options:

```js
await compressToKB(file, 100, {
  format: "webp",   // "jpeg" (default) or "webp"
  maxWidth: 1200,   // resize first (optional)
  maxHeight: 1200,  // optional
  background: "#fff", // fill for transparent pixels in JPEG
});
```

## API

### `compressToKB(image, targetKB, options?) → Promise<CompressResult>`

| Argument | Type | |
|---|---|---|
| `image` | `File`, `Blob`, `<img>`, canvas, `ImageBitmap` | Anything `createImageBitmap` accepts |
| `targetKB` | `number` | Maximum size in kilobytes (1 KB = 1024 bytes) |
| `options.format` | `"jpeg"` \| `"webp"` | Default `"jpeg"` |
| `options.maxWidth` / `options.maxHeight` | `number` | Resize to fit before compressing |
| `options.background` | `string` | Default `"#ffffff"` |
| `options.minQuality` | `number` | Quality floor for normal passes, default `0.4` |
| `options.steps` | `number` | Binary-search steps per pass, default `7` |

Returns `{ blob, bytes, width, height, quality, resized }`. It throws if the image can't get under the target even at 16 px.

## How it works

1. Encode at quality 0.95. If that already fits, you're done.
2. Otherwise, encode at the quality floor (0.4). If that fits, binary-search the quality between 0.4 and 0.95 for the best result that's still under the target.
3. If even the floor is too big, scale the image down in proportion to the overshoot (`√(target / size)`, since file size tracks pixel area) and go back to step 1.
4. Only the last few passes allow quality below 0.4, so faces and text stay readable whenever possible.

EXIF orientation is applied (`imageOrientation: "from-image"`), and metadata such as GPS location is dropped, because canvas output doesn't carry it.

## Browser support

Works in current Chrome, Edge, Firefox and Safari. Uses `OffscreenCanvas` when available and falls back to a regular canvas. WebP output needs a browser that can encode WebP (Chrome, Edge, Firefox); other browsers get a clear error, so fall back to JPEG there. HEIC isn't decoded by most browsers, so convert it first (for example with `heic-to`).

## Demo

```sh
npm install && npm run build
npx serve .        # then open /demo/
```

## License

MIT
