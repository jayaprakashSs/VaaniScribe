import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from '@google/genai';
import { logger } from '../../lib/logger.js';
import { detectLanguagesFromText } from '../../lib/text-metrics.js';
import type { ISttSession, SttServerEvent, SttSessionConfig } from './stt.types.js';

function buildLanguageInstruction(hint: SttSessionConfig['languageHint']): string {
  switch (hint) {
    case 'hi-IN':
      return 'The user is speaking primarily in Hindi (hi-IN).';
    case 'en-IN':
      return 'The user is speaking primarily in Indian English (en-IN).';
    case 'en-US':
      return 'The user is speaking primarily in US English (en-US).';
    case 'multilingual':
      return 'The user is speaking in a multilingual mix of Hindi and English (Hinglish, hi-IN and en-IN).';
    case 'auto':
    default:
      return 'Auto-detect the spoken language (Hindi, English, or mixed Hinglish).';
  }
}

export class GeminiLiveSttSession implements ISttSession {
  public readonly providerName = 'gemini-3.1-flash-live';
  private session: Session | null = null;
  private isClosed = false;
  private pendingAudioQueue: string[] = [];
  private currentUtterance = '';
  private utteranceStartedAtMs = 0;
  private readonly sessionStartedAt = Date.now();

  constructor(
    apiKey: string,
    private readonly model: string,
    private readonly config: SttSessionConfig,
    private readonly emit: (event: SttServerEvent) => void,
  ) {
    this.emit({
      type: 'status',
      state: 'connecting',
      provider: this.providerName,
      model: this.model,
      message: 'Connecting to Gemini Live API...',
    });

    void this.connect(apiKey);
  }

  private async connect(apiKey: string): Promise<void> {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const langNote = buildLanguageInstruction(this.config.languageHint);

      const session = await ai.live.connect({
        model: this.model,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          systemInstruction: `You are a silent real-time multilingual transcription listener. Never reply with spoken audio unless directly addressed; listen silently so input audio transcription accurately captures the user. ${langNote}`,
        },
        callbacks: {
          onopen: () => {
            if (this.isClosed) return;
            this.emit({
              type: 'status',
              state: 'ready',
              provider: this.providerName,
              model: this.model,
              message: 'Listening via Gemini 3.1 Live',
            });
          },
          onmessage: (message: LiveServerMessage) => {
            this.handleServerMessage(message);
          },
          onerror: (event: { message?: string }) => {
            logger.error({ message: event.message }, 'Gemini Live WebSocket error');
            if (!this.isClosed) {
              this.emit({
                type: 'status',
                state: 'error',
                provider: this.providerName,
                model: this.model,
                message: event.message || 'Gemini Live connection error',
              });
            }
          },
          onclose: (event: { code?: number; reason?: string }) => {
            logger.info({ code: event.code, reason: event.reason }, 'Gemini Live session closed');
            this.flushPendingUtterance();
            if (!this.isClosed) {
              this.isClosed = true;
              this.emit({
                type: 'status',
                state: 'closed',
                provider: this.providerName,
                model: this.model,
                message: event.reason || 'Gemini Live session ended',
              });
            }
          },
        },
      });

      if (this.isClosed) {
        session.close();
        return;
      }

      this.session = session;
      for (const chunk of this.pendingAudioQueue) {
        this.forwardChunk(chunk);
      }
      this.pendingAudioQueue = [];
    } catch (error) {
      logger.error({ error }, 'Failed to establish Gemini Live session');
      if (!this.isClosed) {
        this.emit({
          type: 'status',
          state: 'error',
          provider: this.providerName,
          model: this.model,
          message:
            error instanceof Error ? error.message : 'Failed to connect to Gemini Live API',
        });
      }
    }
  }

  private handleServerMessage(message: LiveServerMessage): void {
    const content = message.serverContent;
    if (!content) return;

    const inputTx = content.inputTranscription;
    if (inputTx?.text) {
      if (!this.currentUtterance) {
        this.utteranceStartedAtMs = Date.now() - this.sessionStartedAt;
      }
      this.currentUtterance += inputTx.text;
      const trimmed = this.currentUtterance.trim();

      if (trimmed) {
        const langs = detectLanguagesFromText(trimmed);
        this.emit({
          type: 'transcript',
          text: trimmed,
          isFinal: Boolean(inputTx.finished),
          detectedLanguage: langs.length > 1 ? 'hi-en' : (langs[0] ?? this.config.languageHint),
          timestampMs: this.utteranceStartedAtMs,
        });
      }

      if (inputTx.finished) {
        this.currentUtterance = '';
      }
    }

    if (content.turnComplete && this.currentUtterance.trim()) {
      this.flushPendingUtterance();
    }
  }

  private flushPendingUtterance(): void {
    const trimmed = this.currentUtterance.trim();
    if (!trimmed) return;
    const langs = detectLanguagesFromText(trimmed);
    this.emit({
      type: 'transcript',
      text: trimmed,
      isFinal: true,
      detectedLanguage: langs.length > 1 ? 'hi-en' : (langs[0] ?? this.config.languageHint),
      timestampMs: this.utteranceStartedAtMs,
    });
    this.currentUtterance = '';
  }

  private forwardChunk(pcm16Base64: string): void {
    if (!this.session || this.isClosed) return;
    this.session.sendRealtimeInput({
      audio: {
        data: pcm16Base64,
        mimeType: 'audio/pcm;rate=16000',
      },
    });
  }

  sendPcmAudio(pcm16Base64: string): void {
    if (this.isClosed) return;
    if (!this.session) {
      // Bound pre-connect queue to ~3s of chunks to avoid memory bloat
      if (this.pendingAudioQueue.length < 30) {
        this.pendingAudioQueue.push(pcm16Base64);
      }
      return;
    }
    this.forwardChunk(pcm16Base64);
  }

  flush(): void {
    this.flushPendingUtterance();
    if (this.session && !this.isClosed) {
      this.session.sendRealtimeInput({ audioStreamEnd: true });
    }
  }

  close(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    this.flushPendingUtterance();
    this.pendingAudioQueue = [];
    if (this.session) {
      try {
        this.session.close();
      } catch (error) {
        logger.warn({ error }, 'Error closing Gemini Live session');
      }
      this.session = null;
    }
    this.emit({
      type: 'status',
      state: 'closed',
      provider: this.providerName,
      model: this.model,
    });
  }
}
