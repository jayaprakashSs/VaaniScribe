import { NotFoundError } from '../../lib/errors.js';
import {
  countWords,
  deriveTitleFromContent,
  detectLanguagesFromText,
} from '../../lib/text-metrics.js';
import type { ITranscriptionRepository } from './transcriptions.repository.js';
import type {
  CreateTranscriptionDto,
  ListTranscriptionsQuery,
  UpdateTranscriptionDto,
} from './transcriptions.schema.js';
import type { PaginatedTranscriptions, TranscriptionRecord } from './transcriptions.types.js';

export class TranscriptionsService {
  constructor(private readonly repository: ITranscriptionRepository) {}

  async list(query: ListTranscriptionsQuery): Promise<PaginatedTranscriptions> {
    return this.repository.list(query);
  }

  async getStats() {
    return this.repository.getStats();
  }

  async getById(id: string): Promise<TranscriptionRecord> {
    const record = await this.repository.findById(id);
    if (!record) {
      throw new NotFoundError('Transcription not found');
    }
    return record;
  }

  async create(dto: CreateTranscriptionDto): Promise<TranscriptionRecord> {
    const title = dto.title ?? deriveTitleFromContent(dto.content);
    const wordCount = countWords(dto.content);
    const detectedLanguages =
      dto.detectedLanguages && dto.detectedLanguages.length > 0
        ? Array.from(new Set(dto.detectedLanguages))
        : detectLanguagesFromText(dto.content);

    return this.repository.create({
      title,
      content: dto.content,
      primaryLanguage: dto.primaryLanguage,
      detectedLanguages,
      provider: dto.provider,
      durationSeconds: dto.durationSeconds,
      wordCount,
      notes: dto.notes ?? null,
      segments: dto.segments,
    });
  }

  async update(id: string, dto: UpdateTranscriptionDto): Promise<TranscriptionRecord> {
    const wordCount = dto.content !== undefined ? countWords(dto.content) : undefined;
    const detectedLanguages =
      dto.detectedLanguages !== undefined
        ? Array.from(new Set(dto.detectedLanguages))
        : dto.content !== undefined
          ? detectLanguagesFromText(dto.content)
          : undefined;

    const updated = await this.repository.update(id, {
      ...(dto.title !== undefined ? { title: dto.title } : {}),
      ...(dto.content !== undefined ? { content: dto.content } : {}),
      ...(dto.primaryLanguage !== undefined ? { primaryLanguage: dto.primaryLanguage } : {}),
      ...(detectedLanguages !== undefined ? { detectedLanguages } : {}),
      ...(wordCount !== undefined ? { wordCount } : {}),
      ...(dto.durationSeconds !== undefined ? { durationSeconds: dto.durationSeconds } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(dto.segments !== undefined ? { segments: dto.segments } : {}),
    });

    if (!updated) {
      throw new NotFoundError('Transcription not found');
    }
    return updated;
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.repository.delete(id);
    if (!deleted) {
      throw new NotFoundError('Transcription not found');
    }
  }

  async bulkDelete(ids: string[]): Promise<{ deletedCount: number }> {
    const deletedCount = await this.repository.deleteMany(ids);
    return { deletedCount };
  }
}
