import { AlertCircle, ArrowRight, CheckCircle2, Download, RotateCcw } from 'lucide-react';
import { formatDuration, formatFileSize } from '../services/fileUtils';
import type { CompressionResult } from '../types/video';

interface CompressionResultsProps {
  result: CompressionResult;
  onReset: () => void;
}

export function CompressionResults({ result, onReset }: CompressionResultsProps) {
  const originalResolution =
    result.originalWidth && result.originalHeight
      ? `${result.originalWidth} × ${result.originalHeight}`
      : 'Unavailable';

  const outputResolution =
    result.outputWidth && result.outputHeight
      ? `${result.outputWidth} × ${result.outputHeight}`
      : originalResolution;

  const absDiff = Math.abs(result.spaceSaved);
  const absPercent = Math.abs(result.reductionPercent).toFixed(2);

  return (
    <section className="glass-card section-card results-card" aria-labelledby="results-heading">
      <div className="results-banner">
        {result.isLargerThanOriginal ? (
          <div className="results-status results-status-warning">
            <AlertCircle size={22} aria-hidden="true" />
            <div>
              <h2 id="results-heading" className="card-title">
                Output File Is Larger Than Original
              </h2>
              <p className="card-subtitle">
                This video was already highly compressed or encoded in Lossless mode, so
                re-encoding increased the file size by {formatFileSize(absDiff)} ({absPercent}%).
              </p>
            </div>
          </div>
        ) : (
          <div className="results-status results-status-success">
            <CheckCircle2 size={22} aria-hidden="true" />
            <div>
              <h2 id="results-heading" className="card-title">
                Compression Completed
              </h2>
              <p className="card-subtitle">
                Reduced file size by {formatFileSize(absDiff)} ({absPercent}% smaller) while
                preserving resolution and duration.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="comparison-strip">
        <div className="size-box">
          <span className="size-box-label">Original Size</span>
          <strong className="size-box-value">{formatFileSize(result.originalSize)}</strong>
        </div>

        <ArrowRight size={20} className="comparison-arrow" aria-hidden="true" />

        <div className="size-box size-box-output">
          <span className="size-box-label">Compressed Size</span>
          <strong className="size-box-value">{formatFileSize(result.compressedSize)}</strong>
        </div>

        <div
          className={`savings-pill ${result.isLargerThanOriginal ? 'is-larger' : 'is-saved'}`}
        >
          <span className="savings-label">
            {result.isLargerThanOriginal ? 'Size Increase' : 'Space Saved'}
          </span>
          <strong className="savings-value">
            {result.isLargerThanOriginal ? '+' : ''}
            {formatFileSize(absDiff)} ({result.isLargerThanOriginal ? '+' : ''}
            {absPercent}%)
          </strong>
        </div>
      </div>

      <dl className="meta-grid results-meta">
        <div className="meta-item">
          <dt>Original Resolution</dt>
          <dd>{originalResolution}</dd>
        </div>
        <div className="meta-item">
          <dt>Output Resolution</dt>
          <dd>{outputResolution}</dd>
        </div>
        <div className="meta-item">
          <dt>Original Duration</dt>
          <dd>{formatDuration(result.originalDuration)}</dd>
        </div>
        <div className="meta-item">
          <dt>Output Duration</dt>
          <dd>{formatDuration(result.outputDuration)}</dd>
        </div>
      </dl>

      <div className="results-actions">
        <a
          href={result.outputUrl}
          download={result.outputFilename}
          className="btn-primary btn-large"
        >
          <Download size={19} aria-hidden="true" />
          <span>Download Compressed Video</span>
        </a>

        <button type="button" className="btn-secondary btn-large" onClick={onReset}>
          <RotateCcw size={17} aria-hidden="true" />
          <span>Compress Another Video</span>
        </button>
      </div>
    </section>
  );
}
