import { z } from 'zod';

export const transcriptSegmentSchema = z.object({
  id: z.string().min(1).max(64),
  text: z.string().min(1).max(5000),
  language: z.string().min(1).max(32).default('multilingual'),
  timestampMs: z.number().int().min(0).default(0),
  isFinal: z.boolean().default(true),
});

export type TranscriptSegment = z.infer<typeof transcriptSegmentSchema>;

export const createTranscriptionSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1, 'Transcription content cannot be empty').max(100_000),
    primaryLanguage: z.string().trim().min(2).max(32).default('multilingual'),
    detectedLanguages: z.array(z.string().trim().min(2).max(16)).max(16).optional(),
    provider: z.string().trim().min(1).max(64).default('gemini-3.1-flash-live-preview'),
    durationSeconds: z.number().int().min(0).max(86_400).default(0),
    notes: z.string().trim().max(5000).nullable().optional(),
    segments: z.array(transcriptSegmentSchema).max(2000).default([]),
  })
  .strict();

export type CreateTranscriptionDto = z.infer<typeof createTranscriptionSchema>;

export const updateTranscriptionSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    content: z.string().trim().min(1, 'Transcription content cannot be empty').max(100_000).optional(),
    primaryLanguage: z.string().trim().min(2).max(32).optional(),
    detectedLanguages: z.array(z.string().trim().min(2).max(16)).max(16).optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
    durationSeconds: z.number().int().min(0).max(86_400).optional(),
    segments: z.array(transcriptSegmentSchema).max(2000).optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type UpdateTranscriptionDto = z.infer<typeof updateTranscriptionSchema>;

export const listTranscriptionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  language: z.string().trim().max(32).optional(),
  provider: z.string().trim().max(64).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'wordCount', 'durationSeconds', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type ListTranscriptionsQuery = z.infer<typeof listTranscriptionsQuerySchema>;

export const idParamSchema = z.object({
  id: z.string().uuid('Invalid transcription ID format'),
});

export const bulkDeleteSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(100),
  })
  .strict();

export type BulkDeleteDto = z.infer<typeof bulkDeleteSchema>;
