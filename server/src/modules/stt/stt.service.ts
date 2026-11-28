import { env } from '../../config/env.js';
import { GeminiLiveSttSession } from './gemini-live.provider.js';
import type { ISttSession, SttServerEvent, SttSessionConfig } from './stt.types.js';
import { WhisperHttpSttSession } from './whisper-http.provider.js';

export function resolveActiveSttProvider(
  requested: 'auto' | 'gemini' | 'whisper' = env.STT_PROVIDER,
): 'gemini' | 'whisper' | 'none' {
  if (requested === 'whisper') {
    return env.WHISPER_SERVER_URL ? 'whisper' : 'none';
  }
  if (requested === 'gemini') {
    return env.GEMINI_API_KEY ? 'gemini' : 'none';
  }
  if (env.GEMINI_API_KEY) {
    return 'gemini';
  }
  if (env.WHISPER_SERVER_URL) {
    return 'whisper';
  }
  return 'none';
}

export function createSttSession(
  config: SttSessionConfig,
  emit: (event: SttServerEvent) => void,
): ISttSession | null {
  const provider = resolveActiveSttProvider(config.provider ?? env.STT_PROVIDER);

  if (provider === 'gemini' && env.GEMINI_API_KEY) {
    return new GeminiLiveSttSession(
      env.GEMINI_API_KEY,
      env.GEMINI_LIVE_MODEL,
      config,
      emit,
    );
  }

  if (provider === 'whisper' && env.WHISPER_SERVER_URL) {
    return new WhisperHttpSttSession(
      env.WHISPER_SERVER_URL,
      env.WHISPER_MODEL,
      config,
      emit,
    );
  }

  return null;
}
