import type { Prisma, PrismaClient } from '@prisma/client';
import type { ListTranscriptionsQuery, TranscriptSegment } from './transcriptions.schema.js';
import type {
  CreateTranscriptionInput,
  PaginatedTranscriptions,
  TranscriptionRecord,
  TranscriptionSummaryStats,
  UpdateTranscriptionInput,
} from './transcriptions.types.js';

export interface ITranscriptionRepository {
  list(query: ListTranscriptionsQuery): Promise<PaginatedTranscriptions>;
  findById(id: string): Promise<TranscriptionRecord | null>;
  create(input: CreateTranscriptionInput): Promise<TranscriptionRecord>;
  update(id: string, input: UpdateTranscriptionInput): Promise<TranscriptionRecord | null>;
  delete(id: string): Promise<boolean>;
  deleteMany(ids: string[]): Promise<number>;
  getStats(): Promise<TranscriptionSummaryStats>;
  ping(): Promise<boolean>;
}

function mapRow(row: {
  id: string;
  title: string;
  content: string;
  primaryLanguage: string;
  detectedLanguages: string[];
  provider: string;
  durationSeconds: number;
  wordCount: number;
  notes: string | null;
  segments: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
}): TranscriptionRecord {
  const segments = Array.isArray(row.segments)
    ? (row.segments as unknown as TranscriptSegment[])
    : [];

  return {
    id: row.id,
    title: row.title,
    content: row.content,
    primaryLanguage: row.primaryLanguage,
    detectedLanguages: row.detectedLanguages,
    provider: row.provider,
    durationSeconds: row.durationSeconds,
    wordCount: row.wordCount,
    notes: row.notes,
    segments,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaTranscriptionRepository implements ITranscriptionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(query: ListTranscriptionsQuery): Promise<PaginatedTranscriptions> {
    const where: Prisma.TranscriptionWhereInput = {};

    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: 'insensitive' } },
        { content: { contains: query.q, mode: 'insensitive' } },
        { notes: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    if (query.language && query.language !== 'all') {
      where.OR = [
        ...(where.OR ?? []),
        { primaryLanguage: query.language },
        { detectedLanguages: { has: query.language } },
      ];
      if (query.q) {
        delete where.OR;
        where.AND = [
          {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { content: { contains: query.q, mode: 'insensitive' } },
              { notes: { contains: query.q, mode: 'insensitive' } },
            ],
          },
          {
            OR: [
              { primaryLanguage: query.language },
              { detectedLanguages: { has: query.language } },
            ],
          },
        ];
      }
    }

    if (query.provider && query.provider !== 'all') {
      where.provider = query.provider;
    }

    const skip = (query.page - 1) * query.pageSize;

    const [total, rows, stats] = await Promise.all([
      this.prisma.transcription.count({ where }),
      this.prisma.transcription.findMany({
        where,
        skip,
        take: query.pageSize,
        orderBy: { [query.sortBy]: query.sortOrder },
      }),
      this.getStats(),
    ]);

    return {
      items: rows.map(mapRow),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
      stats,
    };
  }

  async findById(id: string): Promise<TranscriptionRecord | null> {
    const row = await this.prisma.transcription.findUnique({ where: { id } });
    return row ? mapRow(row) : null;
  }

  async create(input: CreateTranscriptionInput): Promise<TranscriptionRecord> {
    const row = await this.prisma.transcription.create({
      data: {
        title: input.title,
        content: input.content,
        primaryLanguage: input.primaryLanguage,
        detectedLanguages: input.detectedLanguages,
        provider: input.provider,
        durationSeconds: input.durationSeconds,
        wordCount: input.wordCount,
        notes: input.notes,
        segments: input.segments as unknown as Prisma.InputJsonValue,
      },
    });
    return mapRow(row);
  }

  async update(id: string, input: UpdateTranscriptionInput): Promise<TranscriptionRecord | null> {
    const existing = await this.prisma.transcription.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const row = await this.prisma.transcription.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.primaryLanguage !== undefined ? { primaryLanguage: input.primaryLanguage } : {}),
        ...(input.detectedLanguages !== undefined
          ? { detectedLanguages: input.detectedLanguages }
          : {}),
        ...(input.wordCount !== undefined ? { wordCount: input.wordCount } : {}),
        ...(input.durationSeconds !== undefined ? { durationSeconds: input.durationSeconds } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.segments !== undefined
          ? { segments: input.segments as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });
    return mapRow(row);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.prisma.transcription.deleteMany({ where: { id } });
    return result.count > 0;
  }

  async deleteMany(ids: string[]): Promise<number> {
    const result = await this.prisma.transcription.deleteMany({
      where: { id: { in: ids } },
    });
    return result.count;
  }

  async getStats(): Promise<TranscriptionSummaryStats> {
    const [aggregate, languageRows] = await Promise.all([
      this.prisma.transcription.aggregate({
        _count: { id: true },
        _sum: { wordCount: true, durationSeconds: true },
      }),
      this.prisma.transcription.findMany({
        select: { detectedLanguages: true },
      }),
    ]);

    const languageSet = new Set<string>();
    for (const row of languageRows) {
      for (const lang of row.detectedLanguages) {
        languageSet.add(lang);
      }
    }

    return {
      totalCount: aggregate._count.id,
      totalWords: aggregate._sum.wordCount ?? 0,
      totalDurationSeconds: aggregate._sum.durationSeconds ?? 0,
      distinctLanguages: Array.from(languageSet).sort(),
    };
  }

  async ping(): Promise<boolean> {
    await this.prisma.$queryRaw`SELECT 1`;
    return true;
  }
}
