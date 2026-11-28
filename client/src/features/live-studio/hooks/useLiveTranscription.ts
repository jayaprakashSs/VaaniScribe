import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AudioCaptureHandle,
  startMicrophonePcmCapture,
} from '../../../lib/audio-capture';
import type { TranscriptSegment } from '../../history/api/transcriptions.api';

export type LanguageHint = 'multilingual' | 'hi-IN' | 'en-IN' | 'en-US' | 'auto';
export type EnginePreference = 'server' | 'browser';
export type LiveState = 'idle' | 'connecting' | 'listening' | 'error';

interface ServerWsMessage {
  type: 'transcript' | 'status';
  text?: string;
  isFinal?: boolean;
  detectedLanguage?: string;
  timestampMs?: number;
  state?: 'connecting' | 'ready' | 'closed' | 'error';
  provider?: string;
  model?: string;
  message?: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useLiveTranscription() {
  const [liveState, setLiveState] = useState<LiveState>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('Ready to listen');
  const [activeProvider, setActiveProvider] = useState<string>('gemini-3.1-flash-live-preview');
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [interimText, setInterimText] = useState<string>('');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [levels, setLevels] = useState<number[]>(() => new Array(16).fill(0));
  const [isMicQuiet, setIsMicQuiet] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const captureRef = useRef<AudioCaptureHandle | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const quietTicksRef = useRef<number>(0);
  const interimTextRef = useRef<string>('');
  const shouldKeepBrowserListeningRef = useRef<boolean>(false);

  const stopTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (meterTimerRef.current !== null) {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    quietTicksRef.current = 0;
    setIsMicQuiet(false);
    setLevels(new Array(16).fill(0));
  }, []);

  const cleanupResources = useCallback(async () => {
    shouldKeepBrowserListeningRef.current = false;
    stopTimers();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      recognitionRef.current = null;
    }

    if (captureRef.current) {
      await captureRef.current.stop();
      captureRef.current = null;
    }

    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'stop' }));
      }
      wsRef.current.close();
      wsRef.current = null;
    }
  }, [stopTimers]);

  useEffect(() => {
    return () => {
      void cleanupResources();
    };
  }, [cleanupResources]);

  const startTimers = useCallback(() => {
    startedAtRef.current = Date.now();
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);

    meterTimerRef.current = window.setInterval(() => {
      if (captureRef.current) {
        const nextLevels = captureRef.current.getFrequencyLevels(16);
        setLevels(nextLevels);
        const peak = Math.max(...nextLevels);
        if (peak < 0.02) {
          quietTicksRef.current += 1;
          if (quietTicksRef.current >= 38) {
            setIsMicQuiet(true);
          }
        } else {
          quietTicksRef.current = 0;
          setIsMicQuiet(false);
        }
      } else {
        setLevels((prev) => prev.map((_, idx) => (idx % 3 === 0 ? 0.35 : 0.18)));
      }
    }, 90);
  }, []);

  const startBrowserSpeech = useCallback(
    (languageHint: LanguageHint) => {
      const RecognitionCtor = getSpeechRecognitionConstructor();
      if (!RecognitionCtor) {
        setLiveState('error');
        setErrorMessage(
          'Browser Web Speech API is not supported here. Use Chrome/Edge or configure Gemini Live on the server.',
        );
        return;
      }

      const recognition = new RecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang =
        languageHint === 'en-US' ? 'en-US' : languageHint === 'en-IN' ? 'en-IN' : 'hi-IN';

      shouldKeepBrowserListeningRef.current = true;
      setActiveProvider('browser-web-speech');
      setLiveState('listening');
      setStatusMessage('Listening via Browser Speech Recognition');
      startTimers();

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (!res) continue;
          const text = res[0]?.transcript.trim();
          if (!text) continue;
          if (res.isFinal) {
            setSegments((prev) => [
              ...prev,
              {
                id: `seg-${Date.now()}-${i}`,
                text,
                language: languageHint === 'multilingual' ? 'hi-en' : languageHint,
                timestampMs: Date.now() - startedAtRef.current,
                isFinal: true,
              },
            ]);
          } else {
            interim += `${text} `;
          }
        }
        setInterimText(interim.trim());
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech') return;
        setErrorMessage(`Speech recognition error: ${event.error}`);
        setLiveState('error');
        shouldKeepBrowserListeningRef.current = false;
        stopTimers();
      };

      recognition.onend = () => {
        if (shouldKeepBrowserListeningRef.current) {
          try {
            recognition.start();
          } catch {
            // Ignore restart race
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    },
    [startTimers, stopTimers],
  );

  const start = useCallback(
    async (languageHint: LanguageHint, engine: EnginePreference) => {
      setErrorMessage(null);
      setInterimText('');
      setElapsedSeconds(0);
      await cleanupResources();

      if (engine === 'browser') {
        startBrowserSpeech(languageHint);
        return;
      }

      setLiveState('connecting');
      setStatusMessage('Requesting microphone & connecting to server...');

      try {
        const queuedChunks: string[] = [];
        let activeWs: WebSocket | null = null;

        // Capture mic BEFORE opening WebSocket so permission delays never cause missed ws.onopen events
        const capture = await startMicrophonePcmCapture((base64Pcm) => {
          if (activeWs && activeWs.readyState === WebSocket.OPEN) {
            activeWs.send(JSON.stringify({ type: 'audio', data: base64Pcm, sampleRate: 16000 }));
          } else if (queuedChunks.length < 20) {
            queuedChunks.push(base64Pcm);
          }
        });
        captureRef.current = capture;
        startTimers();

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/transcribe`;
        const ws = new WebSocket(wsUrl);
        activeWs = ws;
        wsRef.current = ws;

        ws.onopen = () => {
          ws.send(JSON.stringify({ type: 'start', languageHint, provider: 'auto' }));
          while (queuedChunks.length > 0 && ws.readyState === WebSocket.OPEN) {
            const chunk = queuedChunks.shift();
            if (chunk) {
              ws.send(JSON.stringify({ type: 'audio', data: chunk, sampleRate: 16000 }));
            }
          }
        };

        ws.onmessage = (event) => {
          const msg = JSON.parse(String(event.data)) as ServerWsMessage;
          if (msg.type === 'status') {
            if (msg.model || msg.provider) {
              setActiveProvider(msg.model ?? msg.provider ?? 'gemini-3.1-flash-live');
            }
            if (msg.state === 'ready') {
              setLiveState('listening');
              setStatusMessage(msg.message ?? 'Listening in real time');
            } else if (msg.state === 'connecting') {
              setLiveState('connecting');
              setStatusMessage(msg.message ?? 'Connecting...');
            } else if (msg.state === 'error') {
              setLiveState('error');
              setErrorMessage(msg.message ?? 'Transcription stream error');
              setStatusMessage('Stream error');
              void cleanupResources();
            } else if (msg.state === 'closed') {
              setLiveState((current) => (current === 'error' ? 'error' : 'idle'));
              setStatusMessage('Session finished');
            }
            return;
          }

          if (msg.type === 'transcript' && msg.text) {
            if (msg.isFinal) {
              interimTextRef.current = '';
              setInterimText('');
              setSegments((prev) => [
                ...prev,
                {
                  id: `seg-${Date.now()}-${prev.length + 1}`,
                  text: msg.text!,
                  language: msg.detectedLanguage ?? languageHint,
                  timestampMs: msg.timestampMs ?? Date.now() - startedAtRef.current,
                  isFinal: true,
                },
              ]);
            } else {
              interimTextRef.current = msg.text;
              setInterimText(msg.text);
            }
          }
        };

        ws.onerror = () => {
          setLiveState('error');
          setErrorMessage('WebSocket connection to transcription service failed.');
          void cleanupResources();
        };

        ws.onclose = () => {
          stopTimers();
          setLiveState((current) => (current === 'error' ? 'error' : 'idle'));
        };
      } catch (err) {
        await cleanupResources();
        setLiveState('error');
        setErrorMessage(err instanceof Error ? err.message : 'Unable to start microphone');
      }
    },
    [cleanupResources, startBrowserSpeech, startTimers, stopTimers],
  );

  const stop = useCallback(async () => {
    shouldKeepBrowserListeningRef.current = false;
    stopTimers();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      recognitionRef.current = null;
    }

    if (captureRef.current) {
      await captureRef.current.stop();
      captureRef.current = null;
    }

    // Signal end-of-audio first and allow up to 950ms for final server transcripts before closing WS
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      const wsToClose = wsRef.current;
      wsToClose.send(JSON.stringify({ type: 'stop' }));
      await new Promise<void>((resolve) => {
        const timeout = window.setTimeout(resolve, 950);
        const origClose = wsToClose.onclose;
        wsToClose.onclose = (ev) => {
          window.clearTimeout(timeout);
          if (origClose) origClose.call(wsToClose, ev);
          resolve();
        };
      });
      if (wsRef.current === wsToClose) {
        wsToClose.close();
        wsRef.current = null;
      }
    } else {
      await cleanupResources();
    }

    const pending = interimTextRef.current.trim();
    if (pending) {
      interimTextRef.current = '';
      setInterimText('');
      setSegments((prev) => [
        ...prev,
        {
          id: `seg-${Date.now()}-final`,
          text: pending,
          language: 'multilingual',
          timestampMs: Date.now() - startedAtRef.current,
          isFinal: true,
        },
      ]);
    }
    setLiveState('idle');
    setStatusMessage('Recording stopped');
  }, [cleanupResources, stopTimers]);

  const clear = useCallback(() => {
    interimTextRef.current = '';
    setSegments([]);
    setInterimText('');
    setElapsedSeconds(0);
    setErrorMessage(null);
    setStatusMessage('Ready to listen');
  }, []);

  const fullText = [...segments.map((s) => s.text), interimText.trim()]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    liveState,
    statusMessage,
    activeProvider,
    segments,
    interimText,
    fullText,
    elapsedSeconds,
    levels,
    isMicQuiet,
    errorMessage,
    start,
    stop,
    clear,
  };
}
