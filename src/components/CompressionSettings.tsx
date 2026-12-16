import { Sparkles } from 'lucide-react';
import { COMPRESSION_PRESETS } from '../services/ffmpegService';
import type { CompressionPreset } from '../types/video';

interface CompressionSettingsProps {
  selectedPreset: CompressionPreset;
  onSelectPreset: (preset: CompressionPreset) => void;
  onStartCompression: () => void;
  disabled?: boolean;
}

export function CompressionSettings({
  selectedPreset,
  onSelectPreset,
  onStartCompression,
  disabled = false,
}: CompressionSettingsProps) {
  return (
    <section className="glass-card section-card" aria-labelledby="compression-settings-heading">
      <div className="section-heading-group">
        <h2 id="compression-settings-heading" className="card-title">
          Compression Mode
        </h2>
        <p className="card-subtitle">
          Original resolution, frame rate, and aspect ratio are preserved by default.
        </p>
      </div>

      <div className="preset-grid" role="radiogroup" aria-label="Compression presets">
        {COMPRESSION_PRESETS.map((preset) => {
          const isSelected = selectedPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              className={`preset-card ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelectPreset(preset.id)}
            >
              <div className="preset-card-top">
                <span className="preset-label">{preset.label}</span>
                {preset.badge && <span className="preset-badge">{preset.badge}</span>}
              </div>
              <p className="preset-description">{preset.description}</p>
              {preset.note && <p className="preset-note">{preset.note}</p>}
            </button>
          );
        })}
      </div>

      <div className="primary-action-row">
        <button
          type="button"
          className="btn-primary btn-large"
          onClick={onStartCompression}
          disabled={disabled}
        >
          <Sparkles size={19} aria-hidden="true" />
          <span>Compress Video</span>
        </button>
      </div>
    </section>
  );
}
