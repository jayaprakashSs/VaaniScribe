import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api-client';

export interface TranscriptSegment {
  id: string;
  text: string;
  language: string;
  timestampMs: number;
  isFinal: boolean;
}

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
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptionStats {
  totalCount: number;
  totalWords: number;
  totalDurationSeconds: number;
  distinctLanguages: string[];
}

export interface TranscriptionsListMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  stats: TranscriptionStats;
}

export interface ListTranscriptionsParams {
  page: number;
  pageSize: number;
  q: string;
  language: string;
  sortBy: 'createdAt' | 'updatedAt' | 'wordCount' | 'durationSeconds' | 'title';
  sortOrder: 'asc' | 'desc';
}

export interface HealthReadyStatus {
  status: string;
  database: string;
  databaseMode: 'postgresql' | 'in-memory';
  sttProvider: 'gemini' | 'whisper' | 'none';
  geminiConfigured: boolean;
  whisperConfigured: boolean;
  ttsServerConfigured: boolean;
}

export interface CreateTranscriptionPayload {
  title?: string;
  content: string;
  primaryLanguage: string;
  detectedLanguages?: string[];
  provider: string;
  durationSeconds: number;
  notes?: string | null;
  segments?: TranscriptSegment[];
}

export interface UpdateTranscriptionPayload {
  title?: string;
  content?: string;
  primaryLanguage?: string;
  detectedLanguages?: string[];
  notes?: string | null;
}

export const transcriptionKeys = {
  all: ['transcriptions'] as const,
  list: (params: ListTranscriptionsParams) => [...transcriptionKeys.all, 'list', params] as const,
  stats: () => [...transcriptionKeys.all, 'stats'] as const,
  health: ['health', 'ready'] as const,
};

export function useTranscriptionStatsQuery() {
  return useQuery({
    queryKey: transcriptionKeys.stats(),
    queryFn: async () => {
      const { data } = await apiRequest<TranscriptionStats>('/api/v1/transcriptions/stats');
      return data;
    },
  });
}

export function useHealthReadyQuery() {
  return useQuery({
    queryKey: transcriptionKeys.health,
    queryFn: async () => {
      const { data } = await apiRequest<HealthReadyStatus>('/api/v1/health/ready');
      return data;
    },
    staleTime: 30_000,
    retry: 1,
  });
}

export function useTranscriptionsQuery(params: ListTranscriptionsParams) {
  return useQuery({
    queryKey: transcriptionKeys.list(params),
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(params.page),
        pageSize: String(params.pageSize),
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
      });
      if (params.q.trim()) qs.set('q', params.q.trim());
      if (params.language && params.language !== 'all') qs.set('language', params.language);

      const result = await apiRequest<TranscriptionRecord[], TranscriptionsListMeta>(
        `/api/v1/transcriptions?${qs.toString()}`,
      );
      return {
        items: result.data,
        meta: result.meta!,
      };
    },
    placeholderData: (previous) => previous,
  });
}

export function useCreateTranscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTranscriptionPayload) => {
      const { data } = await apiRequest<TranscriptionRecord>('/api/v1/transcriptions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: transcriptionKeys.all });
    },
  });
}

export function useUpdateTranscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateTranscriptionPayload;
    }) => {
      const { data } = await apiRequest<TranscriptionRecord>(`/api/v1/transcriptions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: transcriptionKeys.all });
    },
  });
}

export function useDeleteTranscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiRequest<void>(`/api/v1/transcriptions/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: transcriptionKeys.all });
    },
  });
}

export function useBulkDeleteTranscriptionsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { data } = await apiRequest<{ deletedCount: number }>(
        '/api/v1/transcriptions/bulk-delete',
        {
          method: 'POST',
          body: JSON.stringify({ ids }),
        },
      );
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: transcriptionKeys.all });
    },
  });
}
