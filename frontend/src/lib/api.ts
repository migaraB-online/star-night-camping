import { API_PREFIX, apiErrorSchema, type ErrorCode } from '@star-night/shared';
import type { z } from 'zod';

const baseUrl = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type ApiOptions = Omit<RequestInit, 'body' | 'headers'> & { body?: unknown };

let refreshing: Promise<boolean> | undefined;

/** Swaps the refresh cookie for new ones. Only one request and one browser tab does it at a time. */
function refreshSession(): Promise<boolean> {
  const refresh = async () => {
    const response = await fetch(`${baseUrl}${API_PREFIX}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    return response.ok;
  };
  refreshing ??= (
    navigator.locks ? navigator.locks.request('refresh-session', refresh) : refresh()
  ).finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

/** Calls the API, checks the response against a shared schema and throws ApiError on failure. */
export async function api<T extends z.ZodType>(
  path: `/${string}`,
  schema: T,
  { body, ...init }: ApiOptions = {},
): Promise<z.output<T>> {
  if (!baseUrl) throw new Error('NEXT_PUBLIC_API_URL is not set. See frontend/.env.example.');

  const send = () =>
    fetch(`${baseUrl}${API_PREFIX}${path}`, {
      ...init,
      credentials: 'include',
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });

  let response = await send();
  // The short token ran out. Get a new one and try once more.
  if (response.status === 401 && !path.startsWith('/auth/') && (await refreshSession())) {
    response = await send();
  }

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(await response.json().catch(() => null));
    if (parsed.success) {
      const { code, message, details } = parsed.data.error;
      throw new ApiError(response.status, code, message, details);
    }
    throw new ApiError(
      response.status,
      'INTERNAL_ERROR',
      'Something went wrong. Please try again.',
    );
  }

  return schema.parse(await response.json());
}
