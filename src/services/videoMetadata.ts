import type { VideoMetadata } from '../types/video';
import { getFileExtension } from './fileUtils';

interface BrowserVideoProbe {
  width: number | null;
  height: number | null;
  duration: number | null;
}

const FORMAT_LABELS: Record<string, string> = {
  mp4: 'MP4 (MPEG-4 Part 14)',
  mov: 'MOV (QuickTime)',
  mkv: 'MKV (Matroska)',
  avi: 'AVI (Audio Video Interleave)',
  webm: 'WebM',
  m4v: 'M4V (MPEG-4 Video)',
};

/**
 * Reads basic video dimensions and duration using the browser's native
 * HTMLVideoElement without loading the heavy FFmpeg WASM engine.
 */
function probeWithVideoElement(file: File): Promise<BrowserVideoProbe> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;

    let settled = false;
    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    const finish = (result: BrowserVideoProbe) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      finish({ width: null, height: null, duration: null });
    }, 5000);

    video.onloadedmetadata = () => {
      const width = video.videoWidth > 0 ? video.videoWidth : null;
      const height = video.videoHeight > 0 ? video.videoHeight : null;
      const duration =
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
      finish({ width, height, duration });
    };

    video.onerror = () => {
      finish({ width: null, height: null, duration: null });
    };

    video.src = objectUrl;
  });
}

/**
 * Lightweight header inspection for container/codec hints without loading FFmpeg.
 * Reads at most the first 256 KB of the file.
 */
async function probeContainerCodecs(
  file: File,
  extension: string
): Promise<{ videoCodec: string | null; audioCodec: string | null }> {
  try {
    const sliceSize = Math.min(file.size, 256 * 1024);
    const buffer = await file.slice(0, sliceSize).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const text = new TextDecoder('latin1').decode(bytes);

    let videoCodec: string | null = null;
    let audioCodec: string | null = null;

    if (extension === 'mp4' || extension === 'mov' || extension === 'm4v') {
      if (text.includes('avc1') || text.includes('avc3')) videoCodec = 'H.264 (AVC)';
      else if (text.includes('hvc1') || text.includes('hev1')) videoCodec = 'H.265 (HEVC)';
      else if (text.includes('av01')) videoCodec = 'AV1';
      else if (text.includes('vp09')) videoCodec = 'VP9';
      else if (text.includes('mp4v')) videoCodec = 'MPEG-4 Visual';

      if (text.includes('mp4a')) audioCodec = 'AAC';
      else if (text.includes('Opus')) audioCodec = 'Opus';
      else if (text.includes('ac-3') || text.includes('ec-3')) audioCodec = 'Dolby AC-3';
      else if (text.includes('sowt') || text.includes('twos') || text.includes('lpcm')) {
        audioCodec = 'PCM';
      }
    } else if (extension === 'webm' || extension === 'mkv') {
      if (text.includes('V_VP9')) videoCodec = 'VP9';
      else if (text.includes('V_VP8')) videoCodec = 'VP8';
      else if (text.includes('V_AV1')) videoCodec = 'AV1';
      else if (text.includes('V_MPEG4/ISO/AVC')) videoCodec = 'H.264 (AVC)';
      else if (text.includes('V_MPEGH/ISO/HEVC')) videoCodec = 'H.265 (HEVC)';

      if (text.includes('A_OPUS')) audioCodec = 'Opus';
      else if (text.includes('A_VORBIS')) audioCodec = 'Vorbis';
      else if (text.includes('A_AAC')) audioCodec = 'AAC';
    }

    return { videoCodec, audioCodec };
  } catch {
    return { videoCodec: null, audioCodec: null };
  }
}

export async function extractInitialVideoMetadata(file: File): Promise<VideoMetadata> {
  const extension = getFileExtension(file.name);
  const format = FORMAT_LABELS[extension] || extension.toUpperCase() || 'Unknown';

  const [browserProbe, codecProbe] = await Promise.all([
    probeWithVideoElement(file),
    probeContainerCodecs(file, extension),
  ]);

  return {
    filename: file.name,
    fileSize: file.size,
    format,
    extension,
    mimeType: file.type || `video/${extension}`,
    width: browserProbe.width,
    height: browserProbe.height,
    duration: browserProbe.duration,
    fps: null, // Determined accurately by FFmpeg stream analysis during processing
    videoCodec: codecProbe.videoCodec,
    audioCodec: codecProbe.audioCodec,
    hasAudio: codecProbe.audioCodec ? true : null,
  };
}

export async function probeOutputVideoBlob(blob: Blob): Promise<BrowserVideoProbe> {
  const file = new File([blob], 'output.mp4', { type: blob.type || 'video/mp4' });
  return probeWithVideoElement(file);
}
