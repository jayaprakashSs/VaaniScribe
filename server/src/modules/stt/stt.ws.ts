import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { logger } from '../../lib/logger.js';
import { createSttSession } from './stt.service.js';
import type { ISttSession, SttServerEvent } from './stt.types.js';

const clientControlSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('start'),
    languageHint: z
      .enum(['multilingual', 'hi-IN', 'en-IN', 'en-US', 'auto'])
      .default('multilingual'),
    provider: z.enum(['auto', 'gemini', 'whisper']).optional(),
  }),
  z.object({
    type: z.literal('audio'),
    data: z.string().min(4).max(512_000),
    sampleRate: z.number().int().default(16000),
  }),
  z.object({
    type: z.literal('stop'),
  }),
]);

export function attachSttWebSocketServer(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws/transcribe',
    maxPayload: 1024 * 1024,
  });

  const aliveSockets = new WeakMap<WebSocket, boolean>();
  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      if (aliveSockets.get(client) === false) {
        client.terminate();
        continue;
      }
      aliveSockets.set(client, false);
      client.ping();
    }
  }, 30_000);
  heartbeatInterval.unref();

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (socket: WebSocket) => {
    aliveSockets.set(socket, true);
    socket.on('pong', () => {
      aliveSockets.set(socket, true);
    });

    let sttSession: ISttSession | null = null;
    let closeTimer: NodeJS.Timeout | null = null;

    const sendEvent = (event: SttServerEvent): void => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(event));
      }
    };

    socket.on('message', (raw) => {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(raw.toString('utf8'));
      } catch {
        sendEvent({
          type: 'status',
          state: 'error',
          provider: 'server',
          message: 'Invalid JSON WebSocket frame',
        });
        return;
      }

      const parsed = clientControlSchema.safeParse(parsedJson);
      if (!parsed.success) {
        sendEvent({
          type: 'status',
          state: 'error',
          provider: 'server',
          message: 'Invalid control message schema',
        });
        return;
      }

      const msg = parsed.data;
      if (msg.type === 'start') {
        if (closeTimer) {
          clearTimeout(closeTimer);
          closeTimer = null;
        }
        sttSession?.close();
        logger.info({ languageHint: msg.languageHint }, 'Client started STT WebSocket session');
        sttSession = createSttSession(
          { languageHint: msg.languageHint, provider: msg.provider },
          sendEvent,
        );

        if (!sttSession) {
          sendEvent({
            type: 'status',
            state: 'error',
            provider: 'none',
            message:
              'No server STT provider configured (set GEMINI_API_KEY or WHISPER_SERVER_URL). You can still use Browser Speech mode.',
          });
        }
        return;
      }

      if (msg.type === 'audio') {
        sttSession?.sendPcmAudio(msg.data, msg.sampleRate);
        return;
      }

      if (msg.type === 'stop') {
        const sessionToClose = sttSession;
        sttSession = null;
        if (sessionToClose) {
          sessionToClose.flush();
          // Give upstream STT (e.g. Gemini Live) a brief window after audioStreamEnd to emit final tokens
          closeTimer = setTimeout(() => {
            sessionToClose.close();
            closeTimer = null;
          }, 900);
        }
      }
    });

    socket.on('close', () => {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      sttSession?.close();
      sttSession = null;
    });

    socket.on('error', (error) => {
      logger.warn({ error }, 'Client WebSocket error');
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      sttSession?.close();
      sttSession = null;
    });
  });

  return wss;
}
