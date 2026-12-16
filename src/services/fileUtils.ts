export const SUPPORTED_EXTENSIONS = ['mp4', 'mov', 'mkv', 'avi', 'webm', 'm4v'] as const;

export const ACCEPTED_FILE_INPUT =
  '.mp4,.mov,.mkv,.avi,.webm,.m4v,video/mp4,video/quicktime,video/x-matroska,video/x-msvideo,video/webm,video/x-m4v';

const SUPPORTED_MIME_PREFIXES = [
  'video/mp4',
  'video/quicktime',
  'video/x-matroska',
  'video/matroska',
  'video/x-msvideo',
  'video/avi',
  'video/msvideo',
  'video/webm',
  'video/x-m4v',
];

export const BROWSER_RECOMMENDED_MAX_BYTES = 1024 * 1024 * 1024; // 1 GB soft warning threshold

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() || '' : '';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0.00 MB';
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;

  if (bytes >= gb) {
    return `${(bytes / gb).toFixed(2)} GB`;
  }
  if (bytes >= mb) {
    return `${(bytes / mb).toFixed(2)} MB`;
  }
  const kb = bytes / 1024;
  if (kb >= 10) {
    return `${(bytes / mb).toFixed(2)} MB`;
  }
  return `${(bytes / mb).toFixed(3)} MB`;
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return 'Unavailable';
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }
  const totalSeconds = Math.round(seconds);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function sanitizeBaseFilename(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  const rawBase = lastDot > 0 ? filename.slice(0, lastDot) : filename;
  const cleaned = rawBase
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return cleaned || 'video';
}

export function buildCompressedFilename(originalFilename: string, extension = 'mp4'): string {
  const base = sanitizeBaseFilename(originalFilename);
  return `${base}_compressed.${extension}`;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension: string;
}

export function validateVideoFile(file: File | null | undefined): FileValidationResult {
  if (!file) {
    return { valid: false, error: 'No file selected.', extension: '' };
  }

  const extension = getFileExtension(file.name);
  const isSupportedExt = (SUPPORTED_EXTENSIONS as readonly string[]).includes(extension);

  if (!isSupportedExt) {
    return {
      valid: false,
      extension,
      error: `Unsupported file format${extension ? ` (.${extension})` : ''}. Please upload an MP4, MOV, MKV, AVI, WebM, or M4V video.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      extension,
      error: 'The selected file is empty (0 bytes) and cannot be processed.',
    };
  }

  // Reject obvious non-video MIME types if browser reports one
  if (file.type && !file.type.startsWith('video/') && !SUPPORTED_MIME_PREFIXES.includes(file.type)) {
    return {
      valid: false,
      extension,
      error: `The selected file does not appear to be a valid video (${file.type}).`,
    };
  }

  return { valid: true, extension };
}
