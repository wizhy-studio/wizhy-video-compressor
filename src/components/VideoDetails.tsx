import { AlertTriangle, Film, RefreshCw } from 'lucide-react';
import {
  BROWSER_RECOMMENDED_MAX_BYTES,
  formatDuration,
  formatFileSize,
} from '../services/fileUtils';
import type { VideoMetadata } from '../types/video';

interface VideoDetailsProps {
  metadata: VideoMetadata;
  onRemove: () => void;
  disabled?: boolean;
}

export function VideoDetails({ metadata, onRemove, disabled = false }: VideoDetailsProps) {
  const resolution =
    metadata.width && metadata.height
      ? `${metadata.width} × ${metadata.height}`
      : 'Detected during compression';

  const isLargeFile = metadata.fileSize > BROWSER_RECOMMENDED_MAX_BYTES;

  return (
    <section className="glass-card section-card" aria-labelledby="video-details-heading">
      <div className="card-header-row">
        <div className="file-identity">
          <div className="file-icon-box" aria-hidden="true">
            <Film size={20} />
          </div>
          <div className="file-title-group">
            <h2 id="video-details-heading" className="card-title file-name" title={metadata.filename}>
              {metadata.filename}
            </h2>
            <p className="card-subtitle">
              Original Size: <strong>{formatFileSize(metadata.fileSize)}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn-secondary btn-compact"
          onClick={onRemove}
          disabled={disabled}
        >
          <RefreshCw size={15} aria-hidden="true" />
          <span>Remove / Change Video</span>
        </button>
      </div>

      <dl className="meta-grid">
        <div className="meta-item">
          <dt>Original Size</dt>
          <dd>{formatFileSize(metadata.fileSize)}</dd>
        </div>
        <div className="meta-item">
          <dt>Format</dt>
          <dd>{metadata.format}</dd>
        </div>
        <div className="meta-item">
          <dt>Resolution</dt>
          <dd>{resolution}</dd>
        </div>
        <div className="meta-item">
          <dt>Duration</dt>
          <dd>{formatDuration(metadata.duration)}</dd>
        </div>
        <div className="meta-item">
          <dt>Frame Rate</dt>
          <dd>{metadata.fps ? `${metadata.fps} FPS` : 'Preserved from source'}</dd>
        </div>
        {metadata.videoCodec && (
          <div className="meta-item">
            <dt>Video Codec</dt>
            <dd>{metadata.videoCodec}</dd>
          </div>
        )}
        {metadata.audioCodec && (
          <div className="meta-item">
            <dt>Audio Codec</dt>
            <dd>{metadata.audioCodec}</dd>
          </div>
        )}
      </dl>

      {isLargeFile && (
        <div className="inline-notice inline-notice-warning" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            This file is over 1 GB. Browser-based FFmpeg processing loads the video into memory, so
            very large files may exceed browser memory limits on some devices.
          </span>
        </div>
      )}
    </section>
  );
}
