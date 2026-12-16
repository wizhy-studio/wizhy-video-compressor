import { UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { ACCEPTED_FILE_INPUT, SUPPORTED_EXTENSIONS } from '../services/fileUtils';

interface UploadSectionProps {
  onFileSelected: (file: File) => void;
  disabled?: boolean;
}

export function UploadSection({ onFileSelected, disabled = false }: UploadSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (disabled || !files || files.length === 0) return;
    onFileSelected(files[0]);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const openPicker = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPicker();
    }
  };

  return (
    <section aria-label="Upload video">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Drop your video here or browse files"
        className={`glass-card upload-dropzone ${isDragging ? 'is-dragging' : ''}`}
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_FILE_INPUT}
          className="sr-only"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />

        <div className="upload-icon-wrap" aria-hidden="true">
          <UploadCloud size={32} />
        </div>

        <h2 className="upload-title">Drop your video here</h2>
        <p className="upload-subtitle">
          or <span className="upload-browse-link">browse files</span> from your device
        </p>

        <div className="upload-formats" aria-label="Supported formats">
          {SUPPORTED_EXTENSIONS.map((ext) => (
            <span key={ext} className="format-pill">
              {ext.toUpperCase()}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
