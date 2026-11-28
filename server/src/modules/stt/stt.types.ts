export type SttLanguageHint = 'multilingual' | 'hi-IN' | 'en-IN' | 'en-US' | 'auto';

export interface SttSessionConfig {
  languageHint: SttLanguageHint;
  provider?: 'auto' | 'gemini' | 'whisper';
}

export interface SttTranscriptEvent {
  type: 'transcript';
  text: string;
  isFinal: boolean;
  detectedLanguage?: string;
  timestampMs: number;
}

export interface SttStatusEvent {
  type: 'status';
  state: 'connecting' | 'ready' | 'closed' | 'error';
  provider: string;
  model?: string;
  message?: string;
}

export type SttServerEvent = SttTranscriptEvent | SttStatusEvent;

export interface ISttSession {
  readonly providerName: string;
  sendPcmAudio(pcm16Base64: string, sampleRate?: number): void;
  flush(): void;
  close(): void;
}
