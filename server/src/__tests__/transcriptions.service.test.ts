import { describe, expect, it } from 'vitest';
import { NotFoundError } from '../lib/errors.js';
import { InMemoryTranscriptionRepository } from '../modules/transcriptions/transcriptions.memory-repo.js';
import { TranscriptionsService } from '../modules/transcriptions/transcriptions.service.js';

describe('TranscriptionsService', () => {
  it('auto-computes title, wordCount, and detectedLanguages on create', async () => {
    const repo = new InMemoryTranscriptionRepository();
    const service = new TranscriptionsService(repo);

    const created = await service.create({
      content: 'नमस्ते team, let us review the PostgreSQL migration today.',
      primaryLanguage: 'multilingual',
      provider: 'gemini-3.1-flash-live-preview',
      durationSeconds: 14,
      segments: [],
    });

    expect(created.title).toContain('नमस्ते team');
    expect(created.wordCount).toBe(9);
    expect(created.detectedLanguages).toEqual(expect.arrayContaining(['hi', 'en']));
  });

  it('recomputes wordCount and detectedLanguages when content is updated', async () => {
    const repo = new InMemoryTranscriptionRepository();
    const service = new TranscriptionsService(repo);

    const created = await service.create({
      title: 'Initial Note',
      content: 'Hello world',
      primaryLanguage: 'en',
      provider: 'manual-entry',
      durationSeconds: 0,
      segments: [],
    });

    const updated = await service.update(created.id, {
      content: 'Aaj humne server deploy kar diya hai successfully.',
    });

    expect(updated.wordCount).toBe(8);
    expect(updated.detectedLanguages).toEqual(expect.arrayContaining(['en', 'hi']));
  });

  it('throws NotFoundError when reading, updating, or deleting a missing id', async () => {
    const repo = new InMemoryTranscriptionRepository();
    const service = new TranscriptionsService(repo);
    const missingId = '00000000-0000-4000-8000-000000000000';

    await expect(service.getById(missingId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.update(missingId, { title: 'x' })).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.delete(missingId)).rejects.toBeInstanceOf(NotFoundError);
  });
});
