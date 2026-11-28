import { randomUUID } from 'node:crypto';
import type { ITranscriptionRepository } from './transcriptions.repository.js';
import type { ListTranscriptionsQuery } from './transcriptions.schema.js';
import type {
  CreateTranscriptionInput,
  PaginatedTranscriptions,
  TranscriptionRecord,
  TranscriptionSummaryStats,
  UpdateTranscriptionInput,
} from './transcriptions.types.js';

/**
 * In-memory repository used only for automated tests or explicit local preview
 * when ALLOW_IN_MEMORY_DB=true is set without a PostgreSQL server.
 */
export class InMemoryTranscriptionRepository implements ITranscriptionRepository {
  private readonly records = new Map<string, TranscriptionRecord>();

  constructor(initialRecords: TranscriptionRecord[] = []) {
    for (const rec of initialRecords) {
      this.records.set(rec.id, rec);
    }
  }

  async list(query: ListTranscriptionsQuery): Promise<PaginatedTranscriptions> {
    let items = Array.from(this.records.values());

    if (query.q) {
      const needle = query.q.toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) ||
          item.content.toLowerCase().includes(needle) ||
          (item.notes?.toLowerCase().includes(needle) ?? false),
      );
    }

    if (query.language && query.language !== 'all') {
      items = items.filter(
        (item) =>
          item.primaryLanguage === query.language ||
          item.detectedLanguages.includes(query.language!),
      );
    }

    if (query.provider && query.provider !== 'all') {
      items = items.filter((item) => item.provider === query.provider);
    }

    items.sort((a, b) => {
      const dir = query.sortOrder === 'asc' ? 1 : -1;
      switch (query.sortBy) {
        case 'title':
          return a.title.localeCompare(b.title) * dir;
        case 'wordCount':
          return (a.wordCount - b.wordCount) * dir;
        case 'durationSeconds':
          return (a.durationSeconds - b.durationSeconds) * dir;
        case 'updatedAt':
          return (a.updatedAt.getTime() - b.updatedAt.getTime()) * dir;
        case 'createdAt':
        default:
          return (a.createdAt.getTime() - b.createdAt.getTime()) * dir;
      }
    });

    const total = items.length;
    const start = (query.page - 1) * query.pageSize;
    const paged = items.slice(start, start + query.pageSize);

    return {
      items: paged,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
      stats: await this.getStats(),
    };
  }

  async findById(id: string): Promise<TranscriptionRecord | null> {
    return this.records.get(id) ?? null;
  }

  async create(input: CreateTranscriptionInput): Promise<TranscriptionRecord> {
    const now = new Date();
    const record: TranscriptionRecord = {
      id: randomUUID(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(record.id, record);
    return record;
  }

  async update(id: string, input: UpdateTranscriptionInput): Promise<TranscriptionRecord | null> {
    const existing = this.records.get(id);
    if (!existing) {
      return null;
    }

    const updated: TranscriptionRecord = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.primaryLanguage !== undefined ? { primaryLanguage: input.primaryLanguage } : {}),
      ...(input.detectedLanguages !== undefined
        ? { detectedLanguages: input.detectedLanguages }
        : {}),
      ...(input.wordCount !== undefined ? { wordCount: input.wordCount } : {}),
      ...(input.durationSeconds !== undefined ? { durationSeconds: input.durationSeconds } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.segments !== undefined ? { segments: input.segments } : {}),
      updatedAt: new Date(),
    };
    this.records.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    return this.records.delete(id);
  }

  async deleteMany(ids: string[]): Promise<number> {
    let deleted = 0;
    for (const id of ids) {
      if (this.records.delete(id)) {
        deleted += 1;
      }
    }
    return deleted;
  }

  async getStats(): Promise<TranscriptionSummaryStats> {
    const all = Array.from(this.records.values());
    const languageSet = new Set<string>();
    let totalWords = 0;
    let totalDurationSeconds = 0;

    for (const item of all) {
      totalWords += item.wordCount;
      totalDurationSeconds += item.durationSeconds;
      for (const lang of item.detectedLanguages) {
        languageSet.add(lang);
      }
    }

    return {
      totalCount: all.length,
      totalWords,
      totalDurationSeconds,
      distinctLanguages: Array.from(languageSet).sort(),
    };
  }

  async ping(): Promise<boolean> {
    return true;
  }
}
