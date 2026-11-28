import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { ServiceUnavailableError } from '../../lib/errors.js';
import { asyncHandler, validateBody } from '../../middlewares/validate.js';

const synthesizeSchema = z
  .object({
    text: z.string().trim().min(1).max(4000),
    voice: z.string().trim().min(1).max(64).optional(),
    speed: z.number().min(0.5).max(2.0).default(1.0),
  })
  .strict();

export function createTtsRouter(): Router {
  const router = Router();

  router.get('/status', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        serverTtsAvailable: Boolean(env.TTS_SERVER_URL),
        defaultVoice: env.TTS_VOICE,
        browserFallbackAvailable: true,
      },
    });
  });

  router.post(
    '/synthesize',
    validateBody(synthesizeSchema),
    asyncHandler(async (req, res) => {
      if (!env.TTS_SERVER_URL) {
        throw new ServiceUnavailableError(
          'Open-source TTS server is not configured (TTS_SERVER_URL unset). Use browser SpeechSynthesis fallback.',
        );
      }

      const { text, voice, speed } = req.body as z.infer<typeof synthesizeSchema>;
      const base = env.TTS_SERVER_URL.replace(/\/$/, '');

      const upstream = await fetch(`${base}/v1/audio/speech`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'kokoro',
          input: text,
          voice: voice ?? env.TTS_VOICE,
          speed,
          response_format: 'mp3',
        }),
      });

      if (!upstream.ok) {
        const message = await upstream.text();
        throw new ServiceUnavailableError(`TTS upstream error (${upstream.status}): ${message}`);
      }

      const arrayBuffer = await upstream.arrayBuffer();
      res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'audio/mpeg');
      res.send(Buffer.from(arrayBuffer));
    }),
  );

  return router;
}
