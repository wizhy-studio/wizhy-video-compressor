# Wizhy Video Compressor

A lightweight, privacy-first video compression web application that reduces video file sizes while preserving visual quality using **100% client-side FFmpeg WebAssembly (`ffmpeg.wasm`)** processing.

Your videos are analyzed and compressed locally in your browser and **never leave your device**.

---

## Features

- **100% Local & Private Processing**: Zero server uploads, zero third-party video APIs, and zero analytics tracking.
- **Drag-and-Drop & File Browser Upload**: Supports `.mp4`, `.mov`, `.mkv`, `.avi`, `.webm`, and `.m4v`.
- **Automatic Video Analysis**: Immediately reads filename, original file size, container format, resolution, duration, and container codec hints without loading the heavy FFmpeg engine until compression starts.
- **Four Compression Presets**:
  - **High Quality (Recommended)**: Visually near-lossless H.264 (`CRF 19`), preserving original resolution, frame rate, and aspect ratio.
  - **Balanced**: Everyday balance between file size and visual clarity (`CRF 23`).
  - **Smaller File**: Prioritizes smaller output size (`CRF 28`).
  - **Lossless**: Mathematically lossless H.264 (`CRF 0`) with clear guidance that file size may not decrease and can increase.
- **Real Progress & Cancellation**: Displays real FFmpeg progress, status stages, and reliable ETA (only once enough frames have been processed), plus instant Web Worker termination on cancel.
- **Accurate Before/After Comparison**: Reports actual original vs. compressed size, space saved, percentage reduction (or size increase if already heavily compressed), resolution, and duration.
- **Responsive Mobile-First UI**: Clean light glassmorphism interface designed for desktop, laptop, tablet, and mobile viewports.

---

## Technologies Used

- **React 19** + **TypeScript**
- **Vite 8**
- **@ffmpeg/ffmpeg** (`^0.12.15`) & **@ffmpeg/util** (`^0.12.2`)
- **@ffmpeg/core** (`^0.12.10` single-threaded WebAssembly core, self-hosted from `public/ffmpeg/` via `postinstall`)
- **lucide-react** for crisp SVG icons

---

## Compression Engine & Configuration

Wizhy Video Compressor lazy-loads `@ffmpeg/ffmpeg` only when the user clicks **Compress Video**. The WebAssembly core (`ffmpeg-core.js` and `ffmpeg-core.wasm`) is copied locally to `public/ffmpeg/` during `npm install` (`scripts/copy-ffmpeg.mjs`) so all assets are served from the same origin with zero external CDN requests.

| Preset | Video Encoder | CRF | Preset | Pixel Format | Audio Handling |
| --- | --- | --- | --- | --- | --- |
| **High Quality (Recommended)** | `libx264` | `19` | `fast` | `yuv420p` | Stream copy (`aac`/`mp3`) or AAC `192k` |
| **Balanced** | `libx264` | `23` | `fast` | `yuv420p` | AAC `128k` |
| **Smaller File** | `libx264` | `28` | `fast` | `yuv420p` | AAC `96k` |
| **Lossless** | `libx264` | `0` | `fast` | Source | Stream copy (`aac`/`mp3`) or AAC `192k` |

- Original **resolution**, **frame rate**, and **aspect ratio** are preserved by default (no automatic downscaling or frame dropping).
- Output is muxed into `.mp4` with `-movflags +faststart` for immediate playback compatibility.

---

## Supported Formats & Codec Limitations

- **Supported Input Containers**: MP4, MOV, MKV, AVI, WebM, M4V.
- **Output Format**: MP4 (`H.264 / AVC` video + `AAC` audio when audio is present).
- **Codec Limitations**: Supporting a file extension does not guarantee every codec inside that container can be decoded in the browser WASM build. Proprietary, DRM-protected, or uncommon codecs may fail gracefully with an explanatory error message.
- **Already-Compressed Sources**: Re-encoding an already heavily compressed video (e.g., low-bitrate WebM or H.264) in High Quality or Lossless mode may yield minimal savings or a slightly larger file; the UI reports the exact outcome transparently.

---

## Browser Processing & Memory Limitations

- Because `ffmpeg.wasm` runs inside browser WebAssembly memory (`MEMFS`), the input video and encoded output temporarily reside in RAM.
- Files over **1 GB** trigger a non-blocking informational notice, as very large files (especially 2 GB+ or 4K long-form videos) can exceed browser/tab memory limits—particularly on mobile devices.
- Single-threaded `@ffmpeg/core` is used by default so the app works on **any static host** without requiring `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` (`SharedArrayBuffer`) headers.

---

## Local Development

### Prerequisites

- Node.js 20+ (tested on Node v24.11.1)
- npm 10+

### Installation & Run

```bash
git clone https://github.com/wizhy-studio/wizhy-video-compressor.git
cd wizhy-video-compressor
npm install
npm run dev
```

`npm install` automatically runs `postinstall` (`node scripts/copy-ffmpeg.mjs`) to copy `ffmpeg-core.js` and `ffmpeg-core.wasm` into `public/ffmpeg/`.

### Lint & Production Build

```bash
npm run lint
npm run build
npm run preview
```

---

## Deployment

Build the static bundle with `npm run build` (outputs to `dist/`). Because the app uses the single-threaded `@ffmpeg/core` served from `/ffmpeg/`, it deploys cleanly to any static hosting provider without special server headers:

- **Vercel / Netlify / Cloudflare Pages**: Set build command to `npm run build` and publish directory to `dist`.
- **GitHub Pages**: Deploy the `dist/` folder after `npm install && npm run build`.

---

## License

© 2026 Wizhy Studio. All rights reserved.
