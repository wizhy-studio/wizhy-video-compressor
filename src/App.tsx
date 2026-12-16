import { AlertTriangle, RotateCcw, Shield } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { CompressionProgress } from './components/CompressionProgress';
import { CompressionResults } from './components/CompressionResults';
import { CompressionSettings } from './components/CompressionSettings';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { UploadSection } from './components/UploadSection';
import { VideoDetails } from './components/VideoDetails';
import { compressionEngine } from './services/ffmpegService';
import { validateVideoFile } from './services/fileUtils';
import { extractInitialVideoMetadata } from './services/videoMetadata';
import type {
  AppPhase,
  CompressionPreset,
  CompressionProgressState,
  CompressionResult,
  VideoMetadata,
} from './types/video';

const INITIAL_PROGRESS: CompressionProgressState = {
  statusMessage: 'Preparing video...',
  progress: null,
  elapsedSeconds: 0,
  estimatedRemainingSeconds: null,
};

export function App() {
  const [phase, setPhase] = useState<AppPhase>('idle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [preset, setPreset] = useState<CompressionPreset>('high-quality');
  const [progressState, setProgressState] = useState<CompressionProgressState>(INITIAL_PROGRESS);
  const [result, setResult] = useState<CompressionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeOutputUrlRef = useRef<string | null>(null);

  const revokeActiveOutputUrl = useCallback(() => {
    if (activeOutputUrlRef.current) {
      URL.revokeObjectURL(activeOutputUrlRef.current);
      activeOutputUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    const handleBeforeUnload = () => {
      revokeActiveOutputUrl();
      compressionEngine.dispose();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      handleBeforeUnload();
    };
  }, [revokeActiveOutputUrl]);

  const handleFileSelected = useCallback(
    async (file: File) => {
      if (phase === 'processing') return;

      revokeActiveOutputUrl();
      setResult(null);
      setErrorMessage(null);

      const validation = validateVideoFile(file);
      if (!validation.valid) {
        setSelectedFile(null);
        setMetadata(null);
        setErrorMessage(validation.error || 'Invalid video file.');
        setPhase('error');
        return;
      }

      setSelectedFile(file);
      const extracted = await extractInitialVideoMetadata(file);
      setMetadata(extracted);
      setPhase('ready');
    },
    [phase, revokeActiveOutputUrl]
  );

  const handleReset = useCallback(() => {
    if (phase === 'processing') {
      compressionEngine.cancel();
    }
    revokeActiveOutputUrl();
    setSelectedFile(null);
    setMetadata(null);
    setResult(null);
    setErrorMessage(null);
    setProgressState(INITIAL_PROGRESS);
    setPhase('idle');
  }, [phase, revokeActiveOutputUrl]);

  const handleStartCompression = useCallback(async () => {
    if (!selectedFile || !metadata || phase === 'processing') return;

    revokeActiveOutputUrl();
    setResult(null);
    setErrorMessage(null);
    setProgressState(INITIAL_PROGRESS);
    setPhase('processing');

    try {
      const compressionResult = await compressionEngine.compress({
        file: selectedFile,
        metadata,
        preset,
        onProgress: (nextState) => {
          setProgressState(nextState);
        },
        onMetadataUpdate: (patch) => {
          setMetadata((prev) => (prev ? { ...prev, ...patch } : prev));
        },
      });

      activeOutputUrlRef.current = compressionResult.outputUrl;
      setResult(compressionResult);
      setPhase('completed');
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED') {
        setProgressState(INITIAL_PROGRESS);
        setPhase('ready');
        return;
      }

      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while compressing the video.'
      );
      setPhase('error');
    }
  }, [selectedFile, metadata, phase, preset, revokeActiveOutputUrl]);

  const handleCancel = useCallback(() => {
    compressionEngine.cancel();
    setProgressState(INITIAL_PROGRESS);
    setPhase(selectedFile && metadata ? 'ready' : 'idle');
  }, [selectedFile, metadata]);

  return (
    <div className="app-shell">
      <Header />

      <main className="main-content">
        <div className="container app-container">
          <section className="hero-section">
            <h1 className="hero-title">Compress Videos Without Compromising Quality</h1>
            <p className="hero-subtitle">
              Reduce video file sizes while preserving the visual quality you care about. Simple,
              fast, and private.
            </p>
          </section>

          <div className="workspace-area">
            {phase === 'idle' && <UploadSection onFileSelected={handleFileSelected} />}

            {phase === 'ready' && metadata && (
              <div className="ready-stack">
                <VideoDetails metadata={metadata} onRemove={handleReset} />
                <CompressionSettings
                  selectedPreset={preset}
                  onSelectPreset={setPreset}
                  onStartCompression={handleStartCompression}
                />
              </div>
            )}

            {phase === 'processing' && metadata && (
              <CompressionProgress
                progressState={progressState}
                originalSize={metadata.fileSize}
                preset={preset}
                onCancel={handleCancel}
              />
            )}

            {phase === 'completed' && result && (
              <CompressionResults result={result} onReset={handleReset} />
            )}

            {phase === 'error' && (
              <section className="glass-card section-card error-card" role="alert">
                <div className="error-header">
                  <div className="error-icon-wrap" aria-hidden="true">
                    <AlertTriangle size={22} />
                  </div>
                  <div>
                    <h2 className="card-title">Unable to Process Video</h2>
                    <p className="error-message">{errorMessage}</p>
                  </div>
                </div>

                <div className="error-actions">
                  {selectedFile && metadata && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setErrorMessage(null);
                        setPhase('ready');
                      }}
                    >
                      Try Again
                    </button>
                  )}
                  <button type="button" className="btn-secondary" onClick={handleReset}>
                    <RotateCcw size={16} aria-hidden="true" />
                    <span>Upload Another Video</span>
                  </button>
                </div>
              </section>
            )}
          </div>

          <aside className="privacy-strip" aria-label="Privacy guarantee">
            <Shield size={16} aria-hidden="true" />
            <p>
              <strong>Zero server uploads:</strong> All analysis and FFmpeg compression run locally
              in your browser. Your files never leave your device.
            </p>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default App;
