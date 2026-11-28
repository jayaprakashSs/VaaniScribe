export interface ApiSuccessResponse<T, M = Record<string, unknown>> {
  success: true;
  data: T;
  meta?: M;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ path: string; message: string }>;
  };
  requestId?: string;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Array<{ path: string; message: string }>;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest<T, M = Record<string, unknown>>(
  url: string,
  options: RequestInit = {},
): Promise<{ data: T; meta?: M }> {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  if (response.status === 204) {
    return { data: undefined as T };
  }

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T, M>
    | ApiErrorResponse
    | null;

  if (!response.ok || !payload || !payload.success) {
    const errObj = payload && !payload.success ? payload.error : null;
    throw new ApiClientError(
      errObj?.message ?? `Request failed (${response.status})`,
      response.status,
      errObj?.code ?? 'HTTP_ERROR',
      errObj?.details,
    );
  }

  return { data: payload.data, meta: payload.meta };
}
