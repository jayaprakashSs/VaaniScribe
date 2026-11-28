import { logger } from '../../lib/logger.js';
import type { ISttSession, SttServerEvent, SttSessionConfig } from './stt.types.js';

/**
 * Wraps raw 16-bit PCM mono audio into a minimal RIFF/WAV container
 * so standard open-source Whisper HTTP servers (/v1/audio/transcriptions)
 * can decode buffered real-time chunks directly.
 */
function encodeWavFromPcm16(pcmChunks: Buffer[], sampleRate = 16000): Buffer {
  const pcmData = Buffer.concat(pcmChunks);
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2;

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32); // Block align
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write('data', 36);
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}

function computeRms(pcmBuffer: Buffer): number {
  const sampleCount = Math.floor(pcmBuffer.length / 2);
  if (sampleCount === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < sampleCount; i++) {
    const sample = pcmBuffer.readInt16LE(i * 2) / 32768;
    sumSquares += sample * sample;
  }
  return Math.sqrt(sumSquares / sampleCount);
}

/**
 * Self-hosted open-source Whisper adapter (compatible with faster-whisper-server / speaches / whisper.cpp)
 * using OpenAI-compatible POST /v1/audio/transcriptions on rolling 2.5s PCM windows.
 */
export class WhisperHttpSttSession implements ISttSession {
  public readonly providerName = 'whisper-local';
  private chunks: Buffer[] = [];
  private isClosed = false;
  private isFlushing = false;
  private readonly timer: NodeJS.Timeout;
  private readonly startedAt = Date.now();

  constructor(
    private readonly serverUrl: string,
    private readonly model: string,
    private readonly config: SttSessionConfig,
    private readonly emit: (event: SttServerEvent) => void,
  ) {
    this.emit({
      type: 'status',
      state: 'ready',
      provider: this.providerName,
      model: this.model,
      message: 'Connected to self-hosted Whisper STT server',
    });

    this.timer = setInterval(() => {
      void this.processBufferedAudio(false);
    }, 2500);
  }

  sendPcmAudio(pcm16Base64: string): void {
    if (this.isClosed) return;
    this.chunks.push(Buffer.from(pcm16Base64, 'base64'));
  }

  flush(): void {
    void this.processBufferedAudio(true);
  }

  close(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    clearInterval(this.timer);
    this.emit({
      type: 'status',
      state: 'closed',
      provider: this.providerName,
      model: this.model,
    });
  }

  private async processBufferedAudio(forceFinal: boolean): Promise<void> {
    if (this.isFlushing || this.chunks.length === 0) return;

    const batch = this.chunks;
    this.chunks = [];
    const combined = Buffer.concat(batch);

    // Skip near-silent windows (< 0.4s or RMS < 0.004) to prevent hallucinated tokens
    if (combined.length < 16000 * 2 * 0.4 || computeRms(combined) < 0.004) {
      return;
    }

    this.isFlushing = true;
    try {
      const wav = encodeWavFromPcm16([combined], 16000);
      const form = new FormData();
      form.append('file', new Blob([wav], { type: 'audio/wav' }), 'chunk.wav');
      form.append('model', this.model);
      if (this.config.languageHint === 'hi-IN') {
        form.append('language', 'hi');
      } else if (this.config.languageHint === 'en-IN' || this.config.languageHint === 'en-US') {
        form.append('language', 'en');
      }

      const base = this.serverUrl.replace(/\/$/, '');
      const response = await fetch(`${base}/v1/audio/transcriptions`, {
        method: 'POST',
        body: form,
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Whisper server HTTP ${response.status}: ${body.slice(0, 200)}`);
      }

      const json = (await response.json()) as { text?: string; language?: string };
      const text = json.text?.trim();
      if (text) {
        this.emit({
          type: 'transcript',
          text,
          isFinal: true,
          detectedLanguage: json.language ?? this.config.languageHint,
          timestampMs: Date.now() - this.startedAt,
        });
      }
    } catch (error) {
      logger.error({ error }, 'Whisper HTTP chunk transcription failed');
      if (!forceFinal) {
        this.emit({
          type: 'status',
          state: 'error',
          provider: this.providerName,
          message: error instanceof Error ? error.message : 'Whisper transcription failed',
        });
      }
    } finally {
      this.isFlushing = false;
    }
  }
}
