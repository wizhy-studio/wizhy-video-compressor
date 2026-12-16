import type { FFmpeg } from '@ffmpeg/ffmpeg';
import type {
  CompressionPreset,
  CompressionProgressState,
  CompressionResult,
  PresetOption,
  VideoMetadata,
} from '../types/video';
import { buildCompressedFilename } from './fileUtils';
import { probeOutputVideoBlob } from './videoMetadata';

export const COMPRESSION_PRESETS: PresetOption[] = [
  {
    id: 'high-quality',
    label: 'High Quality',
    badge: 'Recommended',
    description:
      'Visually near-lossless output. Preserves original resolution, frame rate, and fine visual detail while reducing file size.',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    description:
      'Good balance between file size reduction and visual clarity for everyday sharing and storage.',
  },
  {
    id: 'smaller-file',
    label: 'Smaller File',
    description:
      'Prioritizes smaller file size over maximum fidelity; some visible compression artifacts may appear.',
  },
  {
    id: 'lossless',
    label: 'Lossless',
    description:
      'Preserves decoded video quality (H.264 CRF 0). File size may not shrink and can sometimes increase.',
    note: 'Best for archival or already-uncompressed sources; re-encoding compressed video losslessly often increases size.',
  },
];

interface ParsedStreamInfo {
  duration: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  hasAudio: boolean;
}

function parseDurationFromLog(line: string): number | null {
  const match = line.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const total = hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) && total > 0 ? total : null;
}

function parseVideoStreamLine(line: string): Partial<ParsedStreamInfo> {
  const result: Partial<ParsedStreamInfo> = {};
  const codecMatch = line.match(/Video:\s*([a-zA-Z0-9_-]+)/);
  if (codecMatch) {
    result.videoCodec = codecMatch[1].toUpperCase();
  }

  const resMatch = line.match(/,\s*(\d{2,5})x(\d{2,5})(?:\s|,|\[)/);
  if (resMatch) {
    result.width = Number(resMatch[1]);
    result.height = Number(resMatch[2]);
  }

  const fpsMatch = line.match(/(\d+(?:\.\d+)?)\s*fps/);
  if (fpsMatch) {
    const fps = Number(fpsMatch[1]);
    if (Number.isFinite(fps) && fps > 0) {
      result.fps = Number(fps.toFixed(2));
    }
  }
  return result;
}

function parseAudioStreamLine(line: string): Partial<ParsedStreamInfo> {
  const codecMatch = line.match(/Audio:\s*([a-zA-Z0-9_-]+)/);
  if (!codecMatch) return {};
  return {
    audioCodec: codecMatch[1].toUpperCase(),
    hasAudio: true,
  };
}

function mapFFmpegError(logs: string[], rawError: unknown): string {
  const combined = logs.join('\n');

  if (
    combined.includes('Invalid data found when processing input') ||
    combined.includes('moov atom not found') ||
    combined.includes('End of file')
  ) {
    return 'This video file appears to be corrupted or incomplete and cannot be decoded.';
  }

  if (
    combined.includes('Cannot allocate memory') ||
    combined.includes('out of memory') ||
    combined.includes('RangeError: Array buffer allocation failed')
  ) {
    return 'Your browser ran out of memory while processing this video. Try closing other tabs or using a smaller file.';
  }

  if (
    combined.includes('Decoder') &&
    (combined.includes('not found') || combined.includes('not supported'))
  ) {
    return 'This video uses a codec that is not supported by the browser FFmpeg build.';
  }

  if (combined.includes('does not contain any stream')) {
    return 'No valid video stream was found in this file.';
  }

  if (rawError instanceof Error && rawError.message) {
    if (rawError.message.toLowerCase().includes('memory')) {
      return 'Your browser ran out of memory while processing this video. Try a smaller file or close other tabs.';
    }
    return `Compression failed: ${rawError.message}`;
  }

  return 'Unable to compress this video in the browser. The file may be corrupted or use an unsupported codec.';
}

export class VideoCompressionEngine {
  private ffmpeg: FFmpeg | null = null;
  private isLoaded = false;
  private isRunning = false;
  private isCancelled = false;

  public async compress(params: {
    file: File;
    metadata: VideoMetadata;
    preset: CompressionPreset;
    onProgress: (state: CompressionProgressState) => void;
    onMetadataUpdate?: (patch: Partial<VideoMetadata>) => void;
  }): Promise<CompressionResult> {
    if (this.isRunning) {
      throw new Error('A compression operation is already in progress.');
    }

    const { file, metadata, preset, onProgress, onMetadataUpdate } = params;
    this.isRunning = true;
    this.isCancelled = false;

    const startTime = performance.now();
    const logs: string[] = [];
    let currentSection: 'input' | 'output' = 'input';

    const inputInfo: ParsedStreamInfo = {
      duration: metadata.duration,
      width: metadata.width,
      height: metadata.height,
      fps: metadata.fps,
      videoCodec: metadata.videoCodec,
      audioCodec: metadata.audioCodec,
      hasAudio: false,
    };

    const outputInfo: ParsedStreamInfo = {
      duration: null,
      width: null,
      height: null,
      fps: null,
      videoCodec: null,
      audioCodec: null,
      hasAudio: false,
    };

    let currentStatus = 'Preparing video...';
    let lastProgress: number | null = null;

    const emitProgress = (statusMessage: string, progress: number | null) => {
      currentStatus = statusMessage;
      lastProgress = progress;
      const elapsedSeconds = (performance.now() - startTime) / 1000;
      let estimatedRemainingSeconds: number | null = null;

      if (
        progress !== null &&
        Number.isFinite(progress) &&
        progress >= 0.05 &&
        progress < 0.99 &&
        elapsedSeconds >= 3
      ) {
        const totalEstimated = elapsedSeconds / progress;
        const remaining = totalEstimated - elapsedSeconds;
        if (Number.isFinite(remaining) && remaining > 0) {
          estimatedRemainingSeconds = Math.round(remaining);
        }
      }

      onProgress({
        statusMessage,
        progress,
        elapsedSeconds,
        estimatedRemainingSeconds,
      });
    };

    emitProgress('Preparing video...', null);

    let inputName = '';
    let outputName = '';
    let activeFfmpeg: FFmpeg | null = null;
    let activeLogHandler: (({ message }: { message: string }) => void) | null = null;
    let activeProgressHandler: (({ progress }: { progress: number }) => void) | null = null;

    try {
      const [{ FFmpeg: FFmpegClass }, { fetchFile }] = await Promise.all([
        import('@ffmpeg/ffmpeg'),
        import('@ffmpeg/util'),
      ]);

      if (this.isCancelled) {
        throw new Error('CANCELLED');
      }

      if (!this.ffmpeg) {
        this.ffmpeg = new FFmpegClass();
      }

      const ffmpeg = this.ffmpeg;

      const handleLog = ({ message }: { message: string }) => {
        logs.push(message);
        if (logs.length > 300) logs.shift();

        if (message.includes('Output #0')) {
          currentSection = 'output';
        } else if (message.includes('Input #0')) {
          currentSection = 'input';
        }

        const target = currentSection === 'input' ? inputInfo : outputInfo;

        const dur = parseDurationFromLog(message);
        if (dur !== null && target.duration === null) {
          target.duration = dur;
        }

        if (message.includes('Stream #') && message.includes('Video:')) {
          const parsed = parseVideoStreamLine(message);
          Object.assign(target, parsed);
        }

        if (message.includes('Stream #') && message.includes('Audio:')) {
          const parsed = parseAudioStreamLine(message);
          Object.assign(target, parsed);
        }

        if (currentSection === 'input' && onMetadataUpdate) {
          onMetadataUpdate({
            width: inputInfo.width ?? metadata.width,
            height: inputInfo.height ?? metadata.height,
            duration: inputInfo.duration ?? metadata.duration,
            fps: inputInfo.fps ?? metadata.fps,
            videoCodec: inputInfo.videoCodec ?? metadata.videoCodec,
            audioCodec: inputInfo.audioCodec ?? metadata.audioCodec,
            hasAudio: inputInfo.hasAudio,
          });
        }
      };

      const handleProgress = ({ progress }: { progress: number }) => {
        if (this.isCancelled) return;
        const validProgress =
          typeof progress === 'number' && Number.isFinite(progress) && progress >= 0 && progress <= 1
            ? progress
            : null;
        emitProgress('Compressing video...', validProgress);
      };

      activeFfmpeg = ffmpeg;
      activeLogHandler = handleLog;
      activeProgressHandler = handleProgress;
      ffmpeg.on('log', handleLog);
      ffmpeg.on('progress', handleProgress);

      if (!this.isLoaded) {
        emitProgress('Preparing video...', null);
        const baseUrl = `${window.location.origin}/ffmpeg`;
        try {
          await ffmpeg.load({
            coreURL: `${baseUrl}/ffmpeg-core.js`,
            wasmURL: `${baseUrl}/ffmpeg-core.wasm`,
          });
          this.isLoaded = true;
        } catch (loadErr) {
          this.ffmpeg = null;
          this.isLoaded = false;
          throw new Error(
            loadErr instanceof Error
              ? `Failed to initialize video compression engine: ${loadErr.message}`
              : 'Failed to initialize video compression engine.'
          );
        }
      }

      if (this.isCancelled) {
        throw new Error('CANCELLED');
      }

      emitProgress('Analyzing video...', null);

      const ext = metadata.extension || 'mp4';
      inputName = `input_${Date.now()}.${ext}`;
      outputName = `output_${Date.now()}.mp4`;

      const fileData = await fetchFile(file);
      if (this.isCancelled) {
        throw new Error('CANCELLED');
      }

      await ffmpeg.writeFile(inputName, fileData);

      emitProgress('Compression started...', 0);

      const args = this.buildFFmpegArgs(inputName, outputName, preset, metadata);

      const exitCode = await ffmpeg.exec(args);

      if (this.isCancelled) {
        throw new Error('CANCELLED');
      }

      if (exitCode !== 0) {
        throw new Error(mapFFmpegError(logs, new Error(`FFmpeg exited with code ${exitCode}`)));
      }

      emitProgress('Finalizing video...', 0.99);

      const outputRaw = await ffmpeg.readFile(outputName);
      if (!(outputRaw instanceof Uint8Array) || outputRaw.byteLength === 0) {
        throw new Error('Compression produced an empty output file.');
      }

      const outputBuffer = outputRaw.slice().buffer;
      const outputBlob = new Blob([outputBuffer], { type: 'video/mp4' });
      const outputUrl = URL.createObjectURL(outputBlob);

      // Verify output media properties via native browser video probe
      const outputProbe = await probeOutputVideoBlob(outputBlob);

      const originalSize = file.size;
      const compressedSize = outputBlob.size;
      const spaceSaved = originalSize - compressedSize;
      const reductionPercent =
        originalSize > 0 ? (spaceSaved / originalSize) * 100 : 0;

      emitProgress('Compression completed!', 1);

      return {
        outputBlob,
        outputUrl,
        outputFilename: buildCompressedFilename(metadata.filename, 'mp4'),
        originalSize,
        compressedSize,
        spaceSaved,
        reductionPercent,
        isLargerThanOriginal: compressedSize > originalSize,
        originalWidth: inputInfo.width ?? metadata.width,
        originalHeight: inputInfo.height ?? metadata.height,
        outputWidth: outputProbe.width ?? outputInfo.width ?? inputInfo.width ?? metadata.width,
        outputHeight:
          outputProbe.height ?? outputInfo.height ?? inputInfo.height ?? metadata.height,
        originalDuration: inputInfo.duration ?? metadata.duration,
        outputDuration:
          outputProbe.duration ??
          outputInfo.duration ??
          inputInfo.duration ??
          metadata.duration,
        originalFps: inputInfo.fps ?? metadata.fps,
        outputFps: outputInfo.fps ?? inputInfo.fps ?? metadata.fps,
        presetUsed: preset,
      };
    } catch (err) {
      if (this.isCancelled || (err instanceof Error && err.message === 'CANCELLED')) {
        throw new Error('CANCELLED');
      }
      if (err instanceof Error && err.message.startsWith('Failed to initialize')) {
        throw err;
      }
      throw new Error(mapFFmpegError(logs, err));
    } finally {
      if (activeFfmpeg && !this.isCancelled) {
        if (activeLogHandler) activeFfmpeg.off('log', activeLogHandler);
        if (activeProgressHandler) activeFfmpeg.off('progress', activeProgressHandler);
      }
      if (this.ffmpeg && this.isLoaded && !this.isCancelled) {
        try {
          if (inputName) await this.ffmpeg.deleteFile(inputName);
        } catch {
          // Ignore cleanup errors
        }
        try {
          if (outputName) await this.ffmpeg.deleteFile(outputName);
        } catch {
          // Ignore cleanup errors
        }
      }
      this.isRunning = false;
      void currentStatus;
      void lastProgress;
    }
  }

  private buildFFmpegArgs(
    inputName: string,
    outputName: string,
    preset: CompressionPreset,
    metadata: VideoMetadata
  ): string[] {
    const args: string[] = ['-i', inputName, '-map', '0:v:0', '-map', '0:a:0?'];

    switch (preset) {
      case 'high-quality':
        args.push(
          '-c:v',
          'libx264',
          '-crf',
          '19',
          '-preset',
          'fast',
          '-pix_fmt',
          'yuv420p'
        );
        break;
      case 'balanced':
        args.push(
          '-c:v',
          'libx264',
          '-crf',
          '23',
          '-preset',
          'fast',
          '-pix_fmt',
          'yuv420p'
        );
        break;
      case 'smaller-file':
        args.push(
          '-c:v',
          'libx264',
          '-crf',
          '28',
          '-preset',
          'fast',
          '-pix_fmt',
          'yuv420p'
        );
        break;
      case 'lossless':
        args.push('-c:v', 'libx264', '-crf', '0', '-preset', 'fast');
        break;
    }

    // Audio encoding: preserve AAC/MP3 in high-quality/lossless if possible, else transcode to AAC
    const audioCodecLower = (metadata.audioCodec || '').toLowerCase();
    const isMp4CompatibleAudio =
      audioCodecLower.includes('aac') || audioCodecLower.includes('mp3');

    if ((preset === 'high-quality' || preset === 'lossless') && isMp4CompatibleAudio) {
      args.push('-c:a', 'copy');
    } else if (preset === 'high-quality' || preset === 'lossless') {
      args.push('-c:a', 'aac', '-b:a', '192k');
    } else if (preset === 'balanced') {
      args.push('-c:a', 'aac', '-b:a', '128k');
    } else {
      args.push('-c:a', 'aac', '-b:a', '96k');
    }

    args.push('-movflags', '+faststart', '-y', outputName);
    return args;
  }

  public cancel(): void {
    if (!this.isRunning) return;
    this.isCancelled = true;
    if (this.ffmpeg) {
      try {
        this.ffmpeg.terminate();
      } catch {
        // Ignore termination error
      }
      this.ffmpeg = null;
      this.isLoaded = false;
    }
    this.isRunning = false;
  }

  public dispose(): void {
    this.isCancelled = true;
    if (this.ffmpeg) {
      try {
        this.ffmpeg.terminate();
      } catch {
        // Ignore
      }
      this.ffmpeg = null;
      this.isLoaded = false;
    }
    this.isRunning = false;
  }
}

export const compressionEngine = new VideoCompressionEngine();
