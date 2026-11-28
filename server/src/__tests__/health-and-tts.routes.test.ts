import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createRateLimiter } from '../middlewares/rate-limit.js';
import { InMemoryTranscriptionRepository } from '../modules/transcriptions/transcriptions.memory-repo.js';

describe('Health, TTS, 404 & Rate Limiter Endpoints', () => {
  it('returns liveness and readiness status payloads', async () => {
    const app = createApp({
      repository: new InMemoryTranscriptionRepository(),
      databaseMode: 'in-memory',
    });

    const liveRes = await request(app).get('/api/v1/health/live');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.success).toBe(true);
    expect(liveRes.body.data.status).toBe('ok');

    const readyRes = await request(app).get('/api/v1/health/ready');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.databaseMode).toBe('in-memory');
    expect(readyRes.body.data).toHaveProperty('sttProvider');
  });

  it('returns TTS status and validates /api/v1/tts/synthesize payloads', async () => {
    const app = createApp({
      repository: new InMemoryTranscriptionRepository(),
      databaseMode: 'in-memory',
    });

    const statusRes = await request(app).get('/api/v1/tts/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.browserFallbackAvailable).toBe(true);

    const invalidRes = await request(app).post('/api/v1/tts/synthesize').send({ text: '' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns standardized 404 JSON for unknown routes', async () => {
    const app = createApp({
      repository: new InMemoryTranscriptionRepository(),
      databaseMode: 'in-memory',
    });

    const res = await request(app).get('/api/v1/unknown-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('enforces sliding-window rate limit and returns 429 RATE_LIMITED', async () => {
    const app = express();
    app.use('/limited', createRateLimiter({ windowMs: 60_000, maxRequests: 2 }), (_req, res) => {
      res.status(200).json({ success: true });
    });

    const r1 = await request(app).get('/limited');
    const r2 = await request(app).get('/limited');
    const r3 = await request(app).get('/limited');

    expect(r1.status).toBe(200);
    expect(r1.headers['x-ratelimit-remaining']).toBe('1');
    expect(r2.status).toBe(200);
    expect(r2.headers['x-ratelimit-remaining']).toBe('0');
    expect(r3.status).toBe(429);
    expect(r3.headers['retry-after']).toBeDefined();
    expect(r3.body.error.code).toBe('RATE_LIMITED');
  });
});
