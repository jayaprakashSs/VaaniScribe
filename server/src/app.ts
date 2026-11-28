import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/error-handler.js';
import { createRateLimiter } from './middlewares/rate-limit.js';
import { requestContextMiddleware } from './middlewares/request-context.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { resolveActiveSttProvider } from './modules/stt/stt.service.js';
import { TranscriptionsController } from './modules/transcriptions/transcriptions.controller.js';
import type { ITranscriptionRepository } from './modules/transcriptions/transcriptions.repository.js';
import { createTranscriptionsRouter } from './modules/transcriptions/transcriptions.routes.js';
import { TranscriptionsService } from './modules/transcriptions/transcriptions.service.js';
import { createTtsRouter } from './modules/tts/tts.routes.js';

export interface AppDependencies {
  repository: ITranscriptionRepository;
  databaseMode: 'postgresql' | 'in-memory';
}

export function createApp({ repository, databaseMode }: AppDependencies): Express {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: env.NODE_ENV === 'production' ? allowedOrigins : true,
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(requestContextMiddleware);

  const transcriptionsService = new TranscriptionsService(repository);
  const transcriptionsController = new TranscriptionsController(transcriptionsService);

  app.use(
    '/api/v1/health',
    createHealthRouter(repository, () => ({
      databaseMode,
      sttProvider: resolveActiveSttProvider(),
      geminiConfigured: Boolean(env.GEMINI_API_KEY),
      whisperConfigured: Boolean(env.WHISPER_SERVER_URL),
      ttsServerConfigured: Boolean(env.TTS_SERVER_URL),
    })),
  );
  const apiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 120 });

  app.use('/api/v1/transcriptions', apiLimiter, createTranscriptionsRouter(transcriptionsController));
  app.use('/api/v1/tts', apiLimiter, createTtsRouter());

  // Serve built React frontend in production (single deployable Node service)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use(errorHandler);
  return app;
}
