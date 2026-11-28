import { Router } from 'express';
import { asyncHandler } from '../../middlewares/validate.js';
import type { ITranscriptionRepository } from '../transcriptions/transcriptions.repository.js';

export function createHealthRouter(
  repository: ITranscriptionRepository,
  getCapabilities: () => {
    databaseMode: 'postgresql' | 'in-memory';
    sttProvider: string;
    geminiConfigured: boolean;
    whisperConfigured: boolean;
    ttsServerConfigured: boolean;
  },
): Router {
  const router = Router();

  router.get('/live', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  router.get(
    '/ready',
    asyncHandler(async (_req, res) => {
      const dbOk = await repository.ping();
      const caps = getCapabilities();
      res.status(dbOk ? 200 : 503).json({
        success: dbOk,
        data: {
          status: dbOk ? 'ready' : 'degraded',
          database: dbOk ? 'connected' : 'unreachable',
          ...caps,
        },
      });
    }),
  );

  return router;
}
