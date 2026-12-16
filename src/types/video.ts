export type CompressionPreset =
  | 'high-quality'
  | 'balanced'
  | 'smaller-file'
  | 'lossless';

export type AppPhase = 'idle' | 'ready' | 'processing' | 'completed' | 'error';

export interface VideoMetadata {
  filename: string;
  fileSize: number;
  format: string;
  extension: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  duration: number | null;
  fps: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  hasAudio: boolean | null;
}

export interface CompressionProgressState {
  statusMessage: string;
  progress: number | null; // 0..1, or null for indeterminate
  elapsedSeconds: number;
  estimatedRemainingSeconds: number | null;
}

export interface CompressionResult {
  outputBlob: Blob;
  outputUrl: string;
  outputFilename: string;
  originalSize: number;
  compressedSize: number;
  spaceSaved: number;
  reductionPercent: number;
  isLargerThanOriginal: boolean;
  originalWidth: number | null;
  originalHeight: number | null;
  outputWidth: number | null;
  outputHeight: number | null;
  originalDuration: number | null;
  outputDuration: number | null;
  originalFps: number | null;
  outputFps: number | null;
  presetUsed: CompressionPreset;
}

export interface PresetOption {
  id: CompressionPreset;
  label: string;
  badge?: string;
  description: string;
  note?: string;
}
