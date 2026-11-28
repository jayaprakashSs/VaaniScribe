import type { TranscriptSegment } from './transcriptions.schema.js';

export interface TranscriptionRecord {
  id: string;
  title: string;
  content: string;
  primaryLanguage: string;
  detectedLanguages: string[];
  provider: string;
  durationSeconds: number;
  wordCount: number;
  notes: string | null;
  segments: TranscriptSegment[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TranscriptionSummaryStats {
  totalCount: number;
  totalWords: number;
  totalDurationSeconds: number;
  distinctLanguages: string[];
}

export interface PaginatedTranscriptions {
  items: TranscriptionRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  stats: TranscriptionSummaryStats;
}

export interface CreateTranscriptionInput {
  title: string;
  content: string;
  primaryLanguage: string;
  detectedLanguages: string[];
  provider: string;
  durationSeconds: number;
  wordCount: number;
  notes: string | null;
  segments: TranscriptSegment[];
}

export interface UpdateTranscriptionInput {
  title?: string;
  content?: string;
  primaryLanguage?: string;
  detectedLanguages?: string[];
  wordCount?: number;
  durationSeconds?: number;
  notes?: string | null;
  segments?: TranscriptSegment[];
}
