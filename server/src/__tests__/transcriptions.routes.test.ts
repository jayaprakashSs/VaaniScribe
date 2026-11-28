import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { InMemoryTranscriptionRepository } from '../modules/transcriptions/transcriptions.memory-repo.js';

function createTestApp() {
  const repository = new InMemoryTranscriptionRepository();
  return createApp({ repository, databaseMode: 'in-memory' });
}

describe('Transcriptions REST API (/api/v1/transcriptions)', () => {
  it('supports full CRUD lifecycle, search, filtering, and stats', async () => {
    const app = createTestApp();

    const healthRes = await request(app).get('/api/v1/health/ready');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.database).toBe('connected');

    const createRes = await request(app)
      .post('/api/v1/transcriptions')
      .send({
        title: 'Hinglish Sync',
        content: 'नमस्ते, please check the deployment logs right now.',
        primaryLanguage: 'multilingual',
        provider: 'gemini-3.1-flash-live-preview',
        durationSeconds: 22,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    const id = createRes.body.data.id as string;
    expect(createRes.body.data.wordCount).toBe(8);
    expect(createRes.body.data.detectedLanguages).toEqual(expect.arrayContaining(['hi', 'en']));

    const listRes = await request(app).get('/api/v1/transcriptions?q=deployment&language=hi');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.meta.stats.totalCount).toBe(1);

    const getRes = await request(app).get(`/api/v1/transcriptions/${id}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.title).toBe('Hinglish Sync');

    const patchRes = await request(app)
      .patch(`/api/v1/transcriptions/${id}`)
      .send({ title: 'Updated Hinglish Sync', notes: 'Verified on staging' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.title).toBe('Updated Hinglish Sync');
    expect(patchRes.body.data.notes).toBe('Verified on staging');

    const deleteRes = await request(app).delete(`/api/v1/transcriptions/${id}`);
    expect(deleteRes.status).toBe(204);

    const afterDeleteRes = await request(app).get(`/api/v1/transcriptions/${id}`);
    expect(afterDeleteRes.status).toBe(404);
  });

  it('returns 400 validation errors on invalid payloads and malformed UUIDs', async () => {
    const app = createTestApp();

    const emptyContentRes = await request(app)
      .post('/api/v1/transcriptions')
      .send({ content: '   ' });
    expect(emptyContentRes.status).toBe(400);
    expect(emptyContentRes.body.error.code).toBe('VALIDATION_ERROR');

    const badIdRes = await request(app).get('/api/v1/transcriptions/not-a-uuid');
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('deletes multiple transcriptions in one bulk-delete request', async () => {
    const app = createTestApp();

    const r1 = await request(app)
      .post('/api/v1/transcriptions')
      .send({ content: 'First record in English' });
    const r2 = await request(app)
      .post('/api/v1/transcriptions')
      .send({ content: 'Second record in Hindi नमस्ते' });

    const bulkRes = await request(app)
      .post('/api/v1/transcriptions/bulk-delete')
      .send({ ids: [r1.body.data.id, r2.body.data.id] });

    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.data.deletedCount).toBe(2);
  });
});
