import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { InMemoryTranscriptionRepository } from '../modules/transcriptions/transcriptions.memory-repo.js';

describe('GET /api/v1/transcriptions/stats', () => {
  it('returns aggregate stats across created notes without colliding with /:id', async () => {
    const repository = new InMemoryTranscriptionRepository();
    const app = createApp({ repository, databaseMode: 'in-memory' });

    const emptyRes = await request(app).get('/api/v1/transcriptions/stats');
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.data).toEqual({
      totalCount: 0,
      totalWords: 0,
      totalDurationSeconds: 0,
      distinctLanguages: [],
    });

    await request(app).post('/api/v1/transcriptions').send({
      content: 'Hello team',
      durationSeconds: 12,
    });
    await request(app).post('/api/v1/transcriptions').send({
      content: 'नमस्ते सब लोग',
      durationSeconds: 18,
    });

    const filledRes = await request(app).get('/api/v1/transcriptions/stats');
    expect(filledRes.status).toBe(200);
    expect(filledRes.body.data.totalCount).toBe(2);
    expect(filledRes.body.data.totalWords).toBe(5);
    expect(filledRes.body.data.totalDurationSeconds).toBe(30);
    expect(filledRes.body.data.distinctLanguages).toEqual(['en', 'hi']);
  });
});
