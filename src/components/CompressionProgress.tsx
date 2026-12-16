import { Loader2, X } from 'lucide-react';
import { COMPRESSION_PRESETS } from '../services/ffmpegService';
import { formatDuration, formatFileSize } from '../services/fileUtils';
import type { CompressionPreset, CompressionProgressState } from '../types/video';

interface CompressionProgressProps {
  progressState: CompressionProgressState;
  originalSize: number;
  preset: CompressionPreset;
  onCancel: () => void;
}

export function CompressionProgress({
  progressState,
  originalSize,
  preset,
  onCancel,
}: CompressionProgressProps) {
  const presetLabel =
    COMPRESSION_PRESETS.find((p) => p.id === preset)?.label ?? 'High Quality';

  const isIndeterminate = progressState.progress === null;
  const percent = isIndeterminate ? null : Math.round((progressState.progress ?? 0) * 100);

  return (
    <section
      className="glass-card section-card progress-card"
      aria-labelledby="progress-heading"
      aria-live="polite"
    >
      <div className="progress-header">
        <div className="progress-status-wrap">
          <Loader2 size={20} className="spin-icon" aria-hidden="true" />
          <div>
            <h2 id="progress-heading" className="card-title">
              {progressState.statusMessage}
            </h2>
            <p className="card-subtitle">
              Processing locally in your browser — keep this tab open.
            </p>
          </div>
        </div>
        <div className="progress-percent" aria-label="Compression progress percentage">
          {percent !== null ? `${percent}%` : 'Working…'}
        </div>
      </div>

      <div
        className="progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
      >
        {isIndeterminate ? (
          <div className="progress-fill is-indeterminate" />
        ) : (
          <div className="progress-fill" style={{ width: `${percent}%` }} />
        )}
      </div>

      <dl className="progress-meta">
        <div>
          <dt>Original Size</dt>
          <dd>{formatFileSize(originalSize)}</dd>
        </div>
        <div>
          <dt>Compression Mode</dt>
          <dd>{presetLabel}</dd>
        </div>
        {progressState.estimatedRemainingSeconds !== null && (
          <div>
            <dt>Estimated Remaining</dt>
            <dd>{formatDuration(progressState.estimatedRemainingSeconds)}</dd>
          </div>
        )}
      </dl>

      <div className="progress-actions">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          <X size={16} aria-hidden="true" />
          <span>Cancel Compression</span>
        </button>
      </div>
    </section>
  );
}
